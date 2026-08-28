"use client";

import { ConversationProvider, useConversation } from "@elevenlabs/react";
import { useCallback, useEffect, useRef, useState } from "react";

const VISITOR_KEY = "vc_visitor_id";

function getVisitorId(): string {
  let id = localStorage.getItem(VISITOR_KEY);
  if (!id) {
    id = crypto.randomUUID();
    localStorage.setItem(VISITOR_KEY, id);
  }
  return id;
}

type Phase = "idle" | "connecting" | "live" | "ended";

function Companion() {
  const [phase, setPhase] = useState<Phase>("idle");
  const [error, setError] = useState<string | null>(null);
  const [showText, setShowText] = useState(false);
  const [draft, setDraft] = useState("");
  const sessionId = useRef<string | null>(null);
  const heartbeat = useRef<ReturnType<typeof setInterval> | null>(null);

  const endSession = useCallback(() => {
    if (heartbeat.current) clearInterval(heartbeat.current);
    heartbeat.current = null;
    const id = sessionId.current;
    if (!id) return;
    sessionId.current = null;
    navigator.sendBeacon?.("/api/session/end", JSON.stringify({ sessionId: id }));
  }, []);

  const conversation = useConversation({
    onDisconnect: () => {
      endSession();
      setPhase("ended");
    },
    onError: (e: unknown) => {
      setError(typeof e === "string" ? e : "Something went wrong. Try again.");
      setPhase("idle");
    },
  });

  const start = useCallback(async () => {
    setError(null);
    setPhase("connecting");
    try {
      await navigator.mediaDevices.getUserMedia({ audio: true });

      const res = await fetch("/api/session/start", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ visitorId: getVisitorId() }),
      });
      if (!res.ok) throw new Error("start failed");
      const { sessionId: sid, token } = await res.json();
      sessionId.current = sid;

      await conversation.startSession({
        conversationToken: token,
        connectionType: "webrtc",
        dynamicVariables: { session_id: sid },
      });

      setPhase("live");
      heartbeat.current = setInterval(() => {
        if (sessionId.current) {
          fetch("/api/session/ping", {
            method: "POST",
            headers: { "content-type": "application/json" },
            body: JSON.stringify({ sessionId: sessionId.current }),
            keepalive: true,
          }).catch(() => {});
        }
      }, 20_000);
    } catch (e) {
      console.error(e);
      setError(
        e instanceof DOMException && e.name === "NotAllowedError"
          ? "Microphone blocked. Allow it, or type instead."
          : "Couldn't start. Try again.",
      );
      setPhase("idle");
    }
  }, [conversation]);

  useEffect(() => {
    const onLeave = () => endSession();
    window.addEventListener("pagehide", onLeave);
    return () => {
      window.removeEventListener("pagehide", onLeave);
      endSession();
    };
  }, [endSession]);

  const stop = useCallback(() => conversation.endSession(), [conversation]);

  const sendText = useCallback(() => {
    const t = draft.trim();
    if (!t) return;
    conversation.sendUserMessage(t);
    setDraft("");
  }, [draft, conversation]);

  const speaking = conversation.isSpeaking;
  const orbState =
    phase === "connecting"
      ? "thinking"
      : phase === "live"
        ? speaking
          ? "speaking"
          : "listening"
        : "idle";

  return (
    <div className="flex flex-col items-center gap-8">
      <button
        type="button"
        onClick={phase === "idle" || phase === "ended" ? start : stop}
        disabled={phase === "connecting"}
        aria-label={phase === "live" ? "End conversation" : "Start conversation"}
        className="group relative flex h-44 w-44 items-center justify-center rounded-full outline-none disabled:cursor-wait"
      >
        <span className={`orb orb-${orbState}`} />
        <span className="relative z-10 text-sm font-medium text-white/80">
          {phase === "idle" && "Tap to talk"}
          {phase === "connecting" && "Connecting…"}
          {phase === "live" && (speaking ? "Speaking" : "Listening")}
          {phase === "ended" && "Tap to talk again"}
        </span>
      </button>

      {phase === "live" && (
        <button
          type="button"
          onClick={() => setShowText((v) => !v)}
          className="text-xs text-white/40 underline-offset-4 hover:underline"
        >
          {showText ? "Hide text input" : "Type instead"}
        </button>
      )}

      {phase === "live" && showText && (
        <form
          onSubmit={(e) => {
            e.preventDefault();
            sendText();
          }}
          className="flex w-72 gap-2"
        >
          <input
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            placeholder="Type your reply…"
            autoFocus
            className="flex-1 rounded-md border border-white/15 bg-white/5 px-3 py-2 text-sm text-white placeholder:text-white/30 outline-none focus:border-white/30"
          />
          <button
            type="submit"
            className="rounded-md bg-white/15 px-3 py-2 text-sm text-white hover:bg-white/25"
          >
            Send
          </button>
        </form>
      )}

      {error && <p className="max-w-xs text-xs text-rose-300/80">{error}</p>}
    </div>
  );
}

export function VoiceCompanion() {
  return (
    <ConversationProvider>
      <Companion />
    </ConversationProvider>
  );
}
