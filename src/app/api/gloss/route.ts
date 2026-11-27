import { NextRequest, NextResponse } from 'next/server';
import { textToGloss } from '@/lib/gloss/rules';

export async function POST(req: NextRequest) {
  try {
    const body = (await req.json()) as { text?: string; fallbackGloss?: string[] };
    const text = (body.text ?? '').trim();
    if (!text) {
      return NextResponse.json({ glossTokens: [], usedLlm: false });
    }

    const apiKey = process.env.GEMINI_API_KEY;
    if (!apiKey) {
      const fallback = textToGloss(text);
      return NextResponse.json({ glossTokens: fallback.glossTokens, usedLlm: false });
    }

    const model = process.env.GEMINI_MODEL ?? 'gemini-2.0-flash';
    const prompt = `Convert the following phrase to concise Indian Sign Language (ISL) gloss tokens in uppercase (SOV order, time words first, WH-words last, negation after verb, drop articles/copulas). Return ONLY space-separated uppercase tokens.\nInput: "${text}"`;

    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 2000);
    const res = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${apiKey}`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          contents: [{ parts: [{ text: prompt }] }],
          generationConfig: { temperature: 0.1, maxOutputTokens: 60 },
        }),
        signal: controller.signal,
      }
    );
    clearTimeout(timer);

    if (!res.ok) {
      const fallback = textToGloss(text);
      return NextResponse.json({ glossTokens: fallback.glossTokens, usedLlm: false });
    }

    const data = (await res.json()) as {
      candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }>;
    };
    const raw = data.candidates?.[0]?.content?.parts?.[0]?.text?.trim() ?? '';
    const tokens = raw
      .replace(/[^A-Z0-9?\-\s]/gi, '')
      .toUpperCase()
      .split(/\s+/)
      .filter(Boolean);

    if (tokens.length === 0) {
      const fallback = textToGloss(text);
      return NextResponse.json({ glossTokens: fallback.glossTokens, usedLlm: false });
    }

    return NextResponse.json({ glossTokens: tokens, usedLlm: true });
  } catch {
    return NextResponse.json({ glossTokens: [], usedLlm: false }, { status: 200 });
  }
}
