-- Voice Companion — schema (spec §5). Run in Supabase SQL editor.
-- Transcript-only, no audio (spec §2, §8).

create extension if not exists "pgcrypto";

create table if not exists sessions (
  id           uuid primary key default gen_random_uuid(),
  visitor_id   uuid not null,
  elevenlabs_conversation_id text,
  started_at   timestamptz not null default now(),
  last_seen_at timestamptz not null default now(),  -- client heartbeat; drives abandonment (spec §7)
  ended_at     timestamptz,
  status       text not null default 'in_progress'
               check (status in ('in_progress', 'completed', 'abandoned'))
);
create index if not exists sessions_visitor_idx on sessions (visitor_id);
create index if not exists sessions_status_idx  on sessions (status);

create table if not exists session_turns (
  id          uuid primary key default gen_random_uuid(),
  session_id  uuid not null references sessions(id) on delete cascade,
  role        text not null check (role in ('user', 'agent')),
  text        text not null,
  created_at  timestamptz not null default now()
);
create index if not exists session_turns_session_idx on session_turns (session_id, created_at);

create table if not exists session_fields (
  session_id  uuid not null references sessions(id) on delete cascade,
  field       text not null check (field in ('name', 'mood', 'intent')),
  value       text not null,
  captured_at timestamptz not null default now(),
  primary key (session_id, field)   -- idempotent tool writes (spec §7)
);

-- RLS: browser (publishable key) never touches these tables directly.
-- All writes/reads go through Next.js route handlers using the secret key,
-- which bypasses RLS. Enable RLS with no policies = deny all anon access.
alter table sessions       enable row level security;
alter table session_turns  enable row level security;
alter table session_fields enable row level security;
