'use client';

import { useActionState, useEffect, useRef } from 'react';
import { Upload } from 'lucide-react';
import { toast } from 'sonner';
import { uploadResume } from '@/lib/actions';
import SubmitButton from './SubmitButton';

export default function ResumeUploader() {
  const [state, action] = useActionState(uploadResume, undefined);
  const formRef = useRef<HTMLFormElement>(null);

  useEffect(() => {
    if (state?.ok) {
      toast.success('Resume added');
      formRef.current?.reset();
    }
  }, [state]);

  return (
    <form ref={formRef} action={action} className="card flex flex-col gap-4 p-6">
      <label className="flex cursor-pointer flex-col items-center gap-2 rounded-xl border-2 border-dashed border-line p-8 text-center hover:border-ink">
        <Upload className="size-6" />
        <span className="font-semibold">Choose a PDF or .txt resume</span>
        <span className="text-xs text-muted">Max 4 MB. Text-based PDFs only.</span>
        <input type="file" name="file" accept=".pdf,.txt,.md,application/pdf,text/plain" required className="mt-2 max-w-full text-sm" />
      </label>
      {state?.error && <p className="rounded-xl bg-rose-50 px-4 py-2.5 text-sm text-rose-700">{state.error}</p>}
      <SubmitButton pendingText="Reading resume…" className="self-start">Upload</SubmitButton>
    </form>
  );
}
