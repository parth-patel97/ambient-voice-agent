import { admin } from "@/lib/supabase";
import { backfillTranscript } from "@/lib/transcript";

// Mark in_progress sessions with no heartbeat in 60s as abandoned + save their transcript.
// Runs opportunistically on each new session start (Hobby plan has no minute-level cron),
// and from the daily cron as a backstop.
const TIMEOUT_MS = 60_000;

export async function sweepAbandoned(): Promise<number> {
  const cutoff = new Date(Date.now() - TIMEOUT_MS).toISOString();
  const { data: stale } = await admin
    .from("sessions")
    .select("id, started_at, elevenlabs_conversation_id")
    .eq("status", "in_progress")
    .lt("last_seen_at", cutoff);

  if (!stale?.length) return 0;

  const ids = stale.map((s) => s.id);
  await admin
    .from("sessions")
    .update({ status: "abandoned", ended_at: new Date().toISOString() })
    .in("id", ids);

  await Promise.all(
    stale.map((s) => backfillTranscript(s.id, s.elevenlabs_conversation_id, s.started_at)),
  );

  return ids.length;
}
