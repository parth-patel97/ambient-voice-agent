import { NextRequest } from "next/server";
import { admin } from "@/lib/supabase";
import { backfillTranscript } from "@/lib/transcript";

// Vercel Cron (every minute). Mark stale in_progress sessions abandoned + save whatever
// transcript ElevenLabs has. "No activity for 60s" = no client heartbeat (spec §7).
const TIMEOUT_MS = 60_000;

export async function GET(req: NextRequest) {
  if (req.headers.get("authorization") !== `Bearer ${process.env.CRON_SECRET}`) {
    return Response.json({ error: "unauthorized" }, { status: 401 });
  }

  const cutoff = new Date(Date.now() - TIMEOUT_MS).toISOString();
  const { data: stale } = await admin
    .from("sessions")
    .select("id, started_at, elevenlabs_conversation_id")
    .eq("status", "in_progress")
    .lt("last_seen_at", cutoff);

  if (!stale?.length) return Response.json({ swept: 0 });

  const ids = stale.map((s) => s.id);
  await admin
    .from("sessions")
    .update({ status: "abandoned", ended_at: new Date().toISOString() })
    .in("id", ids);

  await Promise.all(
    stale.map((s) => backfillTranscript(s.id, s.elevenlabs_conversation_id, s.started_at)),
  );

  return Response.json({ swept: ids.length });
}
