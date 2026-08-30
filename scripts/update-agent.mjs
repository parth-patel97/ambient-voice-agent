/**
 * Patch the existing agent's prompt + turn-taking config (idempotent).
 *
 *   node --env-file=.env.local scripts/update-agent.mjs
 */
import { ElevenLabsClient } from "@elevenlabs/elevenlabs-js";
import { GREETING, SYSTEM, TURN } from "./_agent.mjs";

const API_KEY = process.env.ELEVENLABS_API_KEY;
const AGENT_ID = process.env.ELEVENLABS_AGENT_ID;
if (!API_KEY || !AGENT_ID) {
  console.error("Need ELEVENLABS_API_KEY and ELEVENLABS_AGENT_ID in .env.local");
  process.exit(1);
}

const eleven = new ElevenLabsClient({ apiKey: API_KEY });

const current = await eleven.conversationalAi.agents.get(AGENT_ID);
const toolIds = current.conversationConfig?.agent?.prompt?.toolIds ?? [];

await eleven.conversationalAi.agents.update(AGENT_ID, {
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

console.log("Agent updated. Tools:", toolIds.join(", "));
