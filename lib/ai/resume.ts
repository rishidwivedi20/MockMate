import 'server-only';
import { z } from 'zod';
import { zodResponseFormat } from 'openai/helpers/zod';
import { extractText, getDocumentProxy } from 'unpdf';
import { ai, withModelFallback, isAiConfigured } from './client';
import type { ResumeSummary } from '../types';

const ResumeSchema = z.object({
  headline: z.string(),
  skills: z.array(z.string()),
  experience: z.array(z.string()),
  projects: z.array(z.string()),
});

export async function extractResumeText(file: File): Promise<string> {
  if (file.type === 'application/pdf' || file.name.toLowerCase().endsWith('.pdf')) {
    const pdf = await getDocumentProxy(new Uint8Array(await file.arrayBuffer()));
    const { text } = await extractText(pdf, { mergePages: true });
    const raw = Array.isArray(text) ? text.join('\n') : text;
    return (raw || '').replace(/\u0000/g, '').trim();
  }
  return (await file.text()).replace(/\u0000/g, '').trim();
}

export async function summariseResume(rawText: string): Promise<ResumeSummary | null> {
  if (!isAiConfigured()) return null;
  try {
    const completion = await withModelFallback(model =>
      ai().chat.completions.parse({
        model,
        messages: [
          {
            role: 'system',
            content:
              'Extract a compact interview-prep summary from this resume. headline: one line (current role + years of experience). skills: up to 15. experience: up to 5 entries like "Role at Company (years): main achievement". projects: up to 4 one-line entries. Only use facts present in the resume.',
          },
          { role: 'user', content: rawText.slice(0, 12000) },
        ],
        response_format: zodResponseFormat(ResumeSchema, 'resume'),
      }),
    );
    return completion.choices[0]?.message?.parsed ?? null;
  } catch (err) {
    console.warn('Resume summary failed:', err);
    return null;
  }
}
