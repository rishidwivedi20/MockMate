import { NextResponse, after } from 'next/server';
import { timingSafeEqual } from 'node:crypto';
import { db } from '@/lib/supabase/admin';
import { claimForFinalize, runEvaluation } from '@/lib/finalize';
import { parseVapiReportTranscript } from '@/lib/vapi/transcript';

function tokensMatch(a: string, b: string) {
  const ab = Buffer.from(a);
  const bb = Buffer.from(b);
  return ab.length === bb.length && timingSafeEqual(ab, bb);
}

/**
 * Vapi server messages. Authenticated with the per-interview token that the
 * assistant config puts in the `x-mockmate-token` header.
 */
export async function POST(req: Request) {
  const body = await req.json().catch(() => null);
  const message = body?.message;
  if (!message?.type) return NextResponse.json({ error: 'Bad request' }, { status: 400 });

  if (message.type !== 'end-of-call-report') {
    return NextResponse.json({ ok: true, ignored: message.type });
  }

  const interviewId: string | undefined =
    message.call?.metadata?.interviewId ??
    message.assistant?.metadata?.interviewId ??
    message.call?.assistant?.metadata?.interviewId;
  const token = req.headers.get('x-mockmate-token') ?? '';
  if (!interviewId || !token) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  const { data: row } = await db()
    .from('interviews')
    .select('id, webhook_token')
    .eq('id', interviewId)
    .maybeSingle();
  if (!row || !tokensMatch(token, row.webhook_token)) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const claimed = await claimForFinalize({
    interviewId,
    transcript: parseVapiReportTranscript(message),
    durationSeconds: typeof message.durationSeconds === 'number' ? message.durationSeconds : null,
    endedReason: message.endedReason ?? null,
    cost: typeof message.cost === 'number' ? message.cost : null,
  });

  if (claimed) after(() => runEvaluation(claimed));
  return NextResponse.json({ ok: true, claimed: Boolean(claimed) });
}
