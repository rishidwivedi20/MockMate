import { NextResponse } from 'next/server';
import { auth, currentUser } from '@clerk/nextjs/server';
import { db } from '@/lib/supabase/admin';
import { getInterview, getTemplate, getUsageSecondsThisMonth } from '@/lib/data';
import { computeAllowance, resolvePlan } from '@/lib/plans';
import { buildInterviewerAssistant } from '@/lib/vapi/assistant';
import type { Resume } from '@/lib/types';

/** Builds the Vapi assistant config for a scheduled interview (server-side, quota-checked). */
export async function POST(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { userId, has } = await auth();
  if (!userId) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  const { id } = await params;
  const interview = await getInterview(id, userId);
  if (!interview) return NextResponse.json({ error: 'Interview not found' }, { status: 404 });
  if (interview.status !== 'scheduled') {
    return NextResponse.json({ error: 'This interview has already been started.' }, { status: 409 });
  }

  const template = interview.template_id ? await getTemplate(interview.template_id, userId) : null;
  if (!template) return NextResponse.json({ error: 'Interview template not found' }, { status: 404 });

  const allowance = computeAllowance({
    plan: resolvePlan(has),
    usedSeconds: await getUsageSecondsThisMonth(userId),
    templateDurationMinutes: template.duration,
  });
  if (!allowance.allowed) {
    return NextResponse.json(
      { error: 'You have used all your interview minutes for this month.', code: 'quota_exhausted' },
      { status: 402 }
    );
  }

  let resume: Resume | null = null;
  if (interview.resume_id) {
    const { data } = await db()
      .from('resumes')
      .select('*')
      .eq('id', interview.resume_id)
      .eq('user_id', userId)
      .maybeSingle();
    resume = data as Resume | null;
  }

  await db()
    .from('interviews')
    .update({ max_duration_seconds: allowance.maxDurationSeconds })
    .eq('id', interview.id);

  const user = await currentUser();
  const assistant = buildInterviewerAssistant({
    interviewId: interview.id,
    webhookToken: interview.webhook_token,
    template,
    candidateName: user?.firstName || 'there',
    questionPlan: interview.question_plan,
    resumeSummary: resume?.summary ?? null,
    jobDescription: interview.job_description,
    maxDurationSeconds: allowance.maxDurationSeconds,
    appUrl: (process.env.NEXT_PUBLIC_APP_URL || '').replace(/\/$/, ''),
  });

  return NextResponse.json({ assistant, maxDurationSeconds: allowance.maxDurationSeconds });
}
