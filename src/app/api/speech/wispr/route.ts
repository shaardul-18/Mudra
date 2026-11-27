import { NextRequest, NextResponse } from 'next/server';

/**
 * Optional server-side proxy for Wispr Flow Speech-to-Text.
 * Keeps WISPR_FLOW_API_KEY strictly on the server.
 * When unconfigured, GET returns { configured: false } so the client cleanly falls through.
 */
export async function GET() {
  const configured = Boolean(process.env.WISPR_FLOW_API_KEY && process.env.WISPR_FLOW_API_URL);
  return NextResponse.json({ configured });
}

export async function POST(req: NextRequest) {
  const apiKey = process.env.WISPR_FLOW_API_KEY;
  const apiUrl = process.env.WISPR_FLOW_API_URL;

  if (!apiKey || !apiUrl) {
    return NextResponse.json(
      { error: 'Wispr Flow not configured', configured: false },
      { status: 503 }
    );
  }

  try {
    const formData = await req.formData();
    const audio = formData.get('audio');
    const language = (formData.get('language') as string) || 'en-IN';

    if (!(audio instanceof Blob)) {
      return NextResponse.json({ error: 'Missing audio blob' }, { status: 400 });
    }

    const upstreamForm = new FormData();
    upstreamForm.append('file', audio, 'utterance.webm');
    upstreamForm.append('language', language);

    const upstreamRes = await fetch(apiUrl, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${apiKey}`,
      },
      body: upstreamForm,
    });

    if (!upstreamRes.ok) {
      return NextResponse.json(
        { error: 'Wispr Flow upstream error', status: upstreamRes.status },
        { status: 502 }
      );
    }

    const payload = (await upstreamRes.json()) as {
      text?: string;
      transcript?: string;
      confidence?: number;
    };

    return NextResponse.json({
      text: payload.text ?? payload.transcript ?? '',
      confidence: payload.confidence ?? 0.92,
    });
  } catch {
    return NextResponse.json({ error: 'Wispr Flow proxy failure' }, { status: 500 });
  }
}
