import 'server-only';
import { db } from './supabase/admin';
import { evaluateInterview } from './ai/evaluate';
import { isAiConfigured } from './ai/client';
import { MIN_CANDIDATE_TURNS, MIN_EVALUATED_SECONDS } from './constants';
import type { Interview, InterviewTemplate, TranscriptTurn } from './types';

/**
 * Both Vapi's end-of-call webhook and the browser (fallback, e.g. on localhost)
 * can finalize an interview. The conditional UPDATE is the lock: only the first
 * caller flips evaluation_status from 'none' → 'pending' and gets the row back.
 */
export async function claimForFinalize(args: {
  interviewId: string;
  userId?: string;
  transcript: TranscriptTurn[];
  durationSeconds?: number | null;
  endedReason?: string | null;
  cost?: number | null;
  codeSnapshot?: string | null;
}): Promise<Interview | null> {
  const patch: Record<string, unknown> = {
    status: 'finalizing',
    evaluation_status: 'pending',
    ended_at: new Date().toISOString(),
    transcript: args.transcript,
  };
  if (args.durationSeconds != null) patch.duration_seconds = Math.max(0, Math.round(args.durationSeconds));
  if (args.endedReason) patch.ended_reason = args.endedReason.slice(0, 200);
  if (args.cost != null) patch.cost = args.cost;
  if (args.codeSnapshot) patch.code_snapshot = args.codeSnapshot.slice(0, 20000);

  let query = db()
    .from('interviews')
    .update(patch)
    .eq('id', args.interviewId)
    .eq('evaluation_status', 'none')
    .in('status', ['scheduled', 'in_progress']);
  if (args.userId) query = query.eq('user_id', args.userId);

  const { data, error } = await query.select('*').maybeSingle();
  if (error) throw new Error(error.message);
  if (!data) return null;

  const row = data as Interview;
  // Fill duration from timestamps if the caller didn't supply one.
  if (row.duration_seconds == null && row.started_at) {
    const secs = Math.round((Date.now() - new Date(row.started_at).getTime()) / 1000);
    const capped = row.max_duration_seconds ? Math.min(secs, row.max_duration_seconds) : secs;
    await db().from('interviews').update({ duration_seconds: capped }).eq('id', row.id);
    row.duration_seconds = capped;
  }
  return row;
}

/** Runs the evaluator for a claimed interview and stores the result. Never throws. */
export async function runEvaluation(interview: Interview): Promise<void> {
  const transcript = interview.transcript ?? [];
  const candidateTurns = transcript.filter(t => t.role === 'candidate').length;

  if (candidateTurns < MIN_CANDIDATE_TURNS || (interview.duration_seconds ?? 0) < MIN_EVALUATED_SECONDS) {
    await db()
      .from('interviews')
      .update({ status: 'abandoned', evaluation_status: 'skipped' })
      .eq('id', interview.id);
    return;
  }

  if (!isAiConfigured()) {
    await db()
      .from('interviews')
      .update({ status: 'completed', evaluation_status: 'failed' })
      .eq('id', interview.id);
    return;
  }

  try {
    const template = interview.template_id
      ? ((await db().from('interview_templates').select('*').eq('id', interview.template_id).maybeSingle())
          .data as InterviewTemplate | null)
      : null;

    const evaluation = await evaluateInterview({
      template,
      questionPlan: interview.question_plan ?? [],
      transcript,
      codeSnapshot: interview.code_snapshot,
      jobDescription: interview.job_description,
    });

    const scores = evaluation.categories.map(c => ({
      interview_id: interview.id,
      user_id: interview.user_id,
      category: c.name,
      score: c.score,
    }));
    if (scores.length) await db().from('interview_scores').upsert(scores);

    await db()
      .from('interviews')
      .update({
        status: 'completed',
        evaluation_status: 'ready',
        evaluation,
        overall_score: evaluation.overall_score,
      })
      .eq('id', interview.id);
  } catch (err) {
    console.error('Evaluation failed for interview', interview.id, err);
    await db()
      .from('interviews')
      .update({ status: 'completed', evaluation_status: 'failed' })
      .eq('id', interview.id);
  }
}
