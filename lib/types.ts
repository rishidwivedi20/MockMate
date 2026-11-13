export type InterviewType = 'behavioral' | 'technical' | 'system_design' | 'hr' | 'mixed';
export type Seniority = 'intern' | 'junior' | 'mid' | 'senior' | 'staff';
export type Persona = 'friendly' | 'neutral' | 'tough';

export type InterviewStatus = 'scheduled' | 'in_progress' | 'finalizing' | 'completed' | 'abandoned';
export type EvaluationStatus = 'none' | 'pending' | 'ready' | 'failed' | 'skipped';

export interface InterviewTemplate {
  id: string;
  created_at: string;
  author: string;
  is_public: boolean;
  title: string;
  role: string;
  seniority: Seniority;
  interview_type: InterviewType;
  company: string | null;
  focus_skills: string[];
  interviewer_name: string;
  persona: Persona;
  voice: string;
  duration: number;
  session_count: number;
}

export interface PlannedQuestion {
  question: string;
  category: string;
  kind: 'verbal' | 'coding';
}

export interface TranscriptTurn {
  role: 'interviewer' | 'candidate';
  text: string;
}

export interface ResumeSummary {
  headline: string;
  skills: string[];
  experience: string[];
  projects: string[];
}

export interface Resume {
  id: string;
  created_at: string;
  user_id: string;
  file_name: string;
  raw_text: string;
  summary: ResumeSummary | null;
}

export interface Evaluation {
  overall_score: number;
  recommendation: 'strong_hire' | 'hire' | 'lean_hire' | 'lean_no_hire' | 'no_hire';
  summary: string;
  categories: { name: string; score: number; evidence: string }[];
  questions: {
    question: string;
    answer_summary: string;
    score: number;
    what_went_well: string;
    improve: string;
    model_answer: string;
  }[];
  strengths: string[];
  improvements: string[];
  practice_drills: { prompt: string; focus: string }[];
}

export interface Interview {
  id: string;
  created_at: string;
  user_id: string;
  template_id: string | null;
  resume_id: string | null;
  job_description: string | null;
  question_plan: PlannedQuestion[];
  webhook_token: string;
  status: InterviewStatus;
  vapi_call_id: string | null;
  started_at: string | null;
  ended_at: string | null;
  duration_seconds: number | null;
  max_duration_seconds: number | null;
  ended_reason: string | null;
  cost: number | null;
  transcript: TranscriptTurn[] | null;
  code_snapshot: string | null;
  evaluation: Evaluation | null;
  evaluation_status: EvaluationStatus;
  overall_score: number | null;
}
