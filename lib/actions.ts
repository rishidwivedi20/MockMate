'use server';

import { auth } from '@clerk/nextjs/server';
import { after } from 'next/server';
import { redirect } from 'next/navigation';
import { revalidatePath } from 'next/cache';
import { z } from 'zod';
import { db } from './supabase/admin';
import { getInterview, getTemplate } from './data';
import { generateQuestionPlan } from './ai/question-plan';
import { extractResumeText, summariseResume } from './ai/resume';
import { runEvaluation } from './finalize';
import { MAX_JD_CHARS, MAX_RESUME_BYTES } from './constants';
import type { Resume } from './types';

export type ActionState = { error?: string; ok?: boolean } | undefined;

async function requireUser() {
  const { userId } = await auth();
  if (!userId) redirect('/sign-in');
  return userId;
}

// ---------------------------------------------------------------------------
// Templates
// ---------------------------------------------------------------------------
const TemplateInput = z.object({
  title: z.string().trim().min(3).max(80),
  role: z.string().trim().min(2).max(80),
  seniority: z.enum(['intern', 'junior', 'mid', 'senior', 'staff']),
  interview_type: z.enum(['behavioral', 'technical', 'system_design', 'hr', 'mixed']),
  company: z.string().trim().max(80).optional(),
  focus_skills: z.string().max(300).optional(),
  interviewer_name: z.string().trim().min(2).max(30),
  persona: z.enum(['friendly', 'neutral', 'tough']),
  voice: z.enum(['Elliot', 'Rohan', 'Kylie', 'Savannah']),
  duration: z.coerce.number().int().min(5).max(60),
  is_public: z.literal('on').optional(),
});

export async function createTemplate(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const userId = await requireUser();
  const parsed = TemplateInput.safeParse(Object.fromEntries(formData));
  if (!parsed.success) {
    const issue = parsed.error.issues[0];
    return { error: `${issue.path.join('.')}: ${issue.message}` };
  }
  const v = parsed.data;

  const { data, error } = await db()
    .from('interview_templates')
    .insert({
      author: userId,
      is_public: v.is_public === 'on',
      title: v.title,
      role: v.role,
      seniority: v.seniority,
      interview_type: v.interview_type,
      company: v.company || null,
      focus_skills: (v.focus_skills ?? '')
        .split(',')
        .map(s => s.trim())
        .filter(Boolean)
        .slice(0, 8),
      interviewer_name: v.interviewer_name,
      persona: v.persona,
      voice: v.voice,
      duration: v.duration,
    })
    .select('id')
    .single();

  if (error || !data) return { error: error?.message ?? 'Could not create the interview.' };
  revalidatePath('/interviews');
  redirect(`/interviews/${data.id}`);
}

export async function deleteTemplate(templateId: string) {
  const userId = await requireUser();
  await db().from('interview_templates').delete().eq('id', templateId).eq('author', userId);
  revalidatePath('/interviews');
  redirect('/interviews');
}

// ---------------------------------------------------------------------------
// Interviews
// ---------------------------------------------------------------------------
export async function createInterview(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const userId = await requireUser();
  const templateId = String(formData.get('templateId') ?? '');
  const resumeId = String(formData.get('resumeId') ?? '') || null;
  const jobDescription = String(formData.get('jobDescription') ?? '').trim().slice(0, MAX_JD_CHARS) || null;

  const template = await getTemplate(templateId, userId);
  if (!template) return { error: 'Interview template not found.' };

  let resume: Resume | null = null;
  if (resumeId) {
    const { data } = await db().from('resumes').select('*').eq('id', resumeId).eq('user_id', userId).maybeSingle();
    if (!data) return { error: 'Resume not found.' };
    resume = data as Resume;
  }

  const questionPlan = await generateQuestionPlan({
    template,
    resumeSummary: resume?.summary ?? null,
    jobDescription,
  });

  const { data, error } = await db()
    .from('interviews')
    .insert({
      user_id: userId,
      template_id: template.id,
      resume_id: resume?.id ?? null,
      job_description: jobDescription,
      question_plan: questionPlan,
    })
    .select('id')
    .single();

  if (error || !data) return { error: error?.message ?? 'Could not create the interview.' };
  redirect(`/interview/${data.id}`);
}

export async function retryEvaluation(interviewId: string) {
  const userId = await requireUser();
  const interview = await getInterview(interviewId, userId);
  if (!interview || interview.evaluation_status !== 'failed') return;

  const { data } = await db()
    .from('interviews')
    .update({ evaluation_status: 'pending', status: 'finalizing' })
    .eq('id', interviewId)
    .eq('user_id', userId)
    .eq('evaluation_status', 'failed')
    .select('*')
    .maybeSingle();

  if (data) after(() => runEvaluation(data));
  revalidatePath(`/interview/${interviewId}/report`);
}

// ---------------------------------------------------------------------------
// Resumes
// ---------------------------------------------------------------------------
export async function uploadResume(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const userId = await requireUser();
  const file = formData.get('file');
  if (!(file instanceof File) || file.size === 0) return { error: 'Choose a PDF or text file.' };
  if (file.size > MAX_RESUME_BYTES) return { error: 'File is larger than 4 MB.' };

  let rawText = '';
  try {
    rawText = await extractResumeText(file);
  } catch {
    return { error: 'Could not read that file. Try a text-based PDF.' };
  }
  if (rawText.length < 100) return { error: 'No readable text found. Scanned PDFs are not supported.' };

  const summary = await summariseResume(rawText);
  const { error } = await db().from('resumes').insert({
    user_id: userId,
    file_name: file.name.slice(0, 120),
    raw_text: rawText.slice(0, 50000),
    summary,
  });
  if (error) return { error: error.message };

  revalidatePath('/resumes');
  return { ok: true };
}

export async function deleteResume(resumeId: string) {
  const userId = await requireUser();
  await db().from('resumes').delete().eq('id', resumeId).eq('user_id', userId);
  revalidatePath('/resumes');
}
