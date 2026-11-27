import { NextResponse } from 'next/server';
import { auth } from '@clerk/nextjs/server';
import { z } from 'zod';
import { db } from '@/lib/supabase/admin';

type Ctx = { params: Promise<{ id: string }> };

/** Lightweight status for the report page to poll. */
export async function GET(_req: Request, { params }: Ctx) {
  const { userId } = await auth();
  if (!userId) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  const { id } = await params;

  const { data } = await db()
    .from('interviews')
    .select('status, evaluation_status')
    .eq('id', id)
    .eq('user_id', userId)
    .maybeSingle();
  if (!data) return NextResponse.json({ error: 'Not found' }, { status: 404 });
  return NextResponse.json(data);
}

const PatchBody = z.object({
  callId: z.string().min(1).max(200).optional(),
  code: z.string().max(20000).optional(),
});

/** Live updates from the room: attach the Vapi call id once connected; save editor code. */
export async function PATCH(req: Request, { params }: Ctx) {
  const { userId } = await auth();
  if (!userId) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  const { id } = await params;

  const parsed = PatchBody.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: 'Invalid body' }, { status: 400 });
  const { callId, code } = parsed.data;

  if (callId) {
    const { error } = await db()
      .from('interviews')
      .update({ vapi_call_id: callId, status: 'in_progress', started_at: new Date().toISOString() })
      .eq('id', id)
      .eq('user_id', userId)
      .eq('status', 'scheduled');
    if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  }

  if (code !== undefined) {
    await db()
      .from('interviews')
      .update({ code_snapshot: code })
      .eq('id', id)
      .eq('user_id', userId)
      .in('status', ['in_progress', 'finalizing']);
  }

  return NextResponse.json({ ok: true });
}
