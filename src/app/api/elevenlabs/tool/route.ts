import { NextRequest } from "next/server";
import { admin } from "@/lib/supabase";

// Server tool webhook. ElevenLabs calls this mid-conversation for save_name / save_mood / save_intent.
// One route, field comes from ?field=. Auth: static shared secret header set at agent creation.
const FIELDS = new Set(["name", "mood", "intent"]);

export async function POST(req: NextRequest) {
  if (req.headers.get("x-tool-secret") !== process.env.TOOL_SHARED_SECRET) {
    return Response.json({ error: "unauthorized" }, { status: 401 });
  }

  const field = req.nextUrl.searchParams.get("field") ?? "";
  if (!FIELDS.has(field)) return Response.json({ error: "bad field" }, { status: 400 });

  const body = await req.json().catch(() => ({}));
  const sessionId: string | undefined = body.session_id;
  const value: string | undefined = typeof body.value === "string" ? body.value.trim() : undefined;
  if (!sessionId || !value) return Response.json({ error: "bad body" }, { status: 400 });

  // Idempotent: PK is (session_id, field). Retried tool calls just overwrite.
  const { error } = await admin
    .from("session_fields")
    .upsert(
      { session_id: sessionId, field, value, captured_at: new Date().toISOString() },
      { onConflict: "session_id,field" },
    );

  if (error) {
    console.error("[elevenlabs/tool]", error);
    return Response.json({ error: "db" }, { status: 500 });
  }

  return Response.json({ saved: field });
}
