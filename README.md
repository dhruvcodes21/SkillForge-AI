# SkillForge AI

SkillForge AI is a modern SaaS assessment platform that evaluates candidate capability from resume evidence, job description skill demand, adaptive assessment answers, and project signals.

## Stack

- Frontend: Next.js, Tailwind CSS, shadcn/ui style primitives, Recharts
- Backend: FastAPI
- Database: Supabase, with a local development fallback for history
- Export: browser-side PDF report export

## Project Structure

```text
frontend/   Next.js app, pages, reusable UI, API client
backend/    FastAPI app, scoring services, Supabase persistence
```

## Run Locally

### Backend

```powershell
cd backend
python -m pip install --user -r requirements.txt
python -m uvicorn app.main:app --reload --host 127.0.0.1 --port 8000
```

If you prefer a virtual environment, create one first and run the same `python -m pip install -r requirements.txt` command inside it.

### Frontend

```powershell
cd frontend
npm install
npm run dev
```

Open [http://localhost:3000](http://localhost:3000).

## Environment

Copy the examples before running production builds:

```powershell
Copy-Item backend\.env.example backend\.env
Copy-Item frontend\.env.example frontend\.env.local
```

The app runs without Supabase for local demos. Add the Supabase values below to persist history in production.

For the full AI interview flow, add an Anthropic key to `backend/.env`:

```text
ANTHROPIC_API_KEY=sk-ant-...
ANTHROPIC_MODEL=claude-sonnet-4-20250514
```

Without this key, SkillForge AI still runs with the deterministic local scoring fallback.

## Supabase Table

```sql
create table if not exists public.skillforge_reports (
  id uuid primary key default gen_random_uuid(),
  report jsonb not null,
  mode text default 'candidate',
  candidate_name text,
  readiness_score integer,
  created_at timestamptz not null default now()
);

alter table public.skillforge_reports enable row level security;
```

For a private server-side API, keep writes behind the FastAPI service using `SUPABASE_SERVICE_ROLE_KEY`. Add RLS policies only if you later expose direct client access.

## Scoring

The final hiring readiness score is weighted as requested:

- Resume evidence: 20%
- Assessment answers: 60%
- Projects: 20%

The backend also produces skill-level scores, gap analysis, strengths, weaknesses, and weighted breakdown data for charts and PDF export.

## AI Merge

This version merges the hackathon prototype's LLM-driven adaptive interview prompt into the FastAPI backend. The production path is:

1. Resume PDF parse and JD skill extraction.
2. `/api/assessment/start` starts a 7-question adaptive AI interview.
3. `/api/assessment/reply` continues the conversation and parses the final structured JSON report.
4. The final report includes verdict, skill benchmarks, gaps, adjacent skills, recruiter summary, and a 4-week AI-generated roadmap with resources and time estimates.
5. If `ANTHROPIC_API_KEY` is missing, the app automatically falls back to deterministic local question generation and scoring.
