import Link from 'next/link';
import { auth } from '@clerk/nextjs/server';
import { Plus, Search } from 'lucide-react';
import TemplateCard from '@/components/TemplateCard';
import { INTERVIEW_TYPES } from '@/lib/constants';
import { listTemplates } from '@/lib/data';
import { cn } from '@/lib/utils';

export default async function InterviewsPage({
  searchParams,
}: {
  searchParams: Promise<{ type?: string; q?: string }>;
}) {
  const { type, q } = await searchParams;
  const { userId } = await auth();
  const activeType = INTERVIEW_TYPES.some(t => t.value === type) ? type : undefined;
  const templates = await listTemplates({ userId, type: activeType, q });

  const hrefFor = (t?: string) => {
    const params = new URLSearchParams();
    if (t) params.set('type', t);
    if (q) params.set('q', q);
    const s = params.toString();
    return s ? `/interviews?${s}` : '/interviews';
  };

  return (
    <div className="flex flex-col gap-8">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold sm:text-4xl">Interviews</h1>
          <p className="mt-1 text-muted">Pick one to practise, or create your own for a specific role.</p>
        </div>
        <Link href="/interviews/new" className="btn-accent">
          <Plus className="size-4" /> New interview
        </Link>
      </div>

      <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
        <div className="flex flex-wrap gap-2">
          <Link
            href={hrefFor()}
            className={cn('chip px-3.5 py-1.5 text-sm', !activeType ? 'bg-ink text-paper' : 'bg-card')}
          >
            All
          </Link>
          {INTERVIEW_TYPES.map(t => (
            <Link
              key={t.value}
              href={hrefFor(t.value)}
              className={cn('chip px-3.5 py-1.5 text-sm', activeType === t.value ? 'bg-ink text-paper' : 'bg-card')}
            >
              {t.label}
            </Link>
          ))}
        </div>
        <form className="relative w-full md:w-72" action="/interviews">
          {activeType && <input type="hidden" name="type" value={activeType} />}
          <Search className="absolute top-1/2 left-3.5 size-4 -translate-y-1/2 text-muted" />
          <input name="q" defaultValue={q} placeholder="Search role or company" className="input pl-10" />
        </form>
      </div>

      {templates.length === 0 ? (
        <div className="card-soft flex flex-col items-center gap-3 p-12 text-center">
          <p className="font-semibold">No interviews match that.</p>
          <Link href="/interviews/new" className="btn-ghost">
            Create one
          </Link>
        </div>
      ) : (
        <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {templates.map(t => (
            <TemplateCard key={t.id} template={t} />
          ))}
        </div>
      )}
    </div>
  );
}
