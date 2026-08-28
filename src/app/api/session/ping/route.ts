import { NextRequest } from "next/server";
import { admin } from "@/lib/supabase";

// Client heartbeat while the conversation is live. Keeps the abandonment sweep off active calls.
export async function POST(req: NextRequest) {
  const { sessionId } = await req.json().catch(() => ({}));
  if (!sessionId) return Response.json({ error: "bad sessionId" }, { status: 400 });

  await admin
    .from("sessions")
    .update({ last_seen_at: new Date().toISOString() })
    .eq("id", sessionId)
    .eq("status", "in_progress");

  return Response.json({ ok: true });
}
