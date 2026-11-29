'use client';

import { useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { Loader2 } from 'lucide-react';

/** Polls the interview status until the evaluation is done, then re-renders the server page. */
export default function EvaluationPoller({ interviewId }: { interviewId: string }) {
  const router = useRouter();

  useEffect(() => {
    let stopped = false;
    const tick = async () => {
      try {
        const res = await fetch(`/api/interviews/${interviewId}`, { cache: 'no-store' });
        const data = await res.json();
        if (!stopped && res.ok && data.evaluation_status !== 'pending' && data.status !== 'finalizing') {
          router.refresh();
          return;
        }
      } catch {
        /* keep polling */
      }
      if (!stopped) setTimeout(tick, 3000);
    };
    const t = setTimeout(tick, 2000);
    return () => {
      stopped = true;
      clearTimeout(t);
    };
  }, [interviewId, router]);

  return (
    <div className="card flex flex-col items-center gap-4 p-12 text-center">
      <Loader2 className="size-8 animate-spin" />
      <h2 className="text-2xl font-bold">Writing your feedback…</h2>
      <p className="max-w-md text-muted">
        We’re reviewing every answer against the role. This usually takes 15–40 seconds.
      </p>
    </div>
  );
}
