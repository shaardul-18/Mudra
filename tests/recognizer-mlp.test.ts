import { describe, expect, it } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';
import { extractGeometricFeatures } from '@/lib/recognizer/features';
import { TrainedMlpRecognizer } from '@/lib/recognizer/mlp';
import { HybridSignRecognizer } from '@/lib/recognizer/hybrid';

function makeRealLikeHand(
  ext: [number, number, number, number, number],
  spread = 1.0,
  thumbAcross = false
): number[][] {
  const pts: number[][] = [[0.5, 0.7, 0]];
  const mcpX = [-0.04, -0.024, 0, 0.024, 0.048];
  const mcpY = [-0.045, -0.1, -0.105, -0.098, -0.088];
  const lens = [
    [0.032, 0.026, 0.022],
    [0.038, 0.026, 0.02],
    [0.042, 0.029, 0.022],
    [0.038, 0.027, 0.02],
    [0.03, 0.021, 0.017],
  ];
  const baseAngles = [-0.65, -0.14, 0, 0.14, 0.3];

  for (let f = 0; f < 5; f++) {
    const e = ext[f]!;
    const curl = 1 - e;
    const splay = baseAngles[f]! * spread;
    const mx = mcpX[f]! * (0.85 + 0.15 * spread);
    const my = mcpY[f]!;
    const [l1, l2, l3] = lens[f]!;

    if (f === 0) {
      let dx = Math.sin(splay) * (0.4 + 0.6 * e);
      let dy = -Math.cos(splay) * (0.4 + 0.6 * e);
      if (thumbAcross) {
        dx = 0.75;
        dy = -0.35;
      }
      const p1 = [0.5 + mx * 0.65, 0.7 + my * 0.65, -0.01];
      const p2 = [0.5 + mx, 0.7 + my, -0.015];
      const p3 = [p2[0]! + dx * l2!, p2[1]! + dy * l2!, -0.015 - 0.018 * curl];
      const p4 = [
        p3[0]! + dx * l3! * (1 - 0.5 * curl),
        p3[1]! + dy * l3! * (1 - 0.4 * curl),
        p3[2]! - 0.02 * curl,
      ];
      pts.push(p1, p2, p3, p4);
    } else {
      const a1 = curl * 1.15;
      const a2 = a1 + curl * 1.25;
      const a3 = a2 + curl * 0.85;
      const dx = Math.sin(splay);
      const p1 = [0.5 + mx, 0.7 + my, 0];
      const p2 = [p1[0]! + dx * l1! * Math.cos(a1), p1[1]! - l1! * Math.cos(a1), -l1! * Math.sin(a1)];
      const p3 = [p2[0]! + dx * l2! * Math.cos(a2), p2[1]! - l2! * Math.cos(a2), p2[2]! - l2! * Math.sin(a2)];
      const p4 = [p3[0]! + dx * l3! * Math.cos(a3), p3[1]! - l3! * Math.cos(a3), p3[2]! - l3! * Math.sin(a3)];
      pts.push(p1, p2, p3, p4);
    }
  }
  return pts;
}

describe('Biomechanical features & Trained ISL MLP', () => {
  it('computes 20 bounded invariant features with mirror invariance', () => {
    const rightHand = makeRealLikeHand([0.2, 1, 1, 0.08, 0.08], 1.55); // V-sign
    const leftHand = rightHand.map(([x, y, z]) => [1 - x!, y!, z!]);

    const fR = extractGeometricFeatures(rightHand);
    const fL = extractGeometricFeatures(leftHand);

    expect(fR).toHaveLength(20);
    // Finger extensions & pairwise distances match closely across left/right mirror
    for (let i = 0; i < 14; i++) {
      expect(Math.abs(fR[i]! - fL[i]!)).toBeLessThan(0.05);
    }
  });

  it('loads trained public/models/isl-mlp.json and predicts V and HELLO accurately', () => {
    const jsonPath = path.resolve(process.cwd(), 'public/models/isl-mlp.json');
    const payload = JSON.parse(fs.readFileSync(jsonPath, 'utf-8'));

    const rec = new TrainedMlpRecognizer();
    (rec as unknown as { model: unknown }).model = payload;

    const vHand = makeRealLikeHand([0.2, 1, 1, 0.08, 0.08], 1.55, true);
    const vGuesses = rec.predict([{ t: 0, hands: [vHand] }]);
    expect(vGuesses[0]?.gloss).toBe('V');
    expect(vGuesses[0]?.confidence).toBeGreaterThan(0.8);

    const openHand = makeRealLikeHand([1, 1, 1, 1, 1], 1.35);
    const helloGuesses = rec.predict([{ t: 0, hands: [openHand] }], {
      categoryName: 'Open_Palm',
      score: 0.91,
    });
    expect(helloGuesses[0]?.gloss).toBe('HELLO');
    expect(helloGuesses[0]?.confidence).toBeGreaterThan(0.85);
  });

  it('recognizes webcam finger states, motion, and two-hand signs via HybridSignRecognizer', () => {
    const hybrid = new HybridSignRecognizer();

    // Two index fingers -> PAIN
    const idxHand = makeRealLikeHand([0.1, 1, 0.05, 0.05, 0.05], 1.0, true);
    const pain = hybrid.predict([{ t: 0, hands: [idxHand, idxHand] }]);
    expect(pain[0]?.gloss).toBe('PAIN');
    expect(pain[0]?.confidence).toBeGreaterThanOrEqual(0.85);

    // Thumb + pinky -> CALL
    const callHand = makeRealLikeHand([1, 0.05, 0.05, 0.05, 1], 1.4);
    const call = hybrid.predict([{ t: 0, hands: [callHand] }]);
    expect(call[0]?.gloss).toBe('CALL');

    // Waving index -> WHERE
    const waveFrames = [0, 1, 2, 3].map((i) => ({
      t: i * 80,
      hands: [idxHand.map(([x, y, z]) => [x! + (i % 2 === 0 ? -0.05 : 0.05), y!, z!])],
    }));
    const where = hybrid.predict(waveFrames);
    expect(where[0]?.gloss).toBe('WHERE');

    // Words mode never leaks single alphabet letters; Spell mode predicts letters cleanly
    const lHand = makeRealLikeHand([1, 1, 0.05, 0.05, 0.05], 1.2);
    const spellL = hybrid.predict([{ t: 0, hands: [lHand] }], null, 'spell');
    expect(spellL[0]?.gloss).toBe('L');

    // Fast non-wave motion transition suppresses auto-accept (>=0.85) to avoid random garbage emits
    const jumpCall1 = callHand;
    const jumpCall2 = callHand.map(([x, y, z]) => [x! + 0.08, y!, z!]);
    const transitionCall = hybrid.predict(
      [
        { t: 0, hands: [jumpCall1] },
        { t: 40, hands: [jumpCall2] },
      ],
      null,
      'words'
    );
    expect(transitionCall[0]?.confidence ?? 0).toBeLessThan(0.85);

    // Pointing inward toward self (straight index bones pointing in -Z toward camera) -> 'I', NOT 'WHERE'
    const pointSelfHand = idxHand.map(([x, y, z], idx) => {
      if (idx === 6) return [x!, idxHand[5]![1]!, (z ?? 0) - 0.045];
      if (idx === 7) return [x!, idxHand[5]![1]!, (z ?? 0) - 0.085];
      if (idx === 8) return [x!, idxHand[5]![1]!, (z ?? 0) - 0.125];
      return [x!, y!, z ?? 0];
    });
    const iGuess = hybrid.predict([{ t: 0, hands: [pointSelfHand] }], null, 'words');
    expect(iGuess[0]?.gloss).toBe('I');

    // Open flat hand near chin moving downward -> 'THANK-YOU' (beats Open_Palm 'HELLO')
    const flatHand = makeRealLikeHand([0.2, 1, 1, 1, 1], 0.45);
    const tyFrames = [0, 1, 2].map((i) => ({
      t: i * 60,
      hands: [flatHand.map(([x, y, z]) => [x!, y! - 0.25 + i * 0.04, z!])],
    }));
    const tyGuess = hybrid.predict(tyFrames, { categoryName: 'Open_Palm', score: 0.9 }, 'words');
    expect(tyGuess[0]?.gloss).toBe('THANK-YOU');

    // Forward-tilted chin salute (flat palm angled toward camera) -> 'THANK-YOU' even when almost stationary
    const wristY = flatHand[0]![1]!;
    const forwardTiltHand = flatHand.map(([x, y, z], idx) => {
      if (idx === 0) return [x!, wristY - 0.14, z ?? 0];
      const dy = wristY - y!;
      return [x!, wristY - 0.14 - dy * 0.45, (z ?? 0) - dy * 0.85];
    });
    const tyTiltGuess = hybrid.predict(
      [{ t: 0, hands: [forwardTiltHand] }],
      { categoryName: 'Open_Palm', score: 0.92 },
      'words'
    );
    expect(tyTiltGuess[0]?.gloss).toBe('THANK-YOU');

    // Stationary Open_Palm now emits HELLO cleanly (>=0.85); smoother's requireChangeToRepeat prevents spam
    const openSpreadHand = makeRealLikeHand([1, 1, 1, 1, 1], 1.35);
    const stationaryHello = hybrid.predict(
      [{ t: 0, hands: [openSpreadHand] }],
      { categoryName: 'Open_Palm', score: 0.92 },
      'words'
    );
    expect(stationaryHello[0]?.gloss).toBe('HELLO');
    expect(stationaryHello[0]?.confidence ?? 0).toBeGreaterThanOrEqual(0.85);

    // Open-close finger flap wave ("bye-bye" x2 cycles) -> 'GOODBYE'
    const curledPalm = makeRealLikeHand([0.2, 0.1, 0.1, 0.1, 0.1], 0.5);
    const goodbyeFrames = [
      { t: 100, hands: [openSpreadHand] },
      { t: 200, hands: [curledPalm] },
      { t: 300, hands: [openSpreadHand] },
      { t: 400, hands: [curledPalm] },
      { t: 500, hands: [openSpreadHand] },
    ];
    const byeGuess = hybrid.predict(goodbyeFrames, null, 'words');
    expect(byeGuess[0]?.gloss).toBe('GOODBYE');

    // Sideways upright open hand beside face (thumb hidden, fingers together) -> 'HELLO', NOT 'THANK-YOU' or 'GOODBYE'
    const sideSaluteHello = makeRealLikeHand([0.1, 1, 1, 1, 1], 0.4);
    const sideHello = hybrid.predict(
      [{ t: 0, hands: [sideSaluteHello] }],
      { categoryName: 'Open_Palm', score: 0.9 },
      'words'
    );
    expect(sideHello[0]?.gloss).toBe('HELLO');

    // Fist on chest (wristY >= 0.54) or rubbing chest -> 'SORRY'
    const fistUpper = curledPalm.map(([x, y, z]) => [x!, y! - 0.35, z!]);
    const yesGuess = hybrid.predict(
      [{ t: 0, hands: [fistUpper] }],
      { categoryName: 'Closed_Fist', score: 0.9 },
      'words'
    );
    expect(yesGuess[0]?.gloss).toBe('YES');
    const sorryGuess = hybrid.predict(
      [{ t: 0, hands: [curledPalm] }],
      { categoryName: 'Closed_Fist', score: 0.9 },
      'words'
    );
    expect(sorryGuess[0]?.gloss).toBe('SORRY');

    // Flat hand near chin moving downward (even with foreshortened pinky) -> 'THANK-YOU', NOT 'WATER'
    const flat3Together = makeRealLikeHand([0.1, 1, 1, 1, 0.2], 0.35);
    const tyNoPinky = hybrid.predict(
      [
        { t: 0, hands: [flat3Together.map(([x, y, z]) => [x!, y! - 0.25, z!])] },
        { t: 70, hands: [flat3Together.map(([x, y, z]) => [x!, y! - 0.19, z!])] },
      ],
      { categoryName: 'Open_Palm', score: 0.88 },
      'words'
    );
    expect(tyNoPinky[0]?.gloss).toBe('THANK-YOU');

    // Splayed 3 fingers -> 'WATER'
    const splayedWater = makeRealLikeHand([0.1, 1, 1, 1, 0.05], 1.3);
    const waterGuess = hybrid.predict([{ t: 0, hands: [splayedWater] }], null, 'words');
    expect(waterGuess[0]?.gloss).toBe('WATER');

    // Pointing inward (+Z toward chest) -> 'I', NOT 'YOU' or 'WHERE'
    const chestPointHand = idxHand.map(([x, y, z], idx) => {
      if (idx === 6) return [x!, idxHand[5]![1]! + 0.01, (z ?? 0) + 0.03];
      if (idx === 7) return [x!, idxHand[5]![1]! + 0.02, (z ?? 0) + 0.06];
      if (idx === 8) return [x!, idxHand[5]![1]! + 0.03, (z ?? 0) + 0.09];
      return [x!, y!, z ?? 0];
    });
    const chestI = hybrid.predict([{ t: 0, hands: [chestPointHand] }], null, 'words');
    expect(chestI[0]?.gloss).toBe('I');

    // Cupped C-hand -> 'NEED' in words mode, 'C' in spell mode
    const cHand = makeRealLikeHand([0.6, 0.45, 0.45, 0.45, 0.45], 0.7);
    const needGuess = hybrid.predict([{ t: 0, hands: [cHand] }], null, 'words');
    expect(needGuess[0]?.gloss).toBe('NEED');
    const cSpell = hybrid.predict([{ t: 0, hands: [cHand] }], null, 'spell');
    expect(cSpell[0]?.gloss).toBe('C');
  });
});
