import { NextRequest } from "next/server";
import { admin } from "@/lib/supabase";
import { sweepAbandoned } from "@/lib/abandon";
import { backfillTranscript } from "@/lib/transcript";

// Daily backstop (Hobby plan cap). Primary abandonment sweep runs inline on each
// session start; this also retries transcript pulls that came up empty.
export const maxDuration = 120;

export async function GET(req: NextRequest) {
  if (req.headers.get("authorization") !== `Bearer ${process.env.CRON_SECRET}`) {
    return Response.json({ error: "unauthorized" }, { status: 401 });
  }

  const swept = await sweepAbandoned();

  // completed/abandoned sessions in the last day that still have no turns
  const dayAgo = new Date(Date.now() - 86_400_000).toISOString();
  const { data: recent } = await admin
    .from("sessions")
    .select("id, started_at, elevenlabs_conversation_id, session_turns(count)")
    .neq("status", "in_progress")
    .gte("started_at", dayAgo);

  let backfilled = 0;
  for (const s of recent ?? []) {
    const turns = (s.session_turns as { count: number }[] | null)?.[0]?.count ?? 0;
    if (turns > 0) continue;
    if (await backfillTranscript(s.id, s.elevenlabs_conversation_id, s.started_at)) backfilled++;
  }

  return Response.json({ swept, backfilled });
}
