import { NextRequest, NextResponse } from 'next/server';
import type { LanguageCode } from '@/types';

const LANG_TO_ISO: Record<LanguageCode, string> = {
  'en-IN': 'en',
  'hi-IN': 'hi',
  'mr-IN': 'mr',
  'ta-IN': 'ta',
  'te-IN': 'te',
  'bn-IN': 'bn',
  'gu-IN': 'gu',
  'kn-IN': 'kn',
  'ml-IN': 'ml',
  'pa-IN': 'pa',
  'or-IN': 'or',
};

/**
 * Optional fast high-accuracy STT proxy powered by Groq Whisper Large-v3-Turbo.
 * Keeps GROQ_API_KEY strictly on the server. When unset, returns configured: false
 * so clients cleanly fall back to Browser Web Speech / On-device Whisper / Typed input.
 */
export async function GET() {
  return NextResponse.json({
    configured: Boolean(process.env.GROQ_API_KEY),
    model: process.env.GROQ_STT_MODEL ?? 'whisper-large-v3-turbo',
  });
}

export async function POST(req: NextRequest) {
  const apiKey = process.env.GROQ_API_KEY;
  if (!apiKey) {
    return NextResponse.json(
      { error: 'Groq STT key not configured', configured: false },
      { status: 503 }
    );
  }

  try {
    const formData = await req.formData();
    const audio = formData.get('audio');
    const langCode = ((formData.get('language') as string) || 'en-IN') as LanguageCode;

    if (!(audio instanceof Blob)) {
      return NextResponse.json({ error: 'Missing audio blob' }, { status: 400 });
    }

    const model = process.env.GROQ_STT_MODEL ?? 'whisper-large-v3-turbo';
    const upstreamForm = new FormData();
    upstreamForm.append('file', audio, 'utterance.webm');
    upstreamForm.append('model', model);
    upstreamForm.append('language', LANG_TO_ISO[langCode] ?? 'en');
    upstreamForm.append('response_format', 'json');
    upstreamForm.append('temperature', '0');

    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 12000);
    const upstreamRes = await fetch('https://api.groq.com/openai/v1/audio/transcriptions', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${apiKey}`,
      },
      body: upstreamForm,
      signal: controller.signal,
    });
    clearTimeout(timer);

    if (!upstreamRes.ok) {
      return NextResponse.json(
        { error: 'Groq STT upstream error', status: upstreamRes.status },
        { status: 502 }
      );
    }

    const payload = (await upstreamRes.json()) as { text?: string };
    return NextResponse.json({
      text: (payload.text ?? '').trim(),
      confidence: 0.94,
    });
  } catch {
    return NextResponse.json({ error: 'Groq STT proxy failure' }, { status: 500 });
  }
}
