import { NextRequest, NextResponse } from 'next/server';
import { pivotToEnglishOffline } from '@/lib/nlp/hinglish';

export async function POST(req: NextRequest) {
  try {
    const body = (await req.json()) as { text?: string; language?: string };
    const text = (body.text ?? '').trim();
    if (!text) {
      return NextResponse.json({ normalizedText: '', englishPivot: '', usedLlm: false });
    }

    const apiKey = process.env.GEMINI_API_KEY;
    if (!apiKey) {
      return NextResponse.json({
        normalizedText: text,
        englishPivot: pivotToEnglishOffline(text),
        usedLlm: false,
      });
    }

    const model = process.env.GEMINI_MODEL ?? 'gemini-2.0-flash';
    const prompt = `Normalize and translate this spoken Indian-context sentence (may be Hindi, Hinglish, or regional language ${body.language ?? ''}) into a clear, simple English sentence preserving questions and negation. Output ONLY the clean English sentence.\nInput: "${text}"`;

    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 2000);
    const res = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${apiKey}`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          contents: [{ parts: [{ text: prompt }] }],
          generationConfig: { temperature: 0.1, maxOutputTokens: 80 },
        }),
        signal: controller.signal,
      }
    );
    clearTimeout(timer);

    if (!res.ok) {
      return NextResponse.json({
        normalizedText: text,
        englishPivot: pivotToEnglishOffline(text),
        usedLlm: false,
      });
    }

    const data = (await res.json()) as {
      candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }>;
    };
    const englishPivot = data.candidates?.[0]?.content?.parts?.[0]?.text?.trim();
    if (!englishPivot) {
      return NextResponse.json({
        normalizedText: text,
        englishPivot: pivotToEnglishOffline(text),
        usedLlm: false,
      });
    }

    return NextResponse.json({ normalizedText: text, englishPivot, usedLlm: true });
  } catch {
    return NextResponse.json({ normalizedText: '', englishPivot: '', usedLlm: false }, { status: 200 });
  }
}
