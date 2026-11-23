import 'server-only';
import { z } from 'zod';
import { zodResponseFormat } from 'openai/helpers/zod';
import { ai, withModelFallback, isAiConfigured } from './client';
import type { InterviewTemplate, PlannedQuestion, ResumeSummary } from '../types';

const PlanSchema = z.object({
  questions: z.array(
    z.object({
      question: z.string(),
      category: z.string(),
      kind: z.enum(['verbal', 'coding']),
    }),
  ),
});

/** Roughly one planned question per 4 minutes, plus follow-ups fill the rest. */
export function questionCount(durationMinutes: number) {
  return Math.min(8, Math.max(3, Math.round(durationMinutes / 4)));
}

export async function generateQuestionPlan(params: {
  template: InterviewTemplate;
  resumeSummary: ResumeSummary | null;
  jobDescription: string | null;
}): Promise<PlannedQuestion[]> {
  const { template } = params;
  const count = questionCount(template.duration);

  if (!isAiConfigured()) return fallbackPlan(template, count);

  try {
    const completion = await withModelFallback(model =>
      ai().chat.completions.parse({
        model,
        messages: [
          {
            role: 'system',
            content: `You design realistic job interview question plans. Return exactly ${count} questions in the order an interviewer would ask them, from warm-up to hardest.
Rules:
- Match the interview type, role and seniority. Tailor at least two questions to the candidate's resume and the job description when they are provided.
- kind is "coding" only for hands-on coding problems that can be solved in about 10 minutes in a text editor (only for technical or mixed interviews, at most 2). Everything else is "verbal".
- category is a short label such as "Introduction", "Ownership", "React", "Scalability".
- Write each question as it would be spoken aloud: one sentence or two, no lists or markdown.`,
          },
          {
            role: 'user',
            content: JSON.stringify({
              role: template.role,
              seniority: template.seniority,
              interview_type: template.interview_type,
              company: template.company,
              focus_skills: template.focus_skills,
              duration_minutes: template.duration,
              resume: params.resumeSummary,
              job_description: params.jobDescription?.slice(0, 3000) ?? null,
            }),
          },
        ],
        response_format: zodResponseFormat(PlanSchema, 'question_plan'),
      }),
    );

    const parsed = completion.choices[0]?.message?.parsed;
    if (parsed?.questions?.length) return parsed.questions.slice(0, 8);
  } catch (err) {
    console.warn('Question plan generation failed, using fallback:', err);
  }
  return fallbackPlan(template, count);
}

const FALLBACK: Record<string, PlannedQuestion[]> = {
  behavioral: [
    {
      category: 'Introduction',
      kind: 'verbal',
      question: 'Could you walk me through your background and what brings you to this role?',
    },
    {
      category: 'Ownership',
      kind: 'verbal',
      question: 'Tell me about a project you owned end to end. What was the outcome?',
    },
    {
      category: 'Conflict',
      kind: 'verbal',
      question: 'Describe a time you disagreed with a teammate. How did you handle it?',
    },
    {
      category: 'Failure',
      kind: 'verbal',
      question: 'Tell me about a time something you worked on failed. What did you learn?',
    },
    {
      category: 'Prioritisation',
      kind: 'verbal',
      question: 'Tell me about a time you had too much on your plate. How did you decide what to drop?',
    },
    {
      category: 'Influence',
      kind: 'verbal',
      question: 'Describe a time you convinced others to change direction without having authority over them.',
    },
  ],
  technical: [
    {
      category: 'Introduction',
      kind: 'verbal',
      question: 'Tell me briefly about the most technically interesting thing you have built.',
    },
    {
      category: 'Fundamentals',
      kind: 'verbal',
      question: 'How would you explain the difference between a process and a thread?',
    },
    {
      category: 'Coding',
      kind: 'coding',
      question:
        'Write a function that returns the first non-repeating character in a string, or null if there is none.',
    },
    {
      category: 'Debugging',
      kind: 'verbal',
      question: 'Walk me through how you would debug a page that suddenly became slow in production.',
    },
    {
      category: 'Design',
      kind: 'verbal',
      question: 'How do you decide when a piece of code needs to be refactored?',
    },
    {
      category: 'Testing',
      kind: 'verbal',
      question: 'What does a good test suite look like for a feature you own?',
    },
  ],
  system_design: [
    {
      category: 'Requirements',
      kind: 'verbal',
      question: 'Let us design a URL shortener. What questions would you ask to clarify the requirements?',
    },
    {
      category: 'High level',
      kind: 'verbal',
      question: 'Walk me through the high level architecture you would start with.',
    },
    {
      category: 'Data model',
      kind: 'verbal',
      question: 'How would you store the mappings, and how would you generate the short codes?',
    },
    {
      category: 'Scalability',
      kind: 'verbal',
      question: 'Traffic grows a hundred times. Where does your design break first, and what do you change?',
    },
    {
      category: 'Reliability',
      kind: 'verbal',
      question: 'How would you keep the service available if a whole data centre goes down?',
    },
    {
      category: 'Trade-offs',
      kind: 'verbal',
      question: 'What trade-offs did you make, and what would you revisit with more time?',
    },
  ],
  hr: [
    {
      category: 'Introduction',
      kind: 'verbal',
      question: 'Tell me a bit about yourself.',
    },
    {
      category: 'Motivation',
      kind: 'verbal',
      question: 'Why are you interested in this role?',
    },
    {
      category: 'Goals',
      kind: 'verbal',
      question: 'Where do you see your career going in the next few years?',
    },
    {
      category: 'Culture',
      kind: 'verbal',
      question: 'What kind of team environment helps you do your best work?',
    },
    {
      category: 'Logistics',
      kind: 'verbal',
      question: 'What are your expectations around compensation and start date?',
    },
  ],
  mixed: [
    {
      category: 'Introduction',
      kind: 'verbal',
      question: 'Walk me through your background and what you are looking for next.',
    },
    {
      category: 'Ownership',
      kind: 'verbal',
      question: 'Tell me about something you shipped that you are proud of, and your specific role in it.',
    },
    {
      category: 'Problem solving',
      kind: 'verbal',
      question: 'Describe a hard problem you solved recently and how you approached it.',
    },
    {
      category: 'Collaboration',
      kind: 'verbal',
      question: 'Tell me about a time you had to work with a difficult stakeholder.',
    },
    {
      category: 'Metrics',
      kind: 'verbal',
      question: 'How do you know whether something you built was successful?',
    },
    {
      category: 'Growth',
      kind: 'verbal',
      question: 'What is a piece of feedback that changed how you work?',
    },
  ],
};

export function fallbackPlan(template: InterviewTemplate, count: number): PlannedQuestion[] {
  const base = FALLBACK[template.interview_type] ?? FALLBACK.mixed;
  return base.slice(0, Math.min(count, base.length));
}
