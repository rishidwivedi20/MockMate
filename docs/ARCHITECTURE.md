# MockMate — Architecture Blueprint

> Status: implemented. See the README for setup; this doc explains the design.

Derived from a study of [NeuraNest](https://github.com/ishan1603/NeuraNest) (AI voice tutor). MockMate keeps
NeuraNest's voice-agent architecture and replaces the tutoring domain with mock interviews.

---

## 1. How NeuraNest's voice agent works (reference)

**Stack:** Next.js 15 App Router · React 19 · `@vapi-ai/web` v3 · Supabase (Postgres + pgvector + RLS) ·
Clerk (auth + billing plans) · Gemini 2.5 Flash via the OpenAI SDK (`baseURL` = Gemini's OpenAI-compatible
endpoint) · Zod structured outputs · Sentry.

**Key insight:** there is *no voice server of your own*. Vapi hosts the realtime pipeline
(Deepgram STT → LLM → ElevenLabs TTS over WebRTC). Your app only (a) builds the assistant config in the
browser, (b) reacts to events the SDK streams back, and (c) receives server webhooks.

| Piece | File in NeuraNest | Role |
|---|---|---|
| SDK singleton | `lib/vapi.sdk.ts` | `new Vapi(NEXT_PUBLIC_VAPI_WEB_TOKEN)` |
| Assistant factory | `lib/utils.ts → configureAssistant()` | Builds a *transient* `CreateAssistantDTO`: transcriber, voice, model + system prompt, tools, `clientMessages`, `serverMessages`, `server.url` |
| Call UI / state machine | `components/CompanionComponent.tsx` | `INACTIVE → CONNECTING → ACTIVE → FINISHED`; `vapi.start(assistant, { variableValues })`; listens to `call-start`, `call-end`, `message`, `speech-start/end`, `error` |
| Transcript coalescing | same file, `onMessage` | Merges partial/final transcript segments of the same speaker into one bubble, dedupes repeats |
| Client tools | same file | `render_diagram` / `render_equation` are `async: true` tools whose args are rendered in the UI; `search_knowledge_base` results are pushed back with `vapi.send({ type: 'add-message', ... })` |
| Server webhook | `app/api/vapi/webhook/route.ts` | Handles `end-of-call-report` (persist transcript/duration/cost → trigger insights) and server-side `tool-calls` (pgvector search) |
| Post-call analysis | `app/api/ai/insights/route.ts` | Gemini + `zodResponseFormat` → summary / concepts / flashcards / quiz → stored as `session_history.insights` jsonb |
| Session lifecycle | `lib/actions/companion.actions.ts` | `addToSessionHistory` inserts `status='in_progress'` keyed by `vapi_call_id` |
| Quotas | `lib/plans.ts` | Minutes-per-month metering → `maxDurationSeconds` cap |
| RAG | `lib/rag.ts`, `app/api/documents/process` | unpdf → chunk → 1536-dim embeddings → `match_document_chunks` RPC |

**Call sequence:**
1. Server page loads template + Clerk user → renders client call component.
2. Client builds assistant with `configureAssistant(...)` and calls `vapi.start(assistant, { variableValues })`
   (`{{topic}}`, `{{user_id}}` etc. are interpolated by Vapi into the prompt).
3. Client inserts `session_history` row (`in_progress`, `vapi_call_id`).
4. During the call: transcripts stream to the client; tool calls either render UI (client) or hit the webhook (server).
5. On end: Vapi POSTs `end-of-call-report` → row becomes `finalizing` → insights route runs the LLM → `completed`.
   The client *also* calls the insights route as a fallback (needed on localhost, where Vapi cannot reach your webhook — hence the `isPublicHttps` switch).

### Things NOT to copy (issues found in the reference)
1. **Webhook is unauthenticated.** `VAPI_WEBHOOK_SECRET` is documented but never checked. MockMate sends a random
   **per-interview token** in `server.headers` and verifies it (a global secret would leak, because the transient
   assistant config passes through the browser).
2. **`/api/ai/insights` is unauthenticated and trusts `userId` from the request body** — anyone can create
   sessions for anyone. Require Clerk auth from the browser path, and a shared secret on the webhook path.
3. **`search_knowledge_base` takes `user_id` as an LLM argument.** A spoken prompt injection can make the model
   pass another user's id. Resolve the user from `message.call.id → interviews.user_id` on the server instead.
4. **Service-role key everywhere** (`lib/supabase.ts` falls back to it), so RLS is effectively bypassed and
   e.g. `getRecentSessions` is not user-scoped. MockMate keeps RLS on with no policies (anon key sees nothing) and does all access in server code that always filters by the Clerk user id.
5. **Hash-based "fallback embeddings"** get mixed into the same vector index as real embeddings → silently wrong search results. Fail instead.
6. **Fire-and-forget `fetch` to insights from the webhook** can be killed when a serverless function returns. Use `after()` (Next 15) / a queue, and make evaluation idempotent (`insights_status` claim via `update ... where insights_status = 'none'`).
7. `plans.ts` computes `maxDurationSeconds` but the call component hardcodes `900` and never passes it to Vapi. Actually enforce it via `assistant.maxDurationSeconds`.
8. README claims Gemini drives the conversation, but the live model is `openai / gpt-4o-mini` configured in Vapi. Pick one deliberately.

---

## 2. MockMate domain mapping

| NeuraNest | MockMate | Notes |
|---|---|---|
| Companion (subject, topic, voice, style, duration) | **Interview template** (role, seniority, interview type, company, focus skills, interviewer persona/voice, duration) | Public library + user-created |
| Session (`session_history`) | **Interview** (`interviews`) | Same status lifecycle + `vapi_call_id` |
| Insights (summary, quiz, flashcards) | **Evaluation** (overall score, rubric scores, per-question feedback, strengths, improvements, hire recommendation) | Zod schema, stored as jsonb + normalized score columns for charts |
| RAG PDF notes | **Resume + Job Description** | Resumes are small: parse once, LLM-summarize, inject directly into the system prompt. Keep pgvector optional for large company docs. |
| Whiteboard tools (`render_diagram`, `render_equation`) | **Interview tools**: `show_question`, `open_code_editor`, `get_candidate_code`, `end_interview` | See §4 |
| Flashcards + SM-2 | **Practice drills** from weak areas (reuse SM-2 code) | Optional v2 |
| Gamification / My Journey | **Progress dashboard**: score trends per rubric category, readiness | |
| Plans (minutes/month) | Same | Voice minutes are the cost driver |

---

## 3. System architecture

```mermaid
flowchart TB
  subgraph Client["Next.js client"]
    Setup["Interview setup (role, type, resume/JD)"]
    Room["InterviewRoom (Vapi Web SDK)"]
    Editor["Code editor / question panel"]
    Report["Evaluation report"]
  end
  subgraph Server["Next.js server"]
    Actions["Server actions (templates, interviews, resumes)"]
    Start["POST /api/interviews/start (quota + create row + build assistant config)"]
    Webhook["POST /api/vapi/webhook (secret-verified)"]
    Eval["evaluateInterview() (idempotent)"]
  end
  subgraph Vapi["Vapi cloud"]
    STT["Deepgram STT"] --> LLM["LLM (interviewer)"] --> TTS["ElevenLabs/Vapi TTS"]
  end
  DB[(Supabase Postgres + RLS)]
  Clerk[Clerk]

  Setup --> Actions --> DB
  Room -->|"1. request config"| Start --> DB
  Room <-->|"WebRTC audio + transcript/tool events"| Vapi
  LLM -->|"client tool calls"| Room --> Editor
  Vapi -->|"end-of-call-report"| Webhook --> Eval --> DB
  Eval -->|"Zod structured output"| LLMEval["LLM evaluator (Gemini)"]
  Report --> DB
  Client --> Clerk
```

**Change vs. reference:** build the assistant config **on the server** (`/api/interviews/start`), not in the
browser. The server checks quota, creates the `interviews` row first (status `scheduled`), sets
`maxDurationSeconds`, `server.url`, a per-interview token in `server.headers`, and `metadata: { interviewId }`, then returns the DTO.
The client just calls `vapi.start(config)`. This keeps the prompt/secret off the client and lets the webhook
map `call.metadata.interviewId` → row without trusting LLM arguments.

---

## 4. The interviewer agent

### Assistant config (server-built)
```ts
{
  name: 'MockMate Interviewer',
  firstMessage: "Hi {{candidate_name}}, I'm {{interviewer_name}}. Thanks for joining — this is a {{duration}}-minute {{interview_type}} interview for the {{role}} role. Ready to begin?",
  transcriber: { provider: 'deepgram', model: 'nova-3', language: 'en' },
  voice: { provider: '11labs', voiceId, stability: 0.5, similarityBoost: 0.8 },
  model: { provider: 'openai', model: 'gpt-4.1-mini', temperature: 0.6, messages: [{ role: 'system', content: SYSTEM_PROMPT }], tools },
  maxDurationSeconds,                    // from plan + template duration
  silenceTimeoutSeconds: 30,
  endCallFunctionEnabled: true,
  clientMessages: ['transcript', 'speech-update', 'status-update', 'tool-calls', 'hang'],
  serverMessages: ['end-of-call-report', 'status-update'],
  server: { url: `${APP_URL}/api/vapi/webhook`, headers: { 'x-mockmate-token': interview.webhook_token } },
  metadata: { interviewId, userId },
}
```

### System prompt skeleton
```
You are {{interviewer_name}}, a {{persona}} interviewer at {{company}} hiring for {{role}} ({{seniority}}).
Interview type: {{interview_type}}. Total time: {{duration}} minutes.

Candidate background (from resume): {{resume_summary}}
Job requirements: {{jd_summary}}
Question plan: {{question_plan}}   // pre-generated server-side, 4-8 questions

Rules:
- Ask ONE question at a time. Call show_question(index, text) when you ask each planned question.
- Probe with 1-2 follow-ups when answers are vague; ask for concrete examples (STAR for behavioral).
- Do NOT give feedback, hints or scores during the interview unless the candidate is completely stuck.
- For coding questions call open_code_editor(...); before discussing their solution call get_candidate_code.
- Keep spoken turns short and natural; no markdown or special characters.
- Watch the time; when the plan is done or time is nearly up, invite candidate questions, then call end_interview.
```

Pre-generating the **question plan** server-side (one LLM call using resume + JD + template) gives
consistent coverage and lets the evaluator score per-question.

### Tools
| Tool | Where handled | Purpose |
|---|---|---|
| `show_question { index, text, category }` | Client (`async: true`) | Display current question; marks question boundaries in transcript for per-question scoring |
| `open_code_editor { language, prompt, starter_code }` | Client (`async: true`) | Opens Monaco editor panel |
| `get_candidate_code {}` | Client, replies with `vapi.send({ type: 'add-message', message: { role: 'system', content: code } })` | Lets the interviewer "read" the code |
| `end_interview { reason }` | Vapi built-in `endCall` | Ends call cleanly |
| `lookup_company_info { query }` (optional) | Server webhook | RAG over company docs, user resolved from call metadata |

---

## 5. Data model (Supabase)

```sql
interview_templates (
  id uuid pk, author text, is_public bool,
  title text, role text, seniority text,            -- intern | junior | mid | senior | staff
  interview_type text,                              -- behavioral | technical | system_design | hr | mixed
  company text, focus_skills text[], interviewer_name text,
  persona text,                                     -- friendly | neutral | tough
  voice text, language text default 'en', duration int default 20,
  session_count int default 0, created_at timestamptz
)

resumes (
  id uuid pk, user_id text, file_name text, raw_text text,
  summary jsonb,          -- LLM-extracted: skills, experience, projects
  created_at timestamptz
)

interviews (
  id uuid pk, user_id text, template_id uuid fk, resume_id uuid fk null,
  job_description text null, question_plan jsonb,
  status text check (status in ('scheduled','in_progress','finalizing','completed','abandoned')),
  vapi_call_id text unique, started_at, ended_at, duration_seconds int,
  max_duration_seconds int, ended_reason text, cost numeric,
  transcript jsonb,        -- Vapi messages array (role, text, time)
  code_submissions jsonb,
  evaluation jsonb,
  evaluation_status text check (evaluation_status in ('none','pending','ready','failed','skipped')) default 'none',
  overall_score int, created_at timestamptz
)

interview_scores (        -- normalized for dashboard charts
  interview_id uuid fk, user_id text, category text, score int,   -- 1-10
  primary key (interview_id, category)
)
```
RLS: owner-only on `resumes`, `interviews`, `interview_scores`; templates readable if `is_public or author = sub`.
Clerk ↔ Supabase via Third-Party Auth (`auth.jwt() ->> 'sub'`), same as NeuraNest.

---

## 6. Evaluation pipeline

```ts
const Evaluation = z.object({
  overall_score: z.number().int().min(0).max(100),
  recommendation: z.enum(['strong_hire', 'hire', 'lean_hire', 'lean_no_hire', 'no_hire']),
  summary: z.string(),
  categories: z.array(z.object({
    name: z.enum(['communication', 'technical_depth', 'problem_solving', 'structure_star', 'role_fit', 'confidence']),
    score: z.number().int().min(1).max(10),
    evidence: z.string(),            // quote/paraphrase from transcript
  })),
  questions: z.array(z.object({
    question: z.string(), answer_summary: z.string(), score: z.number().int().min(1).max(10),
    what_went_well: z.string(), improve: z.string(), model_answer: z.string(),
  })),
  strengths: z.array(z.string()),
  improvements: z.array(z.string()),
  practice_drills: z.array(z.object({ prompt: z.string(), focus: z.string() })),
});
```
Flow: webhook `end-of-call-report` → verify secret → `update interviews set status='finalizing', transcript=..., evaluation_status='pending' where vapi_call_id=? and evaluation_status='none'` (the conditional update is the idempotency lock) → run evaluator inside `after()` → write `evaluation`, `overall_score`, `interview_scores` → `status='completed'`.
Sessions under ~60 s or with < 2 candidate turns → `abandoned`, `evaluation_status='skipped'`.
Client polls `/api/interviews/[id]` (or Supabase Realtime) until `ready`, then shows the report.
Localhost fallback: the client calls an authenticated `POST /api/interviews/[id]/finalize`, which runs the same idempotent function using the client transcript.

---

## 7. Routes / pages

| Route | Purpose |
|---|---|
| `/` | Landing + featured interview templates |
| `/interviews` | Template library (filter by role / type / company) |
| `/interviews/new` | Create custom template |
| `/interviews/[templateId]/setup` | Pick resume, paste JD, mic check → creates interview |
| `/interview/[interviewId]` | Live room (`InterviewRoom.tsx`) |
| `/interview/[interviewId]/report` | Evaluation report |
| `/dashboard` | History, score trends, weakest categories |
| `/resumes` | Upload / manage resumes |
| `/pricing` | Clerk billing plans |
| `api/interviews/start`, `api/interviews/[id]/finalize`, `api/vapi/webhook`, `api/resumes/parse` | Server endpoints |

---

## 8. Suggested folder layout

```
app/  (routes above)
components/
  interview/InterviewRoom.tsx      // Vapi call state machine (port of CompanionComponent)
  interview/TranscriptPanel.tsx    // coalesced transcript (port its onMessage logic as a pure reducer)
  interview/QuestionPanel.tsx
  interview/CodeEditorPanel.tsx    // @monaco-editor/react
  report/ScoreRadar.tsx, QuestionBreakdown.tsx
lib/
  vapi/client.ts                   // SDK singleton
  vapi/assistant.ts                // buildInterviewerAssistant() — server only
  vapi/prompts.ts
  vapi/transcript-reducer.ts       // pure, unit-tested
  ai/question-plan.ts, ai/evaluate.ts, ai/resume.ts
  plans.ts                         // copy NeuraNest's quota logic, actually enforce it
  supabase/server.ts, supabase/admin.ts
  actions/*.actions.ts
supabase/migrations/0001_init.sql
```

---

## 9. Build order

1. Scaffold Next.js + Tailwind + shadcn, Clerk, Supabase migration.
2. Templates CRUD + library page.
3. `buildInterviewerAssistant()` + `/api/interviews/start` + `InterviewRoom` with transcript — get a voice call working on localhost.
4. Webhook (with secret) + idempotent evaluation + report page. Use an ngrok/Cloudflare tunnel URL as `APP_URL` to test webhooks locally.
5. Resume upload/parse + JD + pre-generated question plan.
6. Client tools: `show_question`, code editor + `get_candidate_code`.
7. Dashboard + plans/quota enforcement.

### Environment variables
```
NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY, CLERK_SECRET_KEY
NEXT_PUBLIC_SUPABASE_URL, NEXT_PUBLIC_SUPABASE_ANON_KEY, SUPABASE_SERVICE_ROLE_KEY
NEXT_PUBLIC_VAPI_WEB_TOKEN
AI_API_KEY (+ optional AI_BASE_URL, AI_MODEL)  # any OpenAI-compatible API; Gemini by default
NEXT_PUBLIC_APP_URL
```
