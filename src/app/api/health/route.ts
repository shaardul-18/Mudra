import { NextResponse } from 'next/server';

export const dynamic = 'force-dynamic';

/**
 * Healthcheck & non-secret optional service status endpoint.
 * Returns boolean configuration flags so the UI can show "key not set"
 * states cleanly without exposing any secret values.
 */
export async function GET() {
  return NextResponse.json({
    ok: true,
    status: 'healthy',
    services: {
      groq: Boolean(process.env.GROQ_API_KEY),
      wispr: Boolean(process.env.WISPR_FLOW_API_KEY && process.env.WISPR_FLOW_API_URL),
      llm: Boolean(process.env.GEMINI_API_KEY),
      supabase: Boolean(
        process.env.NEXT_PUBLIC_SUPABASE_URL && process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY
      ),
      peerjs: Boolean(process.env.NEXT_PUBLIC_PEERJS_HOST),
    },
  });
}
