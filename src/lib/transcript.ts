import { admin } from "@/lib/supabase";
import { eleven } from "@/lib/elevenlabs";

// Pull the authoritative transcript from ElevenLabs and (re)write session_turns.
// Safe to call more than once — clears and rewrites the session's turns.
export async function backfillTranscript(
  sessionId: string,
  conversationId: string | null,
  startedAt: string,
) {
  if (!conversationId) return;

  let convo;
  try {
    convo = await eleven.conversationalAi.conversations.get(conversationId);
  } catch (e) {
    console.error("[transcript] fetch failed", conversationId, e);
    return;
  }

  const start = new Date(startedAt).getTime();
  const rows = (convo.transcript ?? [])
    .filter((t) => (t.role === "user" || t.role === "agent") && t.message?.trim())
    .map((t) => ({
      session_id: sessionId,
      role: t.role as "user" | "agent",
      text: t.message!.trim(),
      created_at: new Date(start + (t.timeInCallSecs ?? 0) * 1000).toISOString(),
    }));

  await admin.from("session_turns").delete().eq("session_id", sessionId);
  if (rows.length) await admin.from("session_turns").insert(rows);
}
