# MockMate

Voice mock interviews with an AI interviewer, followed by an honest feedback report.

- **Live voice interview** in the browser (Vapi: Deepgram STT → GPT-4.1-mini → Vapi voice, over WebRTC)
- Questions **tailored to your resume and the job description** (pre-generated question plan)
- **Code editor** that the interviewer can open and read during technical rounds
- **Report**: 0–100 score, hire recommendation, six skill categories, per-question feedback with model answers, practice drills
- **Dashboard** with history, skill averages and monthly minute usage

Architecture and design decisions: [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md).

## Stack

Next.js 15 (App Router, server actions) · React 19 · Tailwind v4 · Clerk (auth + billing plans) · Supabase Postgres ·
`@vapi-ai/web` · any OpenAI-compatible LLM for planning/evaluation (Gemini by default) · Vitest.

## Setup

1. **Install**
   ```bash
   npm install
   ```
2. **Supabase** — create a project, open the SQL editor and run `supabase/migrations/0001_init.sql`, then `0002_service_role_grants.sql`
   (creates tables and six built-in interviews).
3. **Clerk** — create an application. For the Pro plan, create a plan with key `pro` in Clerk Billing (optional).
4. **Vapi** — create an account and copy the **public** key.
5. **LLM key** — a free Gemini key from Google AI Studio works.
6. Copy `.env.example` to `.env.local` and fill it in.
7. ```bash
   npm run dev
   ```

### Webhooks in development
On `http://localhost` Vapi can't reach your server, so the browser finalizes the interview when the call ends.
To test the real webhook path, expose the app with a tunnel (e.g. `cloudflared tunnel --url http://localhost:3000`)
and set `NEXT_PUBLIC_APP_URL` to the `https://` tunnel URL.

## Scripts

| Command | What it does |
|---|---|
| `npm run dev` | Dev server |
| `npm run build` | Production build |
| `npm test` | Unit tests (transcript reducer, quotas) |
| `npm run typecheck` | TypeScript |
| `npm run lint` | ESLint |

## How an interview flows

1. `/interviews/[id]` → `createInterview` server action generates a question plan and inserts an `interviews` row (`scheduled`).
2. `/interview/[id]` → **Start** calls `POST /api/interviews/[id]/start`, which checks the monthly quota and returns the
   assistant config. The browser calls `vapi.start(config)` and reports the call id (`in_progress`).
3. During the call the interviewer calls client tools: `show_question`, `open_code_editor`, `get_candidate_code`, `end_interview`.
4. When the call ends, the Vapi webhook (`/api/vapi/webhook`, authenticated by a per-interview token) or the browser
   (`/api/interviews/[id]/finalize`) claims the interview — whichever is first — and the evaluation runs in the background.
5. `/interview/[id]/report` polls until the evaluation is ready.
