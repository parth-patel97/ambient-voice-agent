import { admin } from "@/lib/supabase";
import { eleven } from "@/lib/elevenlabs";

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

// Pull the transcript from ElevenLabs and (re)write session_turns.
// ElevenLabs finishes processing a conversation a few seconds *after* the call
// ends, so poll until status is "done" (or we give up). Safe to call repeatedly.
export async function backfillTranscript(
  sessionId: string,
  conversationId: string | null,
  startedAt: string,
): Promise<number> {
  if (!conversationId) return 0;

  let convo;
  for (let attempt = 0; attempt < 10; attempt++) {
    try {
      convo = await eleven.conversationalAi.conversations.get(conversationId);
    } catch (e) {
      console.error("[transcript] fetch failed", conversationId, e);
      return 0;
    }
    if (convo.status === "done" || (convo.transcript?.length ?? 0) > 0) break;
    await sleep(2500);
  }
  if (!convo) return 0;

  const start = new Date(startedAt).getTime();
  const rows = (convo.transcript ?? [])
    .filter((t) => (t.role === "user" || t.role === "agent") && t.message?.trim())
    .map((t) => ({
      session_id: sessionId,
      role: t.role as "user" | "agent",
      text: t.message!.trim(),
      created_at: new Date(start + (t.timeInCallSecs ?? 0) * 1000).toISOString(),
    }));

  if (!rows.length) return 0;

  await admin.from("session_turns").delete().eq("session_id", sessionId);
  const { error } = await admin.from("session_turns").insert(rows);
  if (error) {
    console.error("[transcript] insert failed", sessionId, error);
    return 0;
  }
  return rows.length;
}
