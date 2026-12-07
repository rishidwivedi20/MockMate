import { redirect } from 'next/navigation';
import { auth } from '@clerk/nextjs/server';
import { FileText, Trash2 } from 'lucide-react';
import ResumeUploader from '@/components/ResumeUploader';
import SubmitButton from '@/components/SubmitButton';
import { deleteResume } from '@/lib/actions';
import { listResumes } from '@/lib/data';
import { formatDate } from '@/lib/utils';

export default async function ResumesPage() {
  const { userId } = await auth();
  if (!userId) redirect('/sign-in');
  const resumes = await listResumes(userId);

  return (
    <div className="mx-auto flex max-w-3xl flex-col gap-6">
      <div>
        <h1 className="text-3xl font-bold sm:text-4xl">Resumes</h1>
        <p className="mt-1 text-muted">Your interviewer reads these to ask about your real experience.</p>
      </div>

      <ResumeUploader />

      <div className="flex flex-col gap-3">
        {resumes.length === 0 && <p className="text-sm text-muted">No resumes uploaded yet.</p>}
        {resumes.map(r => (
          <div key={r.id} className="card-soft flex flex-col gap-3 p-5">
            <div className="flex items-center gap-3">
              <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-accent-soft"><FileText className="size-5" /></span>
              <div className="min-w-0 flex-1">
                <p className="truncate font-semibold">{r.file_name}</p>
                <p className="text-xs text-muted">Uploaded {formatDate(r.created_at)}</p>
              </div>
              <form action={deleteResume.bind(null, r.id)}>
                <SubmitButton pendingText="" className="btn-ghost size-9 p-0 text-rose-700">
                  <Trash2 className="size-4" />
                </SubmitButton>
              </form>
            </div>
            {r.summary ? (
              <div className="text-sm">
                <p className="font-medium">{r.summary.headline}</p>
                <div className="mt-2 flex flex-wrap gap-1.5">
                  {r.summary.skills.slice(0, 12).map(s => <span key={s} className="chip bg-paper">{s}</span>)}
                </div>
              </div>
            ) : (
              <p className="text-xs text-muted">Text extracted ({r.raw_text.length.toLocaleString()} characters). Add an AI key to get a skill summary.</p>
            )}
          </div>
        ))}
      </div>
    </div>
  );
}
