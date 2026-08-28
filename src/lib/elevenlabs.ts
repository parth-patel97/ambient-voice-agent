import { ElevenLabsClient } from "@elevenlabs/elevenlabs-js";

export const eleven = new ElevenLabsClient({
  apiKey: process.env.ELEVENLABS_API_KEY!,
});

export const AGENT_ID = process.env.ELEVENLABS_AGENT_ID!;
