import { CheckCircle2, ChevronDown, Dumbbell, TrendingUp } from 'lucide-react';
import { CATEGORY_LABELS, RECOMMENDATION_LABELS } from '@/lib/constants';
import type { Evaluation, TranscriptTurn } from '@/lib/types';
import { cn, formatDuration, scoreTone } from '@/lib/utils';

export default function ReportView({
  evaluation,
  transcript,
  durationSeconds,
  interviewerName,
}: {
  evaluation: Evaluation;
  transcript: TranscriptTurn[];
  durationSeconds: number | null;
  interviewerName: string;
}) {
  return (
    <div className="flex flex-col gap-6">
      {/* Score + summary */}
      <section className="card-pop grid gap-6 p-5 sm:p-6 md:grid-cols-[200px_1fr] md:p-8">
        <div className="flex flex-col items-center justify-center gap-2 text-center">
          <div className="flex size-36 flex-col items-center justify-center rounded-full border-2 border-ink bg-accent">
            <span className="font-display text-5xl font-extrabold">{evaluation.overall_score}</span>
            <span className="text-xs font-semibold">out of 100</span>
          </div>
          <span className={cn('chip px-3 py-1 text-sm', scoreTone(evaluation.overall_score))}>
            {RECOMMENDATION_LABELS[evaluation.recommendation]}
          </span>
          <span className="text-xs text-muted">Duration {formatDuration(durationSeconds)}</span>
        </div>
        <div className="flex flex-col gap-5">
          <div>
            <span className="eyebrow">Summary</span>
            <p className="mt-1.5 leading-relaxed">{evaluation.summary}</p>
          </div>
          <div className="grid gap-2.5">
            {evaluation.categories.map(c => (
              <div key={c.name} className="group">
                <div className="flex items-center gap-3 text-sm">
                  <span className="w-28 shrink-0 font-medium sm:w-32">{CATEGORY_LABELS[c.name] ?? c.name}</span>
                  <div className="h-2.5 flex-1 rounded-full bg-line">
                    <div className="h-2.5 rounded-full bg-ink" style={{ width: `${c.score * 10}%` }} />
                  </div>
                  <span className="w-8 text-right font-bold">{c.score}</span>
                </div>
                <p className="mt-1 text-xs text-muted sm:pl-35">{c.evidence}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Strengths / improvements */}
      <section className="grid gap-5 md:grid-cols-2">
        <div className="card-soft p-6">
          <h2 className="flex items-center gap-2 text-xl font-bold"><CheckCircle2 className="size-5 text-emerald-600" /> What went well</h2>
          <ul className="mt-3 flex flex-col gap-2 text-sm">
            {evaluation.strengths.map((s, i) => <li key={i} className="flex gap-2"><span className="text-emerald-600">●</span>{s}</li>)}
          </ul>
        </div>
        <div className="card-soft p-6">
          <h2 className="flex items-center gap-2 text-xl font-bold"><TrendingUp className="size-5 text-amber-600" /> What to work on</h2>
          <ul className="mt-3 flex flex-col gap-2 text-sm">
            {evaluation.improvements.map((s, i) => <li key={i} className="flex gap-2"><span className="text-amber-600">●</span>{s}</li>)}
          </ul>
        </div>
      </section>

      {/* Per question */}
      <section className="flex flex-col gap-3">
        <h2 className="text-2xl font-bold">Question by question</h2>
        {evaluation.questions.map((q, i) => (
          <details key={i} className="card-soft group overflow-hidden">
            <summary className="flex cursor-pointer list-none items-start gap-4 p-5">
              <span className={cn('chip shrink-0 px-2.5 py-1 text-sm', scoreTone(q.score, 10))}>{q.score}/10</span>
              <span className="flex-1 font-semibold">{q.question}</span>
              <ChevronDown className="size-5 shrink-0 transition-transform group-open:rotate-180" />
            </summary>
            <div className="grid gap-4 border-t border-line p-5 text-sm md:grid-cols-2">
              <div>
                <p className="eyebrow mb-1">Your answer</p>
                <p>{q.answer_summary}</p>
              </div>
              <div>
                <p className="eyebrow mb-1">What went well</p>
                <p>{q.what_went_well}</p>
              </div>
              <div>
                <p className="eyebrow mb-1">Improve</p>
                <p>{q.improve}</p>
              </div>
              <div className="rounded-xl bg-accent-soft p-4">
                <p className="eyebrow mb-1 text-ink">A strong answer</p>
                <p>{q.model_answer}</p>
              </div>
            </div>
          </details>
        ))}
      </section>

      {/* Drills */}
      {evaluation.practice_drills.length > 0 && (
        <section className="card p-6">
          <h2 className="flex items-center gap-2 text-xl font-bold"><Dumbbell className="size-5" /> Practice drills</h2>
          <div className="mt-4 grid gap-3 md:grid-cols-3">
            {evaluation.practice_drills.map((d, i) => (
              <div key={i} className="rounded-xl bg-paper p-4 text-sm">
                <span className="chip mb-2 bg-card">{d.focus}</span>
                <p>{d.prompt}</p>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* Transcript */}
      <details className="card-soft group">
        <summary className="flex cursor-pointer list-none items-center justify-between p-5 font-semibold">
          Full transcript
          <ChevronDown className="size-5 transition-transform group-open:rotate-180" />
        </summary>
        <div className="flex flex-col gap-3 border-t border-line p-5 text-sm">
          {transcript.map((t, i) => (
            <p key={i}>
              <span className="font-semibold">{t.role === 'interviewer' ? interviewerName : 'You'}:</span> {t.text}
            </p>
          ))}
        </div>
      </details>
    </div>
  );
}
