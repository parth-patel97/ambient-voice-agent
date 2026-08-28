import { NextRequest } from "next/server";
import { admin } from "@/lib/supabase";
import { eleven, AGENT_ID } from "@/lib/elevenlabs";
import { sweepAbandoned } from "@/lib/abandon";
import { after } from "next/server";

// Create a session row + mint a short-lived WebRTC token for the private agent.
export async function POST(req: NextRequest) {
  let visitorId: string | undefined;
  try {
    ({ visitorId } = await req.json());
  } catch {
    /* empty body ok */
  }
  if (!visitorId || !/^[0-9a-f-]{36}$/i.test(visitorId)) {
    return Response.json({ error: "bad visitorId" }, { status: 400 });
  }

  const { token, conversationId } = await eleven.conversationalAi.conversations.getWebrtcToken({
    agentId: AGENT_ID,
  });

  const { data, error } = await admin
    .from("sessions")
    .insert({ visitor_id: visitorId, elevenlabs_conversation_id: conversationId })
    .select("id")
    .single();

  if (error) {
    console.error("[session/start]", error);
    return Response.json({ error: "db" }, { status: 500 });
  }

  after(() => sweepAbandoned().catch((e) => console.error("[sweep]", e)));

  return Response.json({ sessionId: data.id, token });
}
