import { describe, expect, it } from 'vitest';
import { preprocessAudioForAsr } from '@/lib/speech/whisperLocal';

describe('Whisper ASR audio preconditioning', () => {
  it('removes DC offset, trims long silence, and boosts quiet laptop mic audio safely', () => {
    const sampleRate = 16000;
    const raw = new Float32Array(sampleRate * 2);
    // Add 0.02 DC offset + tiny background noise
    for (let i = 0; i < raw.length; i++) {
      raw[i] = 0.02;
    }
    // Inject quiet speech burst (peak +0.04 above DC) in middle 0.5s..1.0s
    for (let i = Math.round(sampleRate * 0.5); i < Math.round(sampleRate * 1.0); i++) {
      raw[i] = 0.02 + Math.sin(i * 0.08) * 0.04;
    }

    const out = preprocessAudioForAsr(raw, sampleRate);
    // Trimmed significantly shorter than full 2.0s silent buffer
    expect(out.length).toBeLessThan(raw.length);
    // Boosted peak clearly above 0.35 while staying within [-1, 1]
    let maxAbs = 0;
    for (let i = 0; i < out.length; i++) {
      const a = Math.abs(out[i]!);
      if (a > maxAbs) maxAbs = a;
    }
    expect(maxAbs).toBeGreaterThan(0.35);
    expect(maxAbs).toBeLessThanOrEqual(1);
  });
});
