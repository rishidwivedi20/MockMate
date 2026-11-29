'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { Loader2 } from 'lucide-react';

/**
 * Shown when a call was left "in progress" (tab closed or refreshed mid-call)
 * and no end-of-call report arrived. Lets the user close it so it stops
 * counting against their monthly minutes.
 */
export default function InterruptedNotice({ interviewId }: { interviewId: string }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);

  const close = async () => {
    setBusy(true);
    await fetch(`/api/interviews/${interviewId}/finalize`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ transcript: [] }),
    }).catch(() => {});
    router.refresh();
  };

  return (
    <div className="card flex flex-col items-start gap-3 p-8">
      <h2 className="text-2xl font-bold">This interview was interrupted</h2>
      <p className="text-muted">
        The call ended unexpectedly (for example the page was refreshed). If you just finished, wait a few seconds and
        reload — otherwise close it and start a new one.
      </p>
      <div className="mt-2 flex gap-3">
        <button type="button" onClick={() => router.refresh()} className="btn-ghost">Reload</button>
        <button type="button" onClick={close} disabled={busy} className="btn-primary">
          {busy && <Loader2 className="size-4 animate-spin" />} Close interview
        </button>
      </div>
    </div>
  );
}
