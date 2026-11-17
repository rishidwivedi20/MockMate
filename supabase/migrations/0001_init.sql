-- =============================================================================
-- MockMate — 0001 initial schema
-- -----------------------------------------------------------------------------
-- Access model: every read/write goes through Next.js server code, which uses
-- the service-role key and ALWAYS filters by the Clerk user id it got from
-- `auth()`. RLS is enabled with no policies, so the public anon key can read
-- nothing directly. Idempotent: safe to re-run.
-- =============================================================================

create extension if not exists pgcrypto;

-- -----------------------------------------------------------------------------
-- Interview templates (the "companions" of MockMate)
-- -----------------------------------------------------------------------------
create table if not exists public.interview_templates (
  id               uuid primary key default gen_random_uuid(),
  created_at       timestamptz not null default now(),
  author           text not null,                       -- Clerk user id, or 'system' for built-ins
  is_public        boolean not null default false,
  title            text not null,
  role             text not null,
  seniority        text not null default 'mid'
                   check (seniority in ('intern', 'junior', 'mid', 'senior', 'staff')),
  interview_type   text not null
                   check (interview_type in ('behavioral', 'technical', 'system_design', 'hr', 'mixed')),
  company          text,
  focus_skills     text[] not null default '{}',
  interviewer_name text not null default 'Alex',
  persona          text not null default 'neutral'
                   check (persona in ('friendly', 'neutral', 'tough')),
  voice            text not null default 'Elliot',
  duration         integer not null default 20 check (duration between 5 and 60),
  session_count    integer not null default 0
);

create index if not exists interview_templates_author_idx on public.interview_templates (author);
create index if not exists interview_templates_public_idx on public.interview_templates (is_public, session_count desc);

-- -----------------------------------------------------------------------------
-- Resumes
-- -----------------------------------------------------------------------------
create table if not exists public.resumes (
  id          uuid primary key default gen_random_uuid(),
  created_at  timestamptz not null default now(),
  user_id     text not null,
  file_name   text not null,
  raw_text    text not null,
  summary     jsonb                                   -- { headline, skills[], experience[], projects[] }
);

create index if not exists resumes_user_idx on public.resumes (user_id, created_at desc);

-- -----------------------------------------------------------------------------
-- Interviews (one voice session each)
-- -----------------------------------------------------------------------------
create table if not exists public.interviews (
  id                   uuid primary key default gen_random_uuid(),
  created_at           timestamptz not null default now(),
  user_id              text not null,
  template_id          uuid references public.interview_templates (id) on delete set null,
  resume_id            uuid references public.resumes (id) on delete set null,
  job_description      text,
  question_plan        jsonb not null default '[]'::jsonb,
  -- Random per-interview token sent by Vapi in a header to /api/vapi/webhook.
  webhook_token        text not null default encode(gen_random_bytes(24), 'hex'),
  status               text not null default 'scheduled'
                       check (status in ('scheduled', 'in_progress', 'finalizing', 'completed', 'abandoned')),
  vapi_call_id         text,
  started_at           timestamptz,
  ended_at             timestamptz,
  duration_seconds     integer,
  max_duration_seconds integer,
  ended_reason         text,
  cost                 numeric(10, 4),
  transcript           jsonb,                         -- [{ role: 'interviewer' | 'candidate', text }]
  code_snapshot        text,
  evaluation           jsonb,
  evaluation_status    text not null default 'none'
                       check (evaluation_status in ('none', 'pending', 'ready', 'failed', 'skipped')),
  overall_score        integer
);

create unique index if not exists interviews_vapi_call_id_key
  on public.interviews (vapi_call_id) where vapi_call_id is not null;
create index if not exists interviews_user_created_idx on public.interviews (user_id, created_at desc);

-- -----------------------------------------------------------------------------
-- Per-category scores (normalised for dashboard charts)
-- -----------------------------------------------------------------------------
create table if not exists public.interview_scores (
  interview_id uuid not null references public.interviews (id) on delete cascade,
  user_id      text not null,
  category     text not null,
  score        integer not null check (score between 1 and 10),
  created_at   timestamptz not null default now(),
  primary key (interview_id, category)
);

create index if not exists interview_scores_user_idx on public.interview_scores (user_id, created_at desc);

-- -----------------------------------------------------------------------------
-- Popularity counter
-- -----------------------------------------------------------------------------
create or replace function public.bump_template_session_count()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if new.status = 'completed'
     and old.status is distinct from 'completed'
     and new.template_id is not null then
    update public.interview_templates set session_count = session_count + 1 where id = new.template_id;
  end if;
  return new;
end;
$$;

drop trigger if exists interviews_bump_count on public.interviews;
create trigger interviews_bump_count
  after update of status on public.interviews
  for each row execute function public.bump_template_session_count();

-- -----------------------------------------------------------------------------
-- Row Level Security: on, no policies (server-only access)
-- -----------------------------------------------------------------------------
alter table public.interview_templates enable row level security;
alter table public.resumes             enable row level security;
alter table public.interviews          enable row level security;
alter table public.interview_scores    enable row level security;

-- -----------------------------------------------------------------------------
-- Built-in templates
-- -----------------------------------------------------------------------------
insert into public.interview_templates
  (id, author, is_public, title, role, seniority, interview_type, company, focus_skills, interviewer_name, persona, voice, duration)
values
  ('00000000-0000-4000-8000-000000000001', 'system', true, 'Frontend Engineer — Technical', 'Frontend Engineer', 'mid', 'technical', null,
   array['React', 'JavaScript', 'CSS', 'Web performance'], 'Maya', 'neutral', 'Kylie', 20),
  ('00000000-0000-4000-8000-000000000002', 'system', true, 'Behavioral Round (STAR)', 'Software Engineer', 'mid', 'behavioral', null,
   array['Teamwork', 'Conflict resolution', 'Ownership', 'Communication'], 'Alex', 'friendly', 'Elliot', 15),
  ('00000000-0000-4000-8000-000000000003', 'system', true, 'Backend System Design', 'Backend Engineer', 'senior', 'system_design', null,
   array['Scalability', 'Databases', 'Caching', 'Trade-offs'], 'Rohan', 'tough', 'Rohan', 30),
  ('00000000-0000-4000-8000-000000000004', 'system', true, 'Data Structures & Algorithms', 'Software Engineer', 'junior', 'technical', null,
   array['Arrays', 'Hash maps', 'Trees', 'Complexity analysis'], 'Sam', 'neutral', 'Elliot', 25),
  ('00000000-0000-4000-8000-000000000005', 'system', true, 'HR Screening Call', 'Any role', 'junior', 'hr', null,
   array['Motivation', 'Career goals', 'Salary expectations', 'Culture fit'], 'Priya', 'friendly', 'Savannah', 10),
  ('00000000-0000-4000-8000-000000000006', 'system', true, 'Product Manager — Mixed', 'Product Manager', 'mid', 'mixed', null,
   array['Prioritisation', 'Metrics', 'Stakeholders', 'Product sense'], 'Jordan', 'neutral', 'Savannah', 25)
on conflict (id) do nothing;
