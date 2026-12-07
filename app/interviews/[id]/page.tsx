import { notFound } from 'next/navigation';
import Link from 'next/link';
import { auth } from '@clerk/nextjs/server';
import { Clock, Trash2, User } from 'lucide-react';
import StartInterviewForm from '@/components/StartInterviewForm';
import SubmitButton from '@/components/SubmitButton';
import { deleteTemplate } from '@/lib/actions';
import { PERSONAS, SENIORITIES, typeMeta } from '@/lib/constants';
import { getTemplate, listResumes } from '@/lib/data';

export default async function TemplatePage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const { userId } = await auth();
  const template = await getTemplate(id, userId);
  if (!template) notFound();

  const resumes = userId ? await listResumes(userId) : [];
  const type = typeMeta(template.interview_type);
  const persona = PERSONAS.find(p => p.value === template.persona);
  const isOwner = userId === template.author;

  return (
    <div className="grid gap-8 lg:grid-cols-[1fr_1.1fr]">
      <section className="flex flex-col gap-5">
        <Link href="/interviews" className="text-sm font-semibold text-muted hover:text-ink">← All interviews</Link>
        <div className="card-pop overflow-hidden">
          <div className="px-6 py-5" style={{ backgroundColor: type.color }}>
            <span className="chip border-ink/30 bg-card/70">{type.label}</span>
            <h1 className="mt-3 text-3xl font-bold">{template.title}</h1>
          </div>
          <dl className="grid grid-cols-2 gap-x-4 gap-y-4 border-t-2 border-ink p-6 text-sm">
            <div>
              <dt className="text-muted">Role</dt>
              <dd className="font-semibold">{template.role}</dd>
            </div>
            <div>
              <dt className="text-muted">Level</dt>
              <dd className="font-semibold">{SENIORITIES.find(s => s.value === template.seniority)?.label}</dd>
            </div>
            <div>
              <dt className="text-muted">Interviewer</dt>
              <dd className="flex items-center gap-1.5 font-semibold"><User className="size-3.5" />{template.interviewer_name} · {persona?.label}</dd>
            </div>
            <div>
              <dt className="text-muted">Length</dt>
              <dd className="flex items-center gap-1.5 font-semibold"><Clock className="size-3.5" />{template.duration} minutes</dd>
            </div>
            {template.company && (
              <div>
                <dt className="text-muted">Company</dt>
                <dd className="font-semibold">{template.company}</dd>
              </div>
            )}
            {template.focus_skills.length > 0 && (
              <div className="col-span-2">
                <dt className="mb-1.5 text-muted">Focus areas</dt>
                <dd className="flex flex-wrap gap-1.5">
                  {template.focus_skills.map(s => (
                    <span key={s} className="chip bg-paper">{s}</span>
                  ))}
                </dd>
              </div>
            )}
          </dl>
        </div>

        <div className="card-soft p-5 text-sm text-muted">
          <p className="mb-2 font-semibold text-ink">Before you start</p>
          <ul className="list-disc space-y-1 pl-5">
            <li>Find a quiet spot and use headphones if you can.</li>
            <li>Your browser will ask for microphone access.</li>
            <li>On a phone, open this page in Chrome or Safari, not inside another app, and keep the screen on.</li>
            <li>Answer as you would in the real thing. You can end at any time.</li>
          </ul>
        </div>

        {isOwner && (
          <form action={deleteTemplate.bind(null, template.id)}>
            <SubmitButton pendingText="Deleting…" className="btn-ghost text-rose-700">
              <Trash2 className="size-4" /> Delete this interview
            </SubmitButton>
          </form>
        )}
      </section>

      <section>
        {userId ? (
          <StartInterviewForm templateId={template.id} resumes={resumes.map(r => ({ id: r.id, name: r.file_name }))} />
        ) : (
          <div className="card flex flex-col items-start gap-4 p-6">
            <h2 className="text-2xl font-bold">Sign in to start</h2>
            <p className="text-muted">You need a free account so we can save your report.</p>
            <Link href={`/sign-in?redirect_url=/interviews/${template.id}`} className="btn-primary">Sign in</Link>
          </div>
        )}
      </section>
    </div>
  );
}
