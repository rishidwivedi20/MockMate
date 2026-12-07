import Link from 'next/link';
import { auth } from '@clerk/nextjs/server';
import { ArrowRight, FileText, Mic, Sparkles } from 'lucide-react';
import TemplateCard from '@/components/TemplateCard';
import { listTemplates } from '@/lib/data';
import type { InterviewTemplate } from '@/lib/types';

const STEPS = [
  {
    icon: FileText,
    title: 'Pick a role',
    body: 'Choose an interview or build your own. Add your resume and the job post for tailored questions.',
  },
  {
    icon: Mic,
    title: 'Talk it through',
    body: 'Answer out loud. The interviewer listens, asks follow-ups and opens a code editor when needed.',
  },
  {
    icon: Sparkles,
    title: 'Get your report',
    body: 'A score, per-question feedback, model answers and drills for your weakest areas.',
  },
];

export default async function Home() {
  const { userId } = await auth();
  let featured: InterviewTemplate[] = [];
  try {
    featured = await listTemplates({ userId: null, limit: 6 });
  } catch (err) {
    console.warn('Could not load templates (is Supabase configured?):', err);
  }

  return (
    <div className="flex flex-col gap-20">
      {/* Hero */}
      <section className="grid items-center gap-10 pt-10 md:grid-cols-[1.2fr_1fr] md:pt-16">
        <div className="flex flex-col gap-6">
          <span className="eyebrow">AI mock interviews · voice first</span>
          <h1 className="text-5xl leading-[1.05] font-extrabold sm:text-6xl">
            Practice interviews <span className="highlight">out loud</span>.
          </h1>
          <p className="max-w-lg text-lg text-muted">
            A realistic interviewer you can talk to any time, and honest feedback the moment you hang up.
          </p>
          <div className="flex flex-wrap gap-3">
            <Link href="/interviews" className="btn-primary px-6 py-3">
              Start an interview <ArrowRight className="size-4" />
            </Link>
            {!userId && (
              <Link href="/sign-up" className="btn-ghost px-6 py-3">
                Create free account
              </Link>
            )}
          </div>
          <p className="text-sm text-muted">30 free minutes every month. No card needed.</p>
        </div>

        {/* Simple preview card */}
        <div className="card-pop flex flex-col gap-4 p-6">
          <div className="flex items-center gap-3">
            <div className="flex size-11 items-center justify-center rounded-full border-2 border-ink bg-accent font-display font-bold">
              M
            </div>
            <div>
              <p className="font-semibold">Maya · Frontend interview</p>
              <p className="text-xs text-muted">Question 2 of 5</p>
            </div>
            <span className="chip ml-auto border-emerald-600/30 bg-emerald-50 text-emerald-700">● Live</span>
          </div>
          <p className="rounded-xl bg-paper p-4 text-sm leading-relaxed">
            “Tell me about a time a page you built got slow. How did you find the cause?”
          </p>
          <div className="flex flex-col gap-2 border-t border-line pt-4">
            <div className="flex items-center justify-between text-sm">
              <span className="font-semibold">Last report</span>
              <span className="rounded-full bg-emerald-100 px-2.5 py-0.5 text-sm font-bold text-emerald-700">78 / 100</span>
            </div>
            {[
              ['Communication', 8],
              ['Problem solving', 7],
              ['Structure', 6],
            ].map(([label, score]) => (
              <div key={label} className="flex items-center gap-3 text-xs">
                <span className="w-28 text-muted">{label}</span>
                <div className="h-2 flex-1 rounded-full bg-line">
                  <div className="h-2 rounded-full bg-ink" style={{ width: `${Number(score) * 10}%` }} />
                </div>
                <span className="w-6 text-right font-semibold">{score}</span>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* How it works */}
      <section className="grid gap-5 md:grid-cols-3">
        {STEPS.map((step, i) => (
          <div key={step.title} className="card-soft flex flex-col gap-3 p-6">
            <div className="flex items-center gap-3">
              <span className="flex size-9 items-center justify-center rounded-full bg-accent-soft">
                <step.icon className="size-4" />
              </span>
              <span className="text-xs font-bold text-muted">STEP {i + 1}</span>
            </div>
            <h3 className="text-xl font-bold">{step.title}</h3>
            <p className="text-sm text-muted">{step.body}</p>
          </div>
        ))}
      </section>

      {/* Featured */}
      {featured.length > 0 && (
        <section className="flex flex-col gap-6">
          <div className="flex items-end justify-between gap-4">
            <div>
              <span className="eyebrow">Ready to go</span>
              <h2 className="mt-1 text-2xl font-bold sm:text-3xl">Popular interviews</h2>
            </div>
            <Link href="/interviews" className="btn-ghost shrink-0 py-2">
              See all <ArrowRight className="size-4" />
            </Link>
          </div>
          <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {featured.map(t => (
              <TemplateCard key={t.id} template={t} />
            ))}
          </div>
        </section>
      )}

      <footer className="border-t border-line pt-8 text-sm text-muted">
        MockMate · Built for practice, not for judging you.
      </footer>
    </div>
  );
}
