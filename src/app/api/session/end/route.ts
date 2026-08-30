import { NextRequest } from "next/server";
import { admin } from "@/lib/supabase";
import { backfillTranscript } from "@/lib/transcript";

// Called by the browser on disconnect. Marks the session done and pulls the final
// transcript — which means polling ElevenLabs until it finishes processing.
export const maxDuration = 60;

export async function POST(req: NextRequest) {
  const { sessionId } = await req.json().catch(() => ({}));
  if (!sessionId) return Response.json({ error: "bad sessionId" }, { status: 400 });

  const { data: session } = await admin
    .from("sessions")
    .select("id, status, started_at, elevenlabs_conversation_id")
    .eq("id", sessionId)
    .single();

  if (!session) return Response.json({ error: "not found" }, { status: 404 });
  if (session.status !== "in_progress") return Response.json({ ok: true }); // already ended

  await admin
    .from("sessions")
    .update({ status: "completed", ended_at: new Date().toISOString() })
    .eq("id", sessionId);

  await backfillTranscript(sessionId, session.elevenlabs_conversation_id, session.started_at);

  return Response.json({ ok: true });
}
