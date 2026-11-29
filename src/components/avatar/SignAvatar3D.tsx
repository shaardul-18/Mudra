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
  baseShoulder: THREE.Vector3;
  shoulderPos: THREE.Vector3;
  shoulderCap: THREE.Mesh;
  upperArm: THREE.Mesh;
  elbowJoint: THREE.Mesh;
  forearm: THREE.Mesh;
  hand: HandRig;
  upperLen: number;
  foreLen: number;
}

function createCapsuleLimb(radius: number, length: number, material: THREE.Material): THREE.Mesh {
  const geo = new THREE.CapsuleGeometry(radius, Math.max(0.01, length - radius * 2), 10, 18);
  const mesh = new THREE.Mesh(geo, material);
  mesh.castShadow = true;
  return mesh;
}

/**
 * Creates a rounded anatomical palm mesh using beveled ExtrudeGeometry
 * so hands look sculpted and organic instead of sharp boxes.
 */
function createRoundedPalmGeometry(isRight: boolean): THREE.ExtrudeGeometry {
  const side = isRight ? 1 : -1;
  const shape = new THREE.Shape();
  // Slightly wider at knuckles (top), tapered cleanly to wrist (bottom)
  shape.moveTo(-0.028 * side, 0.0);
  shape.quadraticCurveTo(-0.042 * side, 0.045, -0.038 * side, 0.082);
  shape.quadraticCurveTo(-0.02 * side, 0.094, 0.0, 0.094);
  shape.quadraticCurveTo(0.025 * side, 0.094, 0.037 * side, 0.08);
  shape.quadraticCurveTo(0.04 * side, 0.042, 0.027 * side, 0.0);
  shape.quadraticCurveTo(0, -0.006, -0.028 * side, 0.0);

  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: 0.014,
    bevelEnabled: true,
    bevelThickness: 0.008,
    bevelSize: 0.007,
    bevelSegments: 4,
    curveSegments: 10,
  });
  geo.translate(0, 0, -0.007);
  return geo;
}

function buildHandRig(
  isRight: boolean,
  skinMat: THREE.Material,
  cuffMat: THREE.Material,
  accentMat: THREE.Material
): HandRig {
  const wristGroup = new THREE.Group();
  const side = isRight ? 1 : -1;

  // Sculpted rounded palm
  const palm = new THREE.Mesh(createRoundedPalmGeometry(isRight), skinMat);
  palm.castShadow = true;
  wristGroup.add(palm);

  // Clean hoodie cuff + subtle sky accent ring so wrist tilt reads clearly
  const cuff = new THREE.Mesh(new THREE.CylinderGeometry(0.031, 0.034, 0.024, 18), cuffMat);
  cuff.position.set(0, -0.012, 0);
  wristGroup.add(cuff);

  const cuffTrim = new THREE.Mesh(new THREE.TorusGeometry(0.0315, 0.0028, 8, 22), accentMat);
  cuffTrim.rotation.x = Math.PI / 2;
  cuffTrim.position.set(0, -0.001, 0);
  wristGroup.add(cuffTrim);

  // 5 tapered anatomical fingers (thumb, index, middle, ring, pinky)
  const fingerConfigs = [
    { x: -0.041 * side, y: 0.028, z: 0.011, len: 0.062, rad: 0.0108, splay: 0.56 * side, isThumb: true },
    { x: -0.027 * side, y: 0.09, z: 0, len: 0.078, rad: 0.0092, splay: 0.14 * side, isThumb: false },
    { x: -0.007 * side, y: 0.095, z: 0, len: 0.086, rad: 0.0096, splay: 0.03 * side, isThumb: false },
    { x: 0.013 * side, y: 0.092, z: 0, len: 0.078, rad: 0.009, splay: -0.08 * side, isThumb: false },
    { x: 0.031 * side, y: 0.084, z: 0, len: 0.063, rad: 0.008, splay: -0.18 * side, isThumb: false },
  ];

  const fingers: FingerRig[] = fingerConfigs.map((cfg) => {
    const baseGroup = new THREE.Group();
    baseGroup.position.set(cfg.x, cfg.y, cfg.z);

    // Subtle knuckle cap for realism
    const knuckle = new THREE.Mesh(new THREE.SphereGeometry(cfg.rad * 1.05, 10, 10), skinMat);
    baseGroup.add(knuckle);

    const seg1 = cfg.len * 0.42;
    const seg2 = cfg.len * 0.32;
    const seg3 = cfg.len * 0.26;

    const j1 = new THREE.Group();
    const m1 = createCapsuleLimb(cfg.rad, seg1, skinMat);
    m1.position.set(0, seg1 / 2, 0);
    j1.add(m1);

    const j2 = new THREE.Group();
    j2.position.set(0, seg1, 0);
    const m2 = createCapsuleLimb(cfg.rad * 0.9, seg2, skinMat);
    m2.position.set(0, seg2 / 2, 0);
    j2.add(m2);

    const j3 = new THREE.Group();
    j3.position.set(0, seg2, 0);
    const m3 = createCapsuleLimb(cfg.rad * 0.8, seg3, skinMat);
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
  arm.shoulderCap.position.copy(shoulder);

  const toWrist = new THREE.Vector3().subVectors(wristTarget, shoulder);
  const maxReach = (arm.upperLen + arm.foreLen) * 0.97;
  const dist = Math.min(maxReach, Math.max(0.08, toWrist.length()));
  const dir = toWrist.clone().normalize();

  const a = arm.upperLen;
  const b = arm.foreLen;
  const cosAngle = Math.max(-0.98, Math.min(0.98, (a * a + dist * dist - b * b) / (2 * a * dist)));
  const sinAngle = Math.sqrt(Math.max(0, 1 - cosAngle * cosAngle));

  const poleHint = new THREE.Vector3(0.55 * side, -0.75, -0.25).normalize();
  const orthoPole = poleHint
    .clone()
    .sub(dir.clone().multiplyScalar(poleHint.dot(dir)))
    .normalize();

  const elbowPos = shoulder
    .clone()
    .add(dir.clone().multiplyScalar(a * cosAngle))
    .add(orthoPole.multiplyScalar(a * sinAngle));

  const midUpper = shoulder.clone().add(elbowPos).multiplyScalar(0.5);
  arm.upperArm.position.copy(midUpper);
  arm.upperArm.quaternion.setFromUnitVectors(
    new THREE.Vector3(0, 1, 0),
    elbowPos.clone().sub(shoulder).normalize()
  );

  arm.elbowJoint.position.copy(elbowPos);

  const clampedWrist = shoulder.clone().add(dir.multiplyScalar(dist));
  const midFore = elbowPos.clone().add(clampedWrist).multiplyScalar(0.5);
  arm.forearm.position.copy(midFore);
  arm.forearm.quaternion.setFromUnitVectors(
    new THREE.Vector3(0, 1, 0),
    clampedWrist.clone().sub(elbowPos).normalize()
  );

  arm.hand.wristGroup.position.copy(clampedWrist);
}

/**
 * Generates a smooth radial gradient texture for the subtle studio backdrop halo.
 */
function createBackdropHaloTexture(): THREE.CanvasTexture | null {
  if (typeof document === 'undefined') return null;
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;
  const grad = ctx.createRadialGradient(128, 118, 12, 128, 128, 124);
  grad.addColorStop(0, '#1D2940');
  grad.addColorStop(0.55, '#131926');
  grad.addColorStop(1, '#0F1117');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 256, 256);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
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

    const camera = new THREE.PerspectiveCamera(36, width / height, 0.1, 20);
    camera.position.set(0, 0.68, 1.72);
    camera.lookAt(0, 0.63, 0.08);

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
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.1;
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    container.innerHTML = '';
    container.appendChild(renderer.domElement);

    // Soft studio radial halo behind character
    const haloTex = createBackdropHaloTexture();
    if (haloTex) {
      const backdrop = new THREE.Mesh(
        new THREE.PlaneGeometry(2.6, 2.0),
        new THREE.MeshBasicMaterial({ map: haloTex, depthWrite: false })
      );
      backdrop.position.set(0, 0.62, -0.75);
      scene.add(backdrop);
    }

    // 3-Point Studio Lighting (Warm Key + Cool Sky Rim + Soft Fill)
    const hemi = new THREE.HemisphereLight('#F8FAFC', '#1E293B', 1.15);
    scene.add(hemi);

    const keyLight = new THREE.DirectionalLight('#FFF5E8', 1.85);
    keyLight.position.set(1.15, 1.75, 2.3);
    keyLight.castShadow = true;
    scene.add(keyLight);

    const fillLight = new THREE.DirectionalLight('#93C5FD', 0.65);
    fillLight.position.set(-1.3, 0.85, 1.4);
    scene.add(fillLight);

    const rimLight = new THREE.DirectionalLight('#38BDF8', 1.25);
    rimLight.position.set(-1.35, 1.35, -1.25);
    scene.add(rimLight);

    // Warm, natural PBR materials
    const skinMat = new THREE.MeshStandardMaterial({ color: '#E2AC8B', roughness: 0.46, metalness: 0.02 });
    const shirtMat = new THREE.MeshStandardMaterial({ color: '#1E293B', roughness: 0.72, metalness: 0.05 });
    const sleeveMat = new THREE.MeshStandardMaterial({ color: '#28364A', roughness: 0.68, metalness: 0.05 });
    const collarMat = new THREE.MeshStandardMaterial({ color: '#334155', roughness: 0.78 });
    const accentMat = new THREE.MeshStandardMaterial({ color: '#38BDF8', roughness: 0.35, metalness: 0.15 });
    const hairMat = new THREE.MeshStandardMaterial({ color: '#14171F', roughness: 0.78 });
    const scleraMat = new THREE.MeshStandardMaterial({ color: '#F8FAFC', roughness: 0.22 });
    const irisMat = new THREE.MeshStandardMaterial({ color: '#2D1E16', roughness: 0.25 });
    const pupilMat = new THREE.MeshStandardMaterial({ color: '#090A0D', roughness: 0.15 });
    const lipMat = new THREE.MeshStandardMaterial({ color: '#B86F60', roughness: 0.52 });

    const character = new THREE.Group();
    scene.add(character);

    // Sculpted Upper Body Group (allows torso lean/twist & breathing)
    const upperBodyGroup = new THREE.Group();
    upperBodyGroup.position.set(0, 0.22, 0);
    character.add(upperBodyGroup);

    // Sculpted athletic hoodie silhouette via LatheGeometry (clean taper from waist to shoulders)
    const torsoProfile = [
      new THREE.Vector2(0.142, 0.0),
      new THREE.Vector2(0.148, 0.14),
      new THREE.Vector2(0.168, 0.29),
      new THREE.Vector2(0.195, 0.41),
      new THREE.Vector2(0.172, 0.47),
      new THREE.Vector2(0.088, 0.495),
    ];
    const torso = new THREE.Mesh(new THREE.LatheGeometry(torsoProfile, 28), shirtMat);
    torso.scale.set(1.06, 1.0, 0.78);
    torso.castShadow = true;
    upperBodyGroup.add(torso);

    // Hoodie collar & subtle chest placket
    const collar = new THREE.Mesh(new THREE.TorusGeometry(0.086, 0.02, 12, 26), collarMat);
    collar.rotation.x = Math.PI / 2 - 0.14;
    collar.position.set(0, 0.488, 0.008);
    upperBodyGroup.add(collar);

    const centerSeam = new THREE.Mesh(new THREE.CapsuleGeometry(0.004, 0.14, 4, 8), collarMat);
    centerSeam.position.set(0, 0.39, 0.136);
    centerSeam.rotation.x = -0.05;
    upperBodyGroup.add(centerSeam);

    // Neck & Expressive Head Group
    const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.048, 0.058, 0.11, 20), skinMat);
    neck.position.set(0, 0.54, 0.004);
    upperBodyGroup.add(neck);

    const headGroup = new THREE.Group();
    headGroup.position.set(0, 0.705, 0.014);
    upperBodyGroup.add(headGroup);

    // Single smooth sculpted head + ears + subtle nose
    const cranium = new THREE.Mesh(new THREE.SphereGeometry(0.14, 32, 32), skinMat);
    cranium.scale.set(0.89, 1.06, 0.94);
    headGroup.add(cranium);

    const earL = new THREE.Mesh(new THREE.SphereGeometry(0.024, 12, 12), skinMat);
    earL.scale.set(0.45, 1.0, 0.72);
    earL.position.set(-0.123, -0.005, -0.004);
    const earR = earL.clone();
    earR.position.x = 0.123;
    headGroup.add(earL, earR);

    const nose = new THREE.Mesh(new THREE.CapsuleGeometry(0.009, 0.016, 6, 10), skinMat);
    nose.position.set(0, -0.01, 0.13);
    nose.rotation.x = -0.22;
    headGroup.add(nose);

    // Layered stylized hair (crown + swept side-part bangs + back taper)
    const hairCrown = new THREE.Mesh(
      new THREE.SphereGeometry(0.144, 24, 18, 0, Math.PI * 2, 0, Math.PI * 0.58),
      hairMat
    );
    hairCrown.scale.set(0.93, 1.02, 0.97);
    hairCrown.position.set(0, 0.026, -0.008);
    hairCrown.rotation.x = -0.24;
    headGroup.add(hairCrown);

    const hairSweep = new THREE.Mesh(new THREE.CapsuleGeometry(0.036, 0.11, 8, 12), hairMat);
    hairSweep.rotation.z = Math.PI / 2 - 0.18;
    hairSweep.rotation.y = 0.22;
    hairSweep.position.set(0.02, 0.108, 0.068);
    headGroup.add(hairSweep);

    // Friendly almond-shaped eyes with iris, pupil, specular catchlight & eyelids
    const buildEye = (xOffset: number) => {
      const eyeSocket = new THREE.Group();
      eyeSocket.position.set(xOffset, 0.015, 0.116);

      const sclera = new THREE.Mesh(new THREE.SphereGeometry(0.0185, 16, 16), scleraMat);
      sclera.scale.set(1.08, 0.88, 0.65);
      eyeSocket.add(sclera);

      const iris = new THREE.Mesh(new THREE.SphereGeometry(0.0115, 14, 14), irisMat);
      iris.scale.set(1, 1, 0.55);
      iris.position.set(0, 0, 0.0085);
      eyeSocket.add(iris);

      const pupil = new THREE.Mesh(new THREE.SphereGeometry(0.0068, 12, 12), pupilMat);
      pupil.scale.set(1, 1, 0.55);
      pupil.position.set(0, 0, 0.011);
      eyeSocket.add(pupil);

      const catchlight = new THREE.Mesh(new THREE.SphereGeometry(0.0026, 8, 8), scleraMat);
      catchlight.position.set(0.004, 0.0045, 0.0145);
      eyeSocket.add(catchlight);

      const lid = new THREE.Mesh(
        new THREE.SphereGeometry(0.0195, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.48),
        skinMat
      );
      lid.scale.set(1.12, 0.92, 0.72);
      lid.rotation.x = -0.62;
      eyeSocket.add(lid);

      return { eyeSocket, lid };
    };

    const leftEye = buildEye(-0.044);
    const rightEye = buildEye(0.044);
    headGroup.add(leftEye.eyeSocket, rightEye.eyeSocket);

    const browL = new THREE.Mesh(new THREE.CapsuleGeometry(0.0042, 0.032, 4, 8), hairMat);
    browL.rotation.z = Math.PI / 2 + 0.06;
    browL.position.set(-0.044, 0.046, 0.122);
    const browR = new THREE.Mesh(new THREE.CapsuleGeometry(0.0042, 0.032, 4, 8), hairMat);
    browR.rotation.z = Math.PI / 2 - 0.06;
    browR.position.set(0.044, 0.046, 0.122);
    headGroup.add(browL, browR);

    // Friendly warm capsule smile
    const mouth = new THREE.Mesh(new THREE.CapsuleGeometry(0.0065, 0.032, 6, 10), lipMat);
    mouth.rotation.z = Math.PI / 2;
    mouth.position.set(0, -0.056, 0.124);
    headGroup.add(mouth);

    // Arms + Sculpted Rounded Hands
    const createArm = (isRight: boolean): ArmRig => {
      const side = isRight ? 1 : -1;
      const baseShoulder = new THREE.Vector3(0.205 * side, 0.655, 0.0);
      const shoulderPos = baseShoulder.clone();
      const upperLen = 0.265;
      const foreLen = 0.245;

      const shoulderCap = new THREE.Mesh(new THREE.SphereGeometry(0.051, 16, 16), sleeveMat);
      shoulderCap.position.copy(shoulderPos);
      character.add(shoulderCap);

      const upperArm = createCapsuleLimb(0.042, upperLen, sleeveMat);
      const elbowJoint = new THREE.Mesh(new THREE.SphereGeometry(0.036, 14, 14), skinMat);
      const forearm = createCapsuleLimb(0.032, foreLen, skinMat);
      const hand = buildHandRig(isRight, skinMat, sleeveMat, accentMat);

      character.add(upperArm, elbowJoint, forearm, hand.wristGroup);
      return { baseShoulder, shoulderPos, shoulderCap, upperArm, elbowJoint, forearm, hand, upperLen, foreLen };
    };

    const rightArm = createArm(true);
    const leftArm = createArm(false);

    // Drag-to-orbit camera yaw so user can inspect palm/finger orientation from any angle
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

    const handleResize = () => {
      if (!container) return;
      const w = container.clientWidth || 320;
      const h = compact ? 190 : 234;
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
    let smoothLeanX = 0;
    let smoothLeanY = 0;
    let smoothLeanZ = 0;

    const animate = (now: number) => {
      const dt = Math.min(60, now - lastTs);
      lastTs = now;

      const st = stateRef.current;
      const breath = Math.sin(now * 0.002) * 0.005;
      const idleSway = Math.sin(now * 0.0013) * 0.018;

      let targetPose: BodyPose3DKeyframe = {
        t: 0,
        right: { ...REST_RIGHT, pos: [REST_RIGHT.pos[0], REST_RIGHT.pos[1] + breath, REST_RIGHT.pos[2]] },
        left: { ...REST_LEFT, pos: [REST_LEFT.pos[0], REST_LEFT.pos[1] + breath, REST_LEFT.pos[2]] },
        headRot: [0, idleSway * 0.4, 0],
        browRaise: 0,
      };

      const activelySigning = st.steps.length > 0 && st.isPlaying;
      if (activelySigning) {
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

      // Silky exponential pose smoothing
      const blend = st.reducedMotion ? 1 : Math.min(1, dt * 0.017);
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

      // Whole-body secondary kinematics: torso lean & shoulder elevation follow active hands
      const rPos = currentPose.right.pos;
      const lPos = currentPose.left.pos;
      const targetLeanY = st.reducedMotion
        ? 0
        : (currentPose.right.active ? -rPos[0] * 0.14 : 0) +
          (currentPose.left.active ? -lPos[0] * 0.1 : 0) +
          idleSway * 0.5;
      const targetLeanX = st.reducedMotion
        ? 0
        : (currentPose.right.active ? (rPos[2] - 0.2) * 0.08 : 0) + breath * 0.6;
      const targetLeanZ = st.reducedMotion ? 0 : idleSway * 0.28;

      smoothLeanX += (targetLeanX - smoothLeanX) * 0.1;
      smoothLeanY += (targetLeanY - smoothLeanY) * 0.1;
      smoothLeanZ += (targetLeanZ - smoothLeanZ) * 0.1;
      upperBodyGroup.rotation.set(smoothLeanX, smoothLeanY, smoothLeanZ);
      upperBodyGroup.position.y = 0.22 + breath * 0.6;

      // Dynamic clavicle/shoulder elevation when arms raise above chest
      const rLift = Math.max(0, (rPos[1] - 0.55) * 0.075);
      const lLift = Math.max(0, (lPos[1] - 0.55) * 0.075);
      rightArm.shoulderPos.set(
        rightArm.baseShoulder.x,
        rightArm.baseShoulder.y + rLift + breath * 0.8,
        rightArm.baseShoulder.z
      );
      leftArm.shoulderPos.set(
        leftArm.baseShoulder.x,
        leftArm.baseShoulder.y + lLift + breath * 0.8,
        leftArm.baseShoulder.z
      );

      // Head gaze subtly tracks active signing hand + non-manual NMMs
      const hRot = currentPose.headRot ?? [0, 0, 0];
      const gazeYaw = activelySigning && currentPose.right.active ? -rPos[0] * 0.12 : 0;
      const gazePitch = activelySigning && currentPose.right.active ? (0.65 - rPos[1]) * 0.08 : 0;
      headGroup.rotation.set(hRot[0] + gazePitch, hRot[1] + gazeYaw, hRot[2]);

      const browOffset = (currentPose.browRaise ?? 0) * 0.014;
      browL.position.y = 0.045 + browOffset;
      browR.position.y = 0.045 + browOffset;
      browL.rotation.z = Math.PI / 2 + ((currentPose.browRaise ?? 0) < -0.2 ? -0.18 : 0.06);
      browR.rotation.z = Math.PI / 2 - ((currentPose.browRaise ?? 0) < -0.2 ? -0.18 : 0.06);

      // Smooth organic eyelid blink (closes gently over 180ms every ~4.2s)
      const blinkPhase = now % 4200;
      const blinkAmt =
        blinkPhase > 4020 ? Math.sin(((blinkPhase - 4020) / 180) * Math.PI) : 0;
      leftEye.lid.rotation.x = -0.62 + blinkAmt * 1.45;
      rightEye.lid.rotation.x = -0.62 + blinkAmt * 1.45;

      // Subtle expressive mouth motion when actively signing
      const mouthOpen = activelySigning ? 1 + Math.abs(Math.sin(now * 0.008)) * 0.28 : 1;
      mouth.scale.set(1, mouthOpen, 1);

      // Apply hand poses & solve 2-bone arm IK
      applyHandPose(rightArm.hand, currentPose.right, true);
      applyHandPose(leftArm.hand, currentPose.left, false);
      solve2BoneArm(rightArm, new THREE.Vector3(...rPos), true);
      solve2BoneArm(leftArm, new THREE.Vector3(...lPos), false);

      const camDist = 1.72;
      camera.position.set(Math.sin(camYaw) * camDist, 0.68, Math.cos(camYaw) * camDist);
      camera.lookAt(0, 0.63, 0.08);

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
      haloTex?.dispose();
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
