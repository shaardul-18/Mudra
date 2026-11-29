'use client';

import React, { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import {
  REST_LEFT,
  REST_RIGHT,
  sample3DAnimationAtTime,
  type BodyPose3DKeyframe,
  type HandPose3D,
  type Sign3DAnimation,
} from '@/lib/avatar/pose3d';

interface Timeline3DStep {
  tokenIndex: number;
  displayWord: string;
  signKey: string;
  isFingerspell: boolean;
  anim: Sign3DAnimation;
  durationMs: number;
}

interface FingerRig {
  baseGroup: THREE.Group;
  j1: THREE.Group;
  j2: THREE.Group;
  j3: THREE.Group;
  baseSplayZ: number;
  isThumb: boolean;
}

interface HandRig {
  wristGroup: THREE.Group;
  fingers: FingerRig[];
}

interface ArmRig {
  shoulderPos: THREE.Vector3;
  upperArm: THREE.Mesh;
  elbowJoint: THREE.Mesh;
  forearm: THREE.Mesh;
  hand: HandRig;
  upperLen: number;
  foreLen: number;
}

function createCapsuleLimb(radius: number, length: number, material: THREE.Material): THREE.Mesh {
  const geo = new THREE.CapsuleGeometry(radius, Math.max(0.01, length - radius * 2), 8, 14);
  const mesh = new THREE.Mesh(geo, material);
  mesh.castShadow = true;
  return mesh;
}

function buildHandRig(
  isRight: boolean,
  skinMat: THREE.Material,
  jointAccentMat: THREE.Material
): HandRig {
  const wristGroup = new THREE.Group();
  const side = isRight ? 1 : -1;

  // Palm
  const palmGeo = new THREE.BoxGeometry(0.082, 0.092, 0.028);
  const palm = new THREE.Mesh(palmGeo, skinMat);
  palm.position.set(0, 0.046, 0);
  palm.castShadow = true;
  wristGroup.add(palm);

  // Subtle wrist indicator ring
  const cuff = new THREE.Mesh(new THREE.CylinderGeometry(0.028, 0.03, 0.022, 12), jointAccentMat);
  cuff.position.set(0, -0.008, 0);
  wristGroup.add(cuff);

  // 5 fingers: thumb, index, middle, ring, pinky
  const fingerConfigs = [
    { x: -0.042 * side, y: 0.025, z: 0.012, len: 0.062, rad: 0.011, splay: 0.55 * side, isThumb: true },
    { x: -0.028 * side, y: 0.092, z: 0, len: 0.078, rad: 0.0095, splay: 0.14 * side, isThumb: false },
    { x: -0.008 * side, y: 0.096, z: 0, len: 0.086, rad: 0.0098, splay: 0.03 * side, isThumb: false },
    { x: 0.013 * side, y: 0.093, z: 0, len: 0.078, rad: 0.0092, splay: -0.08 * side, isThumb: false },
    { x: 0.032 * side, y: 0.086, z: 0, len: 0.063, rad: 0.0082, splay: -0.18 * side, isThumb: false },
  ];

  const fingers: FingerRig[] = fingerConfigs.map((cfg) => {
    const baseGroup = new THREE.Group();
    baseGroup.position.set(cfg.x, cfg.y, cfg.z);

    const seg1 = cfg.len * 0.42;
    const seg2 = cfg.len * 0.32;
    const seg3 = cfg.len * 0.26;

    const j1 = new THREE.Group();
    const m1 = createCapsuleLimb(cfg.rad, seg1, skinMat);
    m1.position.set(0, seg1 / 2, 0);
    j1.add(m1);

    const j2 = new THREE.Group();
    j2.position.set(0, seg1, 0);
    const m2 = createCapsuleLimb(cfg.rad * 0.92, seg2, skinMat);
    m2.position.set(0, seg2 / 2, 0);
    j2.add(m2);

    const j3 = new THREE.Group();
    j3.position.set(0, seg2, 0);
    const m3 = createCapsuleLimb(cfg.rad * 0.84, seg3, skinMat);
    m3.position.set(0, seg3 / 2, 0);
    j3.add(m3);

    j2.add(j3);
    j1.add(j2);
    baseGroup.add(j1);
    wristGroup.add(baseGroup);

    return {
      baseGroup,
      j1,
      j2,
      j3,
      baseSplayZ: cfg.splay,
      isThumb: cfg.isThumb,
    };
  });

  return { wristGroup, fingers };
}

function applyHandPose(rig: HandRig, pose: HandPose3D, isRight: boolean) {
  const side = isRight ? 1 : -1;
  rig.wristGroup.position.set(pose.pos[0], pose.pos[1], pose.pos[2]);
  rig.wristGroup.rotation.set(pose.rot[0], pose.rot[1], pose.rot[2]);
  rig.wristGroup.scale.setScalar(1.18);

  const spread = pose.spread ?? 1;

  rig.fingers.forEach((f, idx) => {
    const ext = Math.max(0, Math.min(1, pose.fingers[idx] ?? 0.5));
    const curl = 1 - ext;

    if (f.isThumb) {
      f.baseGroup.rotation.z = f.baseSplayZ * spread * (0.4 + 0.6 * ext);
      f.baseGroup.rotation.y = side * (0.4 + curl * 0.6);
      f.j1.rotation.x = curl * 0.65;
      f.j2.rotation.x = curl * 0.75;
      f.j3.rotation.x = curl * 0.4;
      if (pose.pinch) {
        f.j1.rotation.x = 0.55;
        f.j2.rotation.x = 0.45;
        f.baseGroup.rotation.y = side * 0.9;
      }
    } else {
      f.baseGroup.rotation.z = f.baseSplayZ * spread * (0.25 + 0.75 * ext);
      const pinchExtra = pose.pinch && idx === 1 ? 0.55 : 0;
      f.j1.rotation.x = curl * 1.15 + pinchExtra;
      f.j2.rotation.x = curl * 1.25 + pinchExtra * 0.7;
      f.j3.rotation.x = curl * 0.85;
    }
  });
}

function solve2BoneArm(arm: ArmRig, wristTarget: THREE.Vector3, isRight: boolean) {
  const shoulder = arm.shoulderPos;
  const side = isRight ? 1 : -1;
  const toWrist = new THREE.Vector3().subVectors(wristTarget, shoulder);
  const maxReach = (arm.upperLen + arm.foreLen) * 0.97;
  const dist = Math.min(maxReach, Math.max(0.08, toWrist.length()));
  const dir = toWrist.clone().normalize();

  // Law of cosines for elbow bend angle
  const a = arm.upperLen;
  const b = arm.foreLen;
  const cosAngle = Math.max(-0.98, Math.min(0.98, (a * a + dist * dist - b * b) / (2 * a * dist)));
  const sinAngle = Math.sqrt(Math.max(0, 1 - cosAngle * cosAngle));

  // Pole hint pushes elbow outward & downward naturally
  const poleHint = new THREE.Vector3(0.55 * side, -0.75, -0.25).normalize();
  const orthoPole = poleHint
    .clone()
    .sub(dir.clone().multiplyScalar(poleHint.dot(dir)))
    .normalize();

  const elbowPos = shoulder
    .clone()
    .add(dir.clone().multiplyScalar(a * cosAngle))
    .add(orthoPole.multiplyScalar(a * sinAngle));

  // Position & orient upper arm
  const midUpper = shoulder.clone().add(elbowPos).multiplyScalar(0.5);
  arm.upperArm.position.copy(midUpper);
  arm.upperArm.quaternion.setFromUnitVectors(
    new THREE.Vector3(0, 1, 0),
    elbowPos.clone().sub(shoulder).normalize()
  );

  arm.elbowJoint.position.copy(elbowPos);

  // Position & orient forearm
  const clampedWrist = shoulder.clone().add(dir.multiplyScalar(dist));
  const midFore = elbowPos.clone().add(clampedWrist).multiplyScalar(0.5);
  arm.forearm.position.copy(midFore);
  arm.forearm.quaternion.setFromUnitVectors(
    new THREE.Vector3(0, 1, 0),
    clampedWrist.clone().sub(elbowPos).normalize()
  );

  arm.hand.wristGroup.position.copy(clampedWrist);
}

export function SignAvatar3D({
  steps,
  activeStepIdx,
  isPlaying,
  avatarSpeed,
  reducedMotion,
  replayNonce,
  onStepChange,
  onPlaybackComplete,
  compact = false,
}: {
  steps: Timeline3DStep[];
  activeStepIdx: number;
  isPlaying: boolean;
  avatarSpeed: number;
  reducedMotion: boolean;
  replayNonce: number;
  onStepChange: (idx: number) => void;
  onPlaybackComplete: () => void;
  compact?: boolean;
}) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const [webglUnavailable, setWebglUnavailable] = useState(false);
  const stateRef = useRef({
    steps,
    isPlaying,
    avatarSpeed,
    reducedMotion,
    stepIdx: activeStepIdx,
    elapsedInStep: 0,
    prevPose: { t: 0, right: REST_RIGHT, left: REST_LEFT } as BodyPose3DKeyframe,
  });

  stateRef.current.steps = steps;
  stateRef.current.isPlaying = isPlaying;
  stateRef.current.avatarSpeed = avatarSpeed;
  stateRef.current.reducedMotion = reducedMotion;

  // Reset timeline on new sequence or replay
  useEffect(() => {
    stateRef.current.stepIdx = 0;
    stateRef.current.elapsedInStep = 0;
  }, [steps, replayNonce]);

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    const width = container.clientWidth || 340;
    const height = compact ? 190 : 234;

    const scene = new THREE.Scene();
    scene.background = new THREE.Color('#0F1117');

    const camera = new THREE.PerspectiveCamera(35, width / height, 0.1, 20);
    camera.position.set(0, 0.65, 1.54);
    camera.lookAt(0, 0.60, 0.08);

    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
    } catch {
      setWebglUnavailable(true);
      return;
    }
    renderer.setSize(width, height, false);
    renderer.domElement.style.width = '100%';
    renderer.domElement.style.height = `${height}px`;
    renderer.domElement.style.display = 'block';
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.shadowMap.enabled = true;
    container.innerHTML = '';
    container.appendChild(renderer.domElement);

    // Studio Lighting (key + fill + indigo rim so finger depth & palm direction pop)
    const hemi = new THREE.HemisphereLight('#F1F5F9', '#0F172A', 1.2);
    scene.add(hemi);

    const keyLight = new THREE.DirectionalLight('#FFFBEB', 1.7);
    keyLight.position.set(1.2, 1.8, 2.2);
    keyLight.castShadow = true;
    scene.add(keyLight);

    const rimLight = new THREE.DirectionalLight('#38BDF8', 1.0);
    rimLight.position.set(-1.5, 1.2, -1.2);
    scene.add(rimLight);

    // Materials — high-contrast matte charcoal-slate tunic so skin & hands pop cleanly
    const skinMat = new THREE.MeshStandardMaterial({ color: '#E9B99B', roughness: 0.52 });
    const shirtMat = new THREE.MeshStandardMaterial({ color: '#1E293B', roughness: 0.78 });
    const sleeveMat = new THREE.MeshStandardMaterial({ color: '#273549', roughness: 0.74 });
    const hairMat = new THREE.MeshStandardMaterial({ color: '#090A0D', roughness: 0.85 });
    const darkMat = new THREE.MeshStandardMaterial({ color: '#0F172A', roughness: 0.4 });
    const whiteMat = new THREE.MeshStandardMaterial({ color: '#FFFFFF', roughness: 0.3 });
    const lipMat = new THREE.MeshStandardMaterial({ color: '#B4695A', roughness: 0.6 });

    const character = new THREE.Group();
    scene.add(character);

    // Torso & Shoulders
    const torso = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.15, 0.54, 24), shirtMat);
    torso.position.set(0, 0.42, 0);
    character.add(torso);

    const chestBridge = new THREE.Mesh(new THREE.CapsuleGeometry(0.1, 0.24, 10, 16), shirtMat);
    chestBridge.rotation.z = Math.PI / 2;
    chestBridge.position.set(0, 0.66, 0);
    character.add(chestBridge);

    // Neck & Head Group
    const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.062, 0.12, 16), skinMat);
    neck.position.set(0, 0.76, 0);
    character.add(neck);

    const headGroup = new THREE.Group();
    headGroup.position.set(0, 0.94, 0.01);
    character.add(headGroup);

    const head = new THREE.Mesh(new THREE.SphereGeometry(0.145, 24, 24), skinMat);
    head.scale.set(0.92, 1.08, 0.96);
    headGroup.add(head);

    const hair = new THREE.Mesh(
      new THREE.SphereGeometry(0.148, 24, 16, 0, Math.PI * 2, 0, Math.PI * 0.54),
      hairMat
    );
    hair.scale.set(0.94, 1.06, 0.98);
    hair.position.set(0, 0.018, -0.01);
    hair.rotation.x = -0.22;
    headGroup.add(hair);

    // Eyes & Eyebrows (expressive NMMs)
    const eyeL = new THREE.Mesh(new THREE.SphereGeometry(0.018, 12, 12), whiteMat);
    eyeL.position.set(-0.048, 0.02, 0.128);
    const pupilL = new THREE.Mesh(new THREE.SphereGeometry(0.01, 10, 10), darkMat);
    pupilL.position.set(0, 0, 0.012);
    eyeL.add(pupilL);

    const eyeR = eyeL.clone();
    eyeR.position.set(0.048, 0.02, 0.128);
    headGroup.add(eyeL, eyeR);

    const browL = new THREE.Mesh(new THREE.BoxGeometry(0.042, 0.01, 0.012), hairMat);
    browL.position.set(-0.048, 0.052, 0.132);
    const browR = browL.clone();
    browR.position.set(0.048, 0.052, 0.132);
    headGroup.add(browL, browR);

    const mouth = new THREE.Mesh(new THREE.CapsuleGeometry(0.008, 0.036, 6, 8), lipMat);
    mouth.rotation.z = Math.PI / 2;
    mouth.position.set(0, -0.055, 0.128);
    headGroup.add(mouth);

    // Arms + 3D Articulated Hands
    const createArm = (isRight: boolean): ArmRig => {
      const side = isRight ? 1 : -1;
      const shoulderPos = new THREE.Vector3(0.21 * side, 0.67, 0);
      const upperLen = 0.27;
      const foreLen = 0.25;

      const shoulderSphere = new THREE.Mesh(new THREE.SphereGeometry(0.052, 14, 14), sleeveMat);
      shoulderSphere.position.copy(shoulderPos);
      character.add(shoulderSphere);

      const upperArm = createCapsuleLimb(0.042, upperLen, sleeveMat);
      const elbowJoint = new THREE.Mesh(new THREE.SphereGeometry(0.038, 12, 12), skinMat);
      const forearm = createCapsuleLimb(0.034, foreLen, skinMat);
      const hand = buildHandRig(isRight, skinMat, sleeveMat);

      character.add(upperArm, elbowJoint, forearm, hand.wristGroup);
      return { shoulderPos, upperArm, elbowJoint, forearm, hand, upperLen, foreLen };
    };

    const rightArm = createArm(true);
    const leftArm = createArm(false);

    // Subtle drag-to-orbit camera yaw so user can inspect handshape angles
    let camYaw = 0;
    let dragging = false;
    let lastX = 0;
    const onPointerDown = (e: PointerEvent) => {
      dragging = true;
      lastX = e.clientX;
    };
    const onPointerMove = (e: PointerEvent) => {
      if (!dragging) return;
      camYaw = Math.max(-0.7, Math.min(0.7, camYaw + (e.clientX - lastX) * 0.008));
      lastX = e.clientX;
    };
    const onPointerUp = () => {
      dragging = false;
    };
    const domEl = renderer.domElement;
    domEl.addEventListener('pointerdown', onPointerDown);
    window.addEventListener('pointermove', onPointerMove);
    window.addEventListener('pointerup', onPointerUp);

    // Resize observer
    const handleResize = () => {
      if (!container) return;
      const w = container.clientWidth || 320;
      const h = compact ? 205 : 270;
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h, false);
      renderer.domElement.style.width = '100%';
      renderer.domElement.style.height = `${h}px`;
    };
    window.addEventListener('resize', handleResize);

    let rafId = 0;
    let lastTs = performance.now();
    let currentPose: BodyPose3DKeyframe = { t: 0, right: REST_RIGHT, left: REST_LEFT };

    const animate = (now: number) => {
      const dt = Math.min(60, now - lastTs);
      lastTs = now;

      const st = stateRef.current;
      const breath = Math.sin(now * 0.0022) * 0.006;

      let targetPose: BodyPose3DKeyframe = {
        t: 0,
        right: { ...REST_RIGHT, pos: [REST_RIGHT.pos[0], REST_RIGHT.pos[1] + breath, REST_RIGHT.pos[2]] },
        left: { ...REST_LEFT, pos: [REST_LEFT.pos[0], REST_LEFT.pos[1] + breath, REST_LEFT.pos[2]] },
        headRot: [0, 0, 0],
        browRaise: 0,
      };

      if (st.steps.length > 0 && st.isPlaying) {
        const curStep = st.steps[st.stepIdx];
        if (curStep) {
          st.elapsedInStep += dt * st.avatarSpeed;
          if (st.elapsedInStep >= curStep.durationMs) {
            st.elapsedInStep = 0;
            st.stepIdx += 1;
            if (st.stepIdx >= st.steps.length) {
              st.stepIdx = st.steps.length - 1;
              onPlaybackComplete();
            } else {
              onStepChange(st.stepIdx);
            }
          }
          const stepNow = st.steps[st.stepIdx];
          if (stepNow) {
            const sampleT = st.reducedMotion ? stepNow.durationMs * 0.5 : st.elapsedInStep;
            targetPose = sample3DAnimationAtTime(stepNow.anim, sampleT);
          }
        }
      } else if (st.steps.length > 0 && !st.isPlaying) {
        const pausedStep = st.steps[st.stepIdx];
        if (pausedStep) {
          targetPose = sample3DAnimationAtTime(pausedStep.anim, pausedStep.durationMs * 0.45);
        }
      }

      // Smooth exponential blend between poses so transitions between words never snap
      const blend = st.reducedMotion ? 1 : Math.min(1, dt * 0.016);
      const blendVec3 = (a: [number, number, number], b: [number, number, number]): [number, number, number] => [
        a[0] + (b[0] - a[0]) * blend,
        a[1] + (b[1] - a[1]) * blend,
        a[2] + (b[2] - a[2]) * blend,
      ];
      const blendHand = (a: HandPose3D, b: HandPose3D): HandPose3D => ({
        active: b.active,
        pos: blendVec3(a.pos, b.pos),
        rot: blendVec3(a.rot, b.rot),
        fingers: [
          a.fingers[0] + (b.fingers[0] - a.fingers[0]) * blend,
          a.fingers[1] + (b.fingers[1] - a.fingers[1]) * blend,
          a.fingers[2] + (b.fingers[2] - a.fingers[2]) * blend,
          a.fingers[3] + (b.fingers[3] - a.fingers[3]) * blend,
          a.fingers[4] + (b.fingers[4] - a.fingers[4]) * blend,
        ],
        spread: (a.spread ?? 1) + ((b.spread ?? 1) - (a.spread ?? 1)) * blend,
        pinch: b.pinch,
      });

      currentPose = {
        t: now,
        right: blendHand(currentPose.right, targetPose.right),
        left: blendHand(currentPose.left, targetPose.left),
        headRot: blendVec3(currentPose.headRot ?? [0, 0, 0], targetPose.headRot ?? [0, 0, 0]),
        browRaise: (currentPose.browRaise ?? 0) + ((targetPose.browRaise ?? 0) - (currentPose.browRaise ?? 0)) * blend,
      };

      // Update head, eyebrows, and periodic natural blink
      const hRot = currentPose.headRot ?? [0, 0, 0];
      headGroup.rotation.set(hRot[0], hRot[1], hRot[2]);
      const browOffset = (currentPose.browRaise ?? 0) * 0.014;
      browL.position.y = 0.052 + browOffset;
      browR.position.y = 0.052 + browOffset;
      browL.rotation.z = (currentPose.browRaise ?? 0) < -0.2 ? -0.18 : 0;
      browR.rotation.z = (currentPose.browRaise ?? 0) < -0.2 ? 0.18 : 0;

      const blinkCycle = now % 4200;
      const eyeScaleY = blinkCycle > 4060 ? 0.15 : 1;
      eyeL.scale.y = eyeScaleY;
      eyeR.scale.y = eyeScaleY;

      // Apply hand poses & solve 2-bone arm IK
      applyHandPose(rightArm.hand, currentPose.right, true);
      applyHandPose(leftArm.hand, currentPose.left, false);
      solve2BoneArm(
        rightArm,
        new THREE.Vector3(...currentPose.right.pos),
        true
      );
      solve2BoneArm(
        leftArm,
        new THREE.Vector3(...currentPose.left.pos),
        false
      );

      // Orbit camera cleanly around character chest
      const camDist = 1.54;
      camera.position.set(Math.sin(camYaw) * camDist, 0.65, Math.cos(camYaw) * camDist);
      camera.lookAt(0, 0.60, 0.08);

      renderer.render(scene, camera);
      rafId = requestAnimationFrame(animate);
    };

    rafId = requestAnimationFrame(animate);

    return () => {
      cancelAnimationFrame(rafId);
      domEl.removeEventListener('pointerdown', onPointerDown);
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('pointerup', onPointerUp);
      window.removeEventListener('resize', handleResize);
      renderer.dispose();
    };
  }, [compact, onPlaybackComplete, onStepChange]);

  if (webglUnavailable) {
    const active = steps[activeStepIdx];
    return (
      <div
        aria-label="Sign Language Visual Caption Fallback"
        className="w-full flex flex-col items-center justify-center bg-[#0F1117] px-4 text-center"
        style={{ height: compact ? 190 : 234 }}
      >
        <span className="text-xs font-semibold text-slate-400">3D WebGL unavailable on this browser</span>
        <span className="mt-2 px-4 py-1.5 rounded-full bg-sky-400/15 border border-sky-400/40 text-sky-300 text-lg font-extrabold tracking-wide">
          {active ? active.signKey : 'READY'}
        </span>
      </div>
    );
  }

  return (
    <div
      ref={containerRef}
      aria-label="3D Indian Sign Language Avatar"
      className="w-full max-w-full overflow-hidden flex items-center justify-center cursor-grab active:cursor-grabbing select-none"
      style={{ height: compact ? 190 : 234 }}
    />
  );
}
