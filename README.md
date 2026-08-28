# Voice agent — ambient voice companion landing page

Full-page voice-first landing page. Tap the orb → ElevenLabs Conversational AI agent
greets the visitor and runs a 3-question intake (name → mood → intent). Fields are
extracted mid-call via webhook tools; transcript is pulled from ElevenLabs on end.
No audio stored. See `spec/spec.md`.

Stack: Next.js 16 (App Router) · `@elevenlabs/react` (WebRTC) · Supabase (Postgres) · Vercel.

## Data flow

```
tap orb
  → POST /api/session/start   creates sessions row, mints WebRTC token
  → browser: useConversation.startSession({ conversationToken, dynamicVariables:{session_id} })
agent runs script
  → save_name / save_mood / save_intent  (ElevenLabs webhook → /api/elevenlabs/tool → session_fields upsert)
  → POST /api/session/ping    every 20s heartbeat
on disconnect
  → POST /api/session/end     status=completed, pull transcript → session_turns
cron * * * * *
  → GET /api/cron/abandon     stale in_progress (>60s no heartbeat) → abandoned + transcript
```

## Setup

### 1. Supabase schema
Paste `supabase/schema.sql` into the Supabase SQL editor and run it. (RLS on, no
policies — all access is server-side via the secret key.)

### 2. ElevenLabs API key
The key in `.env.local` must have **Conversational AI: read + write** permission
(write = create agent/tools, read = fetch transcripts + mint tokens). Regenerate it
in ElevenLabs → Settings → API Keys if it's scoped down.

### 3. Env vars
Copy `.env.example` → `.env.local` and fill in. `APP_URL` must be the public
deployment URL (ElevenLabs can't reach localhost for webhooks).

### 4. Create the ElevenLabs agent + tools
Deploy once to get a public URL, set `APP_URL`, then:

```
node --env-file=.env.local scripts/setup-elevenlabs.mjs
```

Paste the printed `ELEVENLABS_AGENT_ID` and `TOOL_SHARED_SECRET` into `.env.local`
and Vercel env vars. Redeploy.

### 5. Vercel
Set all env vars (including `CRON_SECRET` — any random string). `vercel.json`
registers the abandonment cron.

## Dev

```
npm run dev
```

Voice needs a deployed `APP_URL` for the tool webhooks to land; locally the
conversation + transcript work but field extraction won't reach a localhost route.
