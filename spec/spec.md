# Voice Companion Landing Page — Spec

## 1. Concept
Single-page site. No chat bubble, no text input by default. On page load, an AI voice agent auto-triggers (with a user gesture to satisfy autoplay/mic policies — see 6.1), greets the visitor, and runs a short scripted intake conversation:
1. Name
2. How they're doing (rapport / tone read)
3. What they're looking for (intent capture)

Transcript + extracted fields are persisted in real time, not post-call.

## 2. Differentiation vs. existing market (HighLevel Voice AI Widget, Expertise AI, ChatBot.com)
- No widget bubble — full-page, ambient, voice-first presentation.
- Vertical-specific script/persona (pick one: hiring pre-screen, healthcare intake, education counseling, therapy-adjacent companion) rather than generic SMB lead-gen.
- Privacy-first framing: no call recording, transcript-only storage, visible non-recording notice.
- Structured extraction happens via tool-calls mid-conversation, not a separate NLP pass after the call ends.

## 3. Architecture

```
Browser (mic + speaker)
   │  WebRTC audio stream
   ▼
Voice Orchestration Layer (Vapi | ElevenLabs Conversational AI | Retell)
   │  STT → LLM → TTS, streamed both ways
   ▼
LLM w/ tool-calling (system prompt = fixed intake script + persona)
   │  emits structured tool calls: save_name(), save_mood(), save_intent()
   ▼
Backend webhook receiver (FastAPI / Next.js API route)
   │  writes each tool call as it arrives
   ▼
DB (Postgres/Supabase) — sessions + transcript + extracted fields, per visitor_id
```

Two build paths:

| Path | Stack | Effort | Control |
|---|---|---|---|
| A. Managed voice platform | Vapi or ElevenLabs Conversational AI, function-calling to your webhook | Low — days | Medium |
| B. Custom pipeline | Deepgram/Whisper STT → your LLM (LangGraph state machine) → ElevenLabs/PlayHT TTS, WebRTC via LiveKit/Daily | High — weeks | Full |

Recommendation: start with Path A (Vapi) to validate the concept and script; migrate to Path B only if you need persona/latency control the managed platform can't give you.

## 4. Conversation script (state machine)
Model this as an explicit LangGraph (fits your existing stack) or the platform's native flow builder — not a single freeform system prompt:

```
START → greet
greet → ask_name → capture_name (tool call) 
capture_name → ask_mood → capture_mood (tool call)
capture_mood → ask_intent → capture_intent (tool call)
capture_intent → wrap_up → END
```
Each node = one LLM turn with a narrow instruction + the specific tool it's allowed to call. Keeps the model from wandering and makes partial-completion (visitor leaves mid-flow) cleanly resumable/loggable.

## 5. Data model (minimum viable)

```sql
sessions (
  id uuid pk,
  visitor_id uuid,          -- anon cookie/localStorage id, set before mic permission
  started_at timestamptz,
  ended_at timestamptz,
  status text               -- in_progress | completed | abandoned
)

session_turns (
  id uuid pk,
  session_id uuid fk,
  role text,                -- user | agent
  text text,
  audio_ref text null,      -- only if you decide to store audio; default: don't
  created_at timestamptz
)

session_fields (
  session_id uuid fk,
  field text,                -- name | mood | intent
  value text,
  captured_at timestamptz
)
```

## 6. Frontend requirements
- **6.1 Autoplay/mic gate**: browsers block audio autoplay and mic access without a user gesture. Show one tap/click ("Start" or a pulsing orb) before the agent speaks — this is not optional, plan the UX around it rather than fighting it.
- Visual state indicator (listening / thinking / speaking) — an animated waveform or orb is the standard pattern, keeps the interaction legible without any text.
- Fallback: a hidden text input + "type instead" affordance for no-mic-permission, hearing-impaired, or noisy-environment visitors. Required for accessibility, don't skip it.
- Visible non-recording / privacy notice per interaction.

## 7. Backend requirements
- Webhook endpoint to receive tool-call events from the voice platform in real time (not polling).
- Idempotent writes keyed on session_id + field (handle retries/duplicate tool calls).
- Session timeout/abandonment handling — mark `status = abandoned` if no activity for N seconds.

## 8. Open decisions (need your input before build)
- Target vertical/persona (generic lead-gen vs. a specific niche)
- Vapi vs. ElevenLabs Conversational AI vs. custom (Path A vs B)
- Store audio at all, or transcript-only (privacy posture + storage cost)
- Language(s) supported at launch

## 9. Out of scope for v1
- Outbound callback calls (phone number capture + dial-back)
- Multi-turn task execution ("book me X") — this is a fixed 3-question intake, not an agentic action-taker
- CRM integrations
