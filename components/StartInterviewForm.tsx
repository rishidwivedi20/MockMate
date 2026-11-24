'use client';

import Link from 'next/link';
import { useActionState } from 'react';
import { Mic } from 'lucide-react';
import { createInterview } from '@/lib/actions';
import { MAX_JD_CHARS } from '@/lib/constants';
import SubmitButton from './SubmitButton';

export default function StartInterviewForm({
  templateId,
  resumes,
}: {
  templateId: string;
  resumes: { id: string; name: string }[];
}) {
  const [state, action] = useActionState(createInterview, undefined);

  return (
    <form action={action} className="card flex flex-col gap-5 p-6">
      <input type="hidden" name="templateId" value={templateId} />
      <div>
        <h2 className="text-2xl font-bold">Tailor it to you</h2>
        <p className="mt-1 text-sm text-muted">Both are optional, but they make the questions much more realistic.</p>
      </div>

      <div>
        <label className="label" htmlFor="resumeId">Resume</label>
        {resumes.length > 0 ? (
          <select id="resumeId" name="resumeId" className="input" defaultValue={resumes[0].id}>
            {resumes.map(r => (
              <option key={r.id} value={r.id}>{r.name}</option>
            ))}
            <option value="">Don’t use a resume</option>
          </select>
        ) : (
          <p className="rounded-xl border-2 border-dashed border-line p-3 text-sm text-muted">
            No resume yet. <Link href="/resumes" className="font-semibold text-ink underline">Upload one</Link> to get questions about your own experience.
          </p>
        )}
      </div>

      <div>
        <label className="label" htmlFor="jobDescription">Job description</label>
        <textarea
          id="jobDescription"
          name="jobDescription"
          rows={7}
          maxLength={MAX_JD_CHARS}
          className="input resize-y"
          placeholder="Paste the job post here…"
        />
      </div>

      {state?.error && <p className="rounded-xl bg-rose-50 px-4 py-2.5 text-sm text-rose-700">{state.error}</p>}

      <SubmitButton pendingText="Preparing your questions…" className="py-3">
        <Mic className="size-4" /> Continue to interview room
      </SubmitButton>
    </form>
  );
}
