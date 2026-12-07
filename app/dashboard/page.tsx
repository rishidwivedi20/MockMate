import Link from 'next/link';
import { redirect } from 'next/navigation';
import { auth } from '@clerk/nextjs/server';
import { ArrowRight } from 'lucide-react';
import { CATEGORY_LABELS, typeMeta } from '@/lib/constants';
import { getCategoryAverages, getUsageSecondsThisMonth, listInterviews } from '@/lib/data';
import { PLANS, resolvePlan } from '@/lib/plans';
import { cn, formatDate, formatDuration, scoreTone } from '@/lib/utils';

const STATUS_LABEL: Record<string, string> = {
  in_progress: 'Interrupted',
  finalizing: 'Scoring…',
  abandoned: 'Too short',
};

export default async function DashboardPage() {
  const { userId, has } = await auth();
  if (!userId) redirect('/sign-in');

  const [interviews, categories, usedSeconds] = await Promise.all([
    listInterviews(userId),
    getCategoryAverages(userId),
    getUsageSecondsThisMonth(userId),
  ]);

  const plan = PLANS[resolvePlan(has)];
  const scored = interviews.filter(i => i.overall_score != null);
  const avg = scored.length ? Math.round(scored.reduce((s, i) => s + (i.overall_score ?? 0), 0) / scored.length) : null;
  const best = scored.length ? Math.max(...scored.map(i => i.overall_score ?? 0)) : null;
  const usedMinutes = Math.round(usedSeconds / 60);
  const sortedCats = [...categories].sort((a, b) => a.avg - b.avg);

  return (
    <div className="flex flex-col gap-8">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold sm:text-4xl">Dashboard</h1>
          <p className="mt-1 text-muted">Your practice history and where to focus next.</p>
        </div>
        <Link href="/interviews" className="btn-primary">New practice <ArrowRight className="size-4" /></Link>
      </div>

      <section className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {[
          { label: 'Interviews', value: interviews.length },
          { label: 'Average score', value: avg ?? '—' },
          { label: 'Best score', value: best ?? '—' },
          { label: `Minutes this month (${plan.label})`, value: `${usedMinutes} / ${plan.monthlyMinutes}` },
        ].map(stat => (
          <div key={stat.label} className="card-soft p-5">
            <p className="text-sm text-muted">{stat.label}</p>
            <p className="mt-1 font-display text-3xl font-bold">{stat.value}</p>
          </div>
        ))}
      </section>

      <div className="grid gap-6 lg:grid-cols-[1fr_1.4fr]">
        <section className="card p-5 sm:p-6">
          <h2 className="text-xl font-bold">Skill averages</h2>
          {sortedCats.length === 0 ? (
            <p className="mt-3 text-sm text-muted">Complete an interview to see your skill breakdown.</p>
          ) : (
            <>
              <p className="mt-1 text-sm text-muted">Weakest first — focus on the top of this list.</p>
              <div className="mt-4 flex flex-col gap-3">
                {sortedCats.map(c => (
                  <div key={c.category} className="flex items-center gap-3 text-sm">
                    <span className="w-28 shrink-0 sm:w-32">{CATEGORY_LABELS[c.category] ?? c.category}</span>
                    <div className="h-2.5 flex-1 rounded-full bg-line">
                      <div className="h-2.5 rounded-full bg-ink" style={{ width: `${c.avg * 10}%` }} />
                    </div>
                    <span className="w-8 text-right font-bold">{c.avg}</span>
                  </div>
                ))}
              </div>
            </>
          )}
        </section>

        <section className="card-soft overflow-hidden">
          <h2 className="border-b border-line px-5 py-4 text-xl font-bold sm:px-6">History</h2>
          {interviews.length === 0 ? (
            <div className="flex flex-col items-center gap-3 p-10 text-center">
              <p className="text-muted">No interviews yet.</p>
              <Link href="/interviews" className="btn-ghost">Take your first one</Link>
            </div>
          ) : (
            <ul className="divide-y divide-line">
              {interviews.map(i => {
                const type = typeMeta(i.template?.interview_type ?? 'mixed');
                return (
                  <li key={i.id}>
                    <Link href={`/interview/${i.id}/report`} className="flex items-center gap-3 px-5 py-4 transition-colors hover:bg-paper sm:gap-4 sm:px-6">
                      <span className="size-3 shrink-0 rounded-full border border-ink" style={{ backgroundColor: type.color }} />
                      <div className="min-w-0 flex-1">
                        <p className="truncate font-semibold">{i.template?.title ?? 'Interview'}</p>
                        <p className="text-xs text-muted">{formatDate(i.created_at)} · {formatDuration(i.duration_seconds)}</p>
                      </div>
                      {i.overall_score != null ? (
                        <span className={cn('chip px-2.5 py-1 text-sm', scoreTone(i.overall_score))}>{i.overall_score}</span>
                      ) : (
                        <span className="chip bg-paper text-muted">{STATUS_LABEL[i.status] ?? (i.evaluation_status === 'failed' ? 'Retry' : '—')}</span>
                      )}
                    </Link>
                  </li>
                );
              })}
            </ul>
          )}
        </section>
      </div>
    </div>
  );
}
