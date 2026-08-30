/**
 * One-time: create the 3 webhook tools + the intake agent on ElevenLabs.
 *
 *   node --env-file=.env.local scripts/setup-elevenlabs.mjs
 *
 * Needs ELEVENLABS_API_KEY and APP_URL (the public URL ElevenLabs will call —
 * your Vercel deployment, NOT localhost). Prints the values to paste back into
 * .env.local and Vercel: ELEVENLABS_AGENT_ID and TOOL_SHARED_SECRET.
 *
 * Re-running creates duplicates — delete the old agent/tools first if you need to.
 */
import crypto from "node:crypto";
import { ElevenLabsClient } from "@elevenlabs/elevenlabs-js";
import { GREETING, SYSTEM, TURN, FIELD_DESC } from "./_agent.mjs";

const API_KEY = process.env.ELEVENLABS_API_KEY;
const APP_URL = (process.env.APP_URL || "").replace(/\/$/, "");
if (!API_KEY || !APP_URL || APP_URL.includes("localhost")) {
  console.error("Set ELEVENLABS_API_KEY and a public APP_URL (not localhost) in .env.local");
  process.exit(1);
}

const SECRET = process.env.TOOL_SHARED_SECRET || crypto.randomBytes(24).toString("hex");
const eleven = new ElevenLabsClient({ apiKey: API_KEY });

const FIELDS = FIELD_DESC;

async function makeTool(field) {
  const res = await eleven.conversationalAi.tools.create({
    toolConfig: {
      type: "webhook",
      name: `save_${field}`,
      description: `Save the visitor's ${field}. Call exactly once, right after they answer the ${field} question.`,
      responseTimeoutSecs: 10,
      apiSchema: {
        url: `${APP_URL}/api/elevenlabs/tool?field=${field}`,
        method: "POST",
        requestHeaders: { "x-tool-secret": SECRET },
        requestBodySchema: {
          type: "object",
          required: ["session_id", "value"],
          properties: {
            session_id: { type: "string", dynamicVariable: "session_id" },
            value: { type: "string", description: FIELDS[field] },
          },
        },
      },
    },
  });
  console.log(`  save_${field} -> ${res.id}`);
  return res.id;
}

console.log("Creating tools…");
const toolIds = [];
for (const field of Object.keys(FIELDS)) toolIds.push(await makeTool(field));

console.log("Creating agent…");
const agent = await eleven.conversationalAi.agents.create({
  name: "Voice agent — intake",
  conversationConfig: {
    turn: TURN,
    agent: {
      language: "en",
      firstMessage: GREETING,
      dynamicVariables: { dynamicVariablePlaceholders: { session_id: "" } },
      prompt: { prompt: SYSTEM, llm: "gemini-2.5-flash", temperature: 0, toolIds },
    },
  },
});

console.log("\nDone. Add these to .env.local and Vercel:\n");
console.log(`ELEVENLABS_AGENT_ID=${agent.agentId}`);
console.log(`TOOL_SHARED_SECRET=${SECRET}`);
