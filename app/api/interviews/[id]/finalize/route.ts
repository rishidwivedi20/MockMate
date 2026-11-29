import { NextResponse, after } from 'next/server';
import { auth } from '@clerk/nextjs/server';
import { z } from 'zod';
import { claimForFinalize, runEvaluation } from '@/lib/finalize';

const Body = z.object({
  transcript: z
    .array(z.object({ role: z.enum(['interviewer', 'candidate']), text: z.string().max(8000) }))
    .max(400),
  code: z.string().max(20000).optional(),
});

/**
 * Browser-side fallback for ending an interview. On a public HTTPS deploy the
 * Vapi webhook usually gets here first; whichever arrives first wins the claim.
 */
export async function POST(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { userId } = await auth();
  if (!userId) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  const { id } = await params;

  const parsed = Body.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: 'Invalid body' }, { status: 400 });

  const claimed = await claimForFinalize({
    interviewId: id,
    userId,
    transcript: parsed.data.transcript,
    codeSnapshot: parsed.data.code ?? null,
  });

  if (claimed) after(() => runEvaluation(claimed));
  return NextResponse.json({ ok: true, claimed: Boolean(claimed) });
}
