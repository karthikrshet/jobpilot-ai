# JobPilot AI

> A production-ready personal AI job copilot. Discovers jobs, ranks them with AI match scoring, generates tailored applications, tracks your pipeline, and prepares you for interviews.

---

## Features

### Phase 1 ✅
- **Resume Intelligence** — Upload PDF/DOCX, AI parse (skills, experience, education), ATS scoring with improvement tips
- **Job Discovery** — Automated ingestion from RemoteOK, We Work Remotely, HN Who's Hiring (YC), Greenhouse, Lever, Ashby (all ToS-compliant public APIs)
- **AI Match Scoring** — Gemini-powered match score, skill match, ATS compatibility, hiring probability, priority ranking (critical/high/medium/low)
- **Application Assistant** — Tailored resume per job, cover letter, recruiter outreach message generation
- **Application Tracker** — Kanban board (9 statuses) + list view with full CRUD
- **Dashboard Analytics** — Funnel charts, 30-day trend, conversion rates, source breakdown
- **Background Workers** — BullMQ + Redis: job ingestion every 3h, auto match scoring after ingestion

### Phase 2 ✅
- **Interview Hub** — Company research, technical/HR/behavioral question sets, STAR answer templates, mock interview with AI feedback scoring
- **Career Copilot** — Multi-turn AI chat with full profile context (resume, applications, preferences)
- **Skill Gap Analyzer** — Market demand analysis from ingested jobs, AI learning roadmap with resources
- **Company Intelligence** — AI enrichment: funding stage, tech stack, Glassdoor rating, remote policy, risk level, company score
- **Telegram Notifications** — High-priority job alerts, status updates, interview reminders, daily summary
- **Gmail Integration** — OAuth read-only, AI email classification (interview invites, rejections, OA)
- **Settings** — Profile, target roles/skills/locations, Telegram setup, Gmail connect, board tokens, password change

---

## Quick Start (Docker)

```bash
# 1. Configure environment
cp .env.example .env
# Edit .env — minimum required:
#   GEMINI_API_KEY=your_key_from_aistudio.google.com
#   NEXTAUTH_SECRET=$(openssl rand -base64 32)

# 2. Build + start all services
make build
make up

# 3. Run migrations + seed (first time only)
make setup

# 4. Open in browser
open http://localhost:3000
# Login: admin@jobpilot.local / jobpilot123, or SEED_EMAIL and SEED_PASSWORD from .env

# 5. Trigger first job ingestion
make ingest
```

---

## Architecture

```
┌─────────────────────────────────────────────────┐
│                   Next.js 15 App                │
│  ┌──────────┐  ┌──────────┐  ┌──────────────┐  │
│  │ Dashboard│  │  Jobs    │  │ Applications │  │
│  │ Analytics│  │ Resumes  │  │ Interview Hub│  │
│  │ Copilot  │  │ Settings │  │ Skill Gap    │  │
│  └──────────┘  └──────────┘  └──────────────┘  │
│                  REST API Routes                 │
└──────────────────────┬──────────────────────────┘
                       │
          ┌────────────┼────────────┐
          ▼            ▼            ▼
    PostgreSQL       Redis        Gemini API
    (via Prisma)  (BullMQ cache)  (AI features)
          │
    ┌─────┴──────┐
    │ BullMQ     │
    │ Worker     │
    │ ─────────  │
    │ Ingestion  │ ──► RemoteOK, WWR, HN/YC,
    │ Scoring    │     Greenhouse, Lever, Ashby
    │ Notify     │ ──► Telegram
    │ Enrich     │ ──► Company AI enrichment
    └────────────┘
```

---

## Environment Variables

| Variable | Required | Description |
|---|---|---|
| `DATABASE_URL` | ✅ | PostgreSQL connection string |
| `REDIS_URL` | ✅ | Redis connection (default: redis://redis:6379) |
| `NEXTAUTH_SECRET` | ✅ | Random 32-byte secret (openssl rand -base64 32) |
| `NEXTAUTH_URL` | ✅ | App URL (http://localhost:3000 or https://your.domain.com) |
| `GEMINI_API_KEY` | ✅ | Google AI Studio API key |
| `SEED_EMAIL`, `SEED_PASSWORD` | optional | The first login. Change the password before others can reach the app |
| `GEMINI_MODEL` | optional | Another model (default: gemini-3.8-flash) |
| `GREENHOUSE_BOARDS` | optional | Comma-separated board tokens e.g. `stripe,vercel` |
| `LEVER_SITES` | optional | Comma-separated site tokens e.g. `netflix` |
| `ASHBY_BOARDS` | optional | Comma-separated board names e.g. `linear,loom` |
| `TELEGRAM_BOT_TOKEN` | optional | From @BotFather on Telegram |
| `TELEGRAM_CHAT_ID` | optional | Your Telegram chat ID (from @userinfobot) |
| `GOOGLE_CLIENT_ID` | optional | For Gmail integration |
| `GOOGLE_CLIENT_SECRET` | optional | For Gmail integration |

---

## Adding Company Job Boards

Find board tokens from company career page URLs:
- Greenhouse: `https://boards.greenhouse.io/BOARDTOKEN` → use `BOARDTOKEN`
- Lever: `https://jobs.lever.co/SITETOKEN` → use `SITETOKEN`
- Ashby: `https://jobs.ashbyhq.com/BOARDNAME` → use `BOARDNAME`

```bash
# In .env:
GREENHOUSE_BOARDS=stripe,vercel,shopify,airbnb,notion,figma
LEVER_SITES=netflix,coinbase,discord
ASHBY_BOARDS=linear,loom,retool

# Then restart and trigger ingestion:
make restart
make ingest
```

---

## VPS Deployment (Hetzner / Hostinger)

```bash
# On your VPS (Ubuntu 22.04)
curl -fsSL https://get.docker.com | sh
git clone https://github.com/karthikrshet/jobpilot-ai /opt/jobpilot
cd /opt/jobpilot
cp .env.example .env
nano .env  # fill in your keys

make build && make up && make setup
```

See DEPLOYMENT.md for full Nginx + SSL setup.

---

## Development

```bash
npm install
cp .env.example .env  # fill in your keys. Postgres and Redis have to run
npx prisma migrate dev
npx tsx prisma/seed.ts
npm run dev

# In another terminal:
npx tsx src/lib/queue/worker.ts

# Trigger ingestion:
npx tsx src/lib/ingestion/run.ts
```

## License

MIT licensed. See [LICENSE](LICENSE).
