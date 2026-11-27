import type { LanguageCode } from '@/types';

export interface SpeakResult {
  spoken: boolean;
  voiceMissing: boolean;
  voiceName?: string;
}

export function getAvailableVoices(): SpeechSynthesisVoice[] {
  if (typeof window === 'undefined' || !('speechSynthesis' in window)) return [];
  return window.speechSynthesis.getVoices();
}

export function findBestVoice(lang: LanguageCode): SpeechSynthesisVoice | null {
  const voices = getAvailableVoices();
  if (voices.length === 0) return null;

  const exact = voices.find((v) => v.lang.toLowerCase() === lang.toLowerCase());
  if (exact) return exact;

  const base = lang.split('-')[0]?.toLowerCase() ?? '';
  const prefixMatch = voices.find((v) => v.lang.toLowerCase().startsWith(`${base}-`) || v.lang.toLowerCase() === base);
  return prefixMatch ?? null;
}

export function hasVoiceForLanguage(lang: LanguageCode): boolean {
  if (typeof window === 'undefined' || !('speechSynthesis' in window)) return false;
  const voices = getAvailableVoices();
  if (voices.length === 0) return true; // Voices may still be loading asynchronously on initial render
  return findBestVoice(lang) !== null;
}

export function speakText(
  text: string,
  lang: LanguageCode,
  options?: { rate?: number; onEnd?: () => void }
): SpeakResult {
  const trimmed = text.trim();
  if (!trimmed || typeof window === 'undefined' || !('speechSynthesis' in window)) {
    options?.onEnd?.();
    return { spoken: false, voiceMissing: true };
  }

  try {
    window.speechSynthesis.cancel();
    const utterance = new SpeechSynthesisUtterance(trimmed);
    utterance.lang = lang;
    utterance.rate = options?.rate ?? 0.95;

    const bestVoice = findBestVoice(lang);
    const voicesLoaded = getAvailableVoices().length > 0;
    const voiceMissing = voicesLoaded && !bestVoice;

    if (bestVoice) {
      utterance.voice = bestVoice;
    }

    utterance.onend = () => options?.onEnd?.();
    utterance.onerror = () => options?.onEnd?.();

    window.speechSynthesis.speak(utterance);
    return {
      spoken: true,
      voiceMissing,
      voiceName: bestVoice?.name,
    };
  } catch {
    options?.onEnd?.();
    return { spoken: false, voiceMissing: true };
  }
}
