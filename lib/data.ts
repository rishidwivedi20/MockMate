import 'server-only';
import { db } from './supabase/admin';
import { startOfMonthUtc } from './plans';
import type { Interview, InterviewTemplate, Resume } from './types';

/** Template visible to this user (public, or authored by them). */
export async function getTemplate(id: string, userId: string | null): Promise<InterviewTemplate | null> {
  const { data } = await db().from('interview_templates').select('*').eq('id', id).maybeSingle();
  if (!data) return null;
  const t = data as InterviewTemplate;
  return t.is_public || (userId && t.author === userId) ? t : null;
}

export async function listTemplates(params: {
  userId: string | null;
  type?: string;
  q?: string;
  limit?: number;
}): Promise<InterviewTemplate[]> {
  let query = db()
    .from('interview_templates')
    .select('*')
    .order('session_count', { ascending: false })
    .order('created_at', { ascending: false })
    .limit(params.limit ?? 60);

  query = params.userId
    ? query.or(`is_public.eq.true,author.eq.${params.userId.replace(/[^a-zA-Z0-9_]/g, '')}`)
    : query.eq('is_public', true);

  if (params.type) query = query.eq('interview_type', params.type);
  const q = params.q?.replace(/[%,.()*\\]/g, ' ').trim();
  if (q) query = query.or(`title.ilike.%${q}%,role.ilike.%${q}%,company.ilike.%${q}%`);

  const { data, error } = await query;
  if (error) throw new Error(error.message);
  return (data ?? []) as InterviewTemplate[];
}

export async function getInterview(id: string, userId: string): Promise<Interview | null> {
  const { data } = await db().from('interviews').select('*').eq('id', id).eq('user_id', userId).maybeSingle();
  return (data as Interview) ?? null;
}

export type InterviewListItem = Pick<
  Interview,
  'id' | 'created_at' | 'status' | 'evaluation_status' | 'overall_score' | 'duration_seconds'
> & { template: Pick<InterviewTemplate, 'title' | 'role' | 'interview_type'> | null };

export async function listInterviews(userId: string, limit = 50): Promise<InterviewListItem[]> {
  const { data, error } = await db()
    .from('interviews')
    .select(
      'id, created_at, status, evaluation_status, overall_score, duration_seconds, template:interview_templates(title, role, interview_type)'
    )
    .eq('user_id', userId)
    .neq('status', 'scheduled')
    .order('created_at', { ascending: false })
    .limit(limit);
  if (error) throw new Error(error.message);
  return (data ?? []) as unknown as InterviewListItem[];
}

export async function listResumes(userId: string): Promise<Resume[]> {
  const { data, error } = await db()
    .from('resumes')
    .select('*')
    .eq('user_id', userId)
    .order('created_at', { ascending: false });
  if (error) throw new Error(error.message);
  return (data ?? []) as Resume[];
}

export async function getUsageSecondsThisMonth(userId: string): Promise<number> {
  const { data } = await db()
    .from('interviews')
    .select('duration_seconds, max_duration_seconds, status')
    .eq('user_id', userId)
    .gte('created_at', startOfMonthUtc());
  return (data ?? []).reduce((sum, row) => {
    // A call still running counts at its cap so users can't open parallel calls to dodge the quota.
    if (row.status === 'in_progress') return sum + (row.max_duration_seconds ?? 0);
    return sum + (row.duration_seconds ?? 0);
  }, 0);
}

export async function getCategoryAverages(userId: string): Promise<{ category: string; avg: number; count: number }[]> {
  const { data } = await db()
    .from('interview_scores')
    .select('category, score')
    .eq('user_id', userId)
    .order('created_at', { ascending: false })
    .limit(300);
  const acc = new Map<string, { sum: number; count: number }>();
  for (const row of data ?? []) {
    const cur = acc.get(row.category) ?? { sum: 0, count: 0 };
    cur.sum += row.score;
    cur.count += 1;
    acc.set(row.category, cur);
  }
  return [...acc.entries()].map(([category, { sum, count }]) => ({
    category,
    avg: Math.round((sum / count) * 10) / 10,
    count,
  }));
}
