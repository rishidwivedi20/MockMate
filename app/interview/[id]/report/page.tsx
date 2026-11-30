import Link from 'next/link';
import { notFound, redirect } from 'next/navigation';
import { auth } from '@clerk/nextjs/server';
import { RotateCcw } from 'lucide-react';
import EvaluationPoller from '@/components/EvaluationPoller';
import InterruptedNotice from '@/components/InterruptedNotice';
import ReportView from '@/components/ReportView';
import SubmitButton from '@/components/SubmitButton';
import { retryEvaluation } from '@/lib/actions';
import { getInterview, getTemplate } from '@/lib/data';
import { formatDate } from '@/lib/utils';

export default async function ReportPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const { userId } = await auth();
  if (!userId) redirect('/sign-in');

  const interview = await getInterview(id, userId);
  if (!interview) notFound();
  if (interview.status === 'scheduled') redirect(`/interview/${id}`);

  const template = interview.template_id ? await getTemplate(interview.template_id, userId) : null;

  const header = (
    <div>
      <Link href="/dashboard" className="text-sm font-semibold text-muted hover:text-ink">← Dashboard</Link>
      <h1 className="mt-2 text-3xl font-bold sm:text-4xl">{template?.title ?? 'Interview report'}</h1>
      <p className="mt-1 text-muted">{formatDate(interview.created_at)} · {template?.role}</p>
    </div>
  );

  const retryHref = template ? `/interviews/${template.id}` : '/interviews';

  if (interview.status === 'in_progress') {
    return (
      <div className="flex flex-col gap-6">
        {header}
        <InterruptedNotice interviewId={interview.id} />
      </div>
    );
  }

  if (interview.evaluation_status === 'pending' || interview.status === 'finalizing') {
    return (
      <div className="flex flex-col gap-6">
        {header}
        <EvaluationPoller interviewId={interview.id} />
      </div>
    );
  }

  if (interview.evaluation_status === 'skipped') {
    return (
      <div className="flex flex-col gap-6">
        {header}
        <div className="card flex flex-col items-start gap-3 p-8">
          <h2 className="text-2xl font-bold">Too short to evaluate</h2>
          <p className="text-muted">
            The interview ended before there was enough to give useful feedback. It didn’t cost you many minutes, so
            have another go.
          </p>
          <Link href={retryHref} className="btn-primary mt-2">Try again</Link>
        </div>
      </div>
    );
  }

  if (interview.evaluation_status === 'failed' || !interview.evaluation) {
    return (
      <div className="flex flex-col gap-6">
        {header}
        <div className="card flex flex-col items-start gap-3 p-8">
          <h2 className="text-2xl font-bold">We couldn’t generate the report</h2>
          <p className="text-muted">Your transcript is saved. Generating the report again usually fixes it.</p>
          <form action={retryEvaluation.bind(null, interview.id)}>
            <SubmitButton pendingText="Retrying…"><RotateCcw className="size-4" /> Try again</SubmitButton>
          </form>
        </div>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-8">
      <div className="flex flex-wrap items-end justify-between gap-4">
        {header}
        <Link href={retryHref} className="btn-ghost">Practise again</Link>
      </div>
      <ReportView
        evaluation={interview.evaluation}
        transcript={interview.transcript ?? []}
        durationSeconds={interview.duration_seconds}
        interviewerName={template?.interviewer_name ?? 'Interviewer'}
      />
    </div>
  );
}
