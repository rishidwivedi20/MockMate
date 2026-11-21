'use client';

import { useActionState } from 'react';
import { createTemplate } from '@/lib/actions';
import { INTERVIEW_TYPES, PERSONAS, SENIORITIES, VOICES } from '@/lib/constants';
import SubmitButton from './SubmitButton';

export default function TemplateForm() {
  const [state, action] = useActionState(createTemplate, undefined);

  return (
    <form action={action} className="card flex flex-col gap-5 p-6">
      <div>
        <label className="label" htmlFor="title">Interview name</label>
        <input id="title" name="title" required minLength={3} maxLength={80} className="input" placeholder="e.g. Stripe backend onsite" />
      </div>

      <div className="grid gap-5 sm:grid-cols-2">
        <div>
          <label className="label" htmlFor="role">Role</label>
          <input id="role" name="role" required className="input" placeholder="Backend Engineer" />
        </div>
        <div>
          <label className="label" htmlFor="company">Company (optional)</label>
          <input id="company" name="company" className="input" placeholder="Acme Inc." />
        </div>
      </div>

      <div className="grid gap-5 sm:grid-cols-2">
        <div>
          <label className="label" htmlFor="interview_type">Type</label>
          <select id="interview_type" name="interview_type" className="input" defaultValue="behavioral">
            {INTERVIEW_TYPES.map(t => (
              <option key={t.value} value={t.value}>{t.label}</option>
            ))}
          </select>
        </div>
        <div>
          <label className="label" htmlFor="seniority">Level</label>
          <select id="seniority" name="seniority" className="input" defaultValue="mid">
            {SENIORITIES.map(s => (
              <option key={s.value} value={s.value}>{s.label}</option>
            ))}
          </select>
        </div>
      </div>

      <div>
        <label className="label" htmlFor="focus_skills">Focus areas</label>
        <input id="focus_skills" name="focus_skills" className="input" placeholder="Comma separated: APIs, SQL, ownership" />
      </div>

      <div className="grid gap-5 sm:grid-cols-3">
        <div>
          <label className="label" htmlFor="interviewer_name">Interviewer name</label>
          <input id="interviewer_name" name="interviewer_name" defaultValue="Alex" required className="input" />
        </div>
        <div>
          <label className="label" htmlFor="voice">Voice</label>
          <select id="voice" name="voice" className="input" defaultValue="Elliot">
            {VOICES.map(v => (
              <option key={v.value} value={v.value}>{v.label}</option>
            ))}
          </select>
        </div>
        <div>
          <label className="label" htmlFor="duration">Length (min)</label>
          <input id="duration" name="duration" type="number" min={5} max={60} defaultValue={20} className="input" />
        </div>
      </div>

      <fieldset>
        <legend className="label">Interviewer style</legend>
        <div className="grid gap-3 sm:grid-cols-3">
          {PERSONAS.map(p => (
            <label
              key={p.value}
              className="flex cursor-pointer flex-col gap-0.5 rounded-xl border-2 border-line p-3 has-[:checked]:border-ink has-[:checked]:bg-accent-soft"
            >
              <input type="radio" name="persona" value={p.value} defaultChecked={p.value === 'neutral'} className="sr-only" />
              <span className="text-sm font-semibold">{p.label}</span>
              <span className="text-xs text-muted">{p.hint}</span>
            </label>
          ))}
        </div>
      </fieldset>

      <label className="flex items-center gap-2 text-sm">
        <input type="checkbox" name="is_public" className="size-4 accent-ink" />
        Share in the public library
      </label>

      {state?.error && <p className="rounded-xl bg-rose-50 px-4 py-2.5 text-sm text-rose-700">{state.error}</p>}

      <SubmitButton pendingText="Creating…" className="self-start">Create interview</SubmitButton>
    </form>
  );
}
