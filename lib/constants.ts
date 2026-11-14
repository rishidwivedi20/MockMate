import type { InterviewType, Persona, Seniority } from './types';

export const INTERVIEW_TYPES: { value: InterviewType; label: string; color: string }[] = [
  { value: 'behavioral', label: 'Behavioral', color: '#FFD9A8' },
  { value: 'technical', label: 'Technical', color: '#B9E4FF' },
  { value: 'system_design', label: 'System design', color: '#D8CCFF' },
  { value: 'hr', label: 'HR screen', color: '#C4F0D2' },
  { value: 'mixed', label: 'Mixed', color: '#FFC9DE' },
];

export const SENIORITIES: { value: Seniority; label: string }[] = [
  { value: 'intern', label: 'Intern' },
  { value: 'junior', label: 'Junior' },
  { value: 'mid', label: 'Mid-level' },
  { value: 'senior', label: 'Senior' },
  { value: 'staff', label: 'Staff+' },
];

export const PERSONAS: { value: Persona; label: string; hint: string }[] = [
  { value: 'friendly', label: 'Friendly', hint: 'Warm and encouraging' },
  { value: 'neutral', label: 'Neutral', hint: 'Professional and balanced' },
  { value: 'tough', label: 'Tough', hint: 'Probing, pushes on every answer' },
];

/** Built-in Vapi voices (provider: "vapi"), so no extra voice-provider keys are needed. */
export const VOICES = [
  { value: 'Elliot', label: 'Elliot (male)' },
  { value: 'Rohan', label: 'Rohan (male)' },
  { value: 'Kylie', label: 'Kylie (female)' },
  { value: 'Savannah', label: 'Savannah (female)' },
] as const;

export const EVALUATION_CATEGORIES = [
  'communication',
  'technical_depth',
  'problem_solving',
  'structure',
  'role_fit',
  'confidence',
] as const;

export const CATEGORY_LABELS: Record<string, string> = {
  communication: 'Communication',
  technical_depth: 'Depth',
  problem_solving: 'Problem solving',
  structure: 'Structure',
  role_fit: 'Role fit',
  confidence: 'Confidence',
};

export const RECOMMENDATION_LABELS: Record<string, string> = {
  strong_hire: 'Strong hire',
  hire: 'Hire',
  lean_hire: 'Lean hire',
  lean_no_hire: 'Lean no hire',
  no_hire: 'No hire',
};

/** Interviews shorter than this, or with fewer candidate turns, are not evaluated. */
export const MIN_EVALUATED_SECONDS = 45;
export const MIN_CANDIDATE_TURNS = 2;

export const MAX_RESUME_BYTES = 4 * 1024 * 1024;
export const MAX_JD_CHARS = 6000;

export function typeMeta(type: string) {
  return INTERVIEW_TYPES.find(t => t.value === type) ?? INTERVIEW_TYPES[0];
}
