"use client";

import { ConversationProvider, useConversation } from "@elevenlabs/react";
import { useCallback, useEffect, useRef, useState } from "react";
import { Robot } from "./Robot";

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
  const starting = useRef(false);

  const endSession = useCallback((viaBeacon = false) => {
    if (heartbeat.current) clearInterval(heartbeat.current);
    heartbeat.current = null;
    const id = sessionId.current;
    if (!id) return;
    sessionId.current = null;
    const body = JSON.stringify({ sessionId: id });
    if (viaBeacon && navigator.sendBeacon) {
      navigator.sendBeacon("/api/session/end", body);
    } else {
      // page still open — a real request so the server can wait for the transcript
      fetch("/api/session/end", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body,
        keepalive: true,
      }).catch(() => {});
    }
  }, []);

  const conversation = useConversation({
    onDisconnect: () => {
      endSession();
      setPhase("ended");
    },
    onError: () => {
      setError("Connection dropped. Tap to try again.");
      setPhase("idle");
    },
  });

  const start = useCallback(async () => {
    if (starting.current || phase === "connecting" || phase === "live") return;
    starting.current = true;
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
      setError(
        e instanceof DOMException && e.name === "NotAllowedError"
          ? "Microphone blocked. Allow it in your browser, or type instead."
          : "Couldn't connect. Tap to retry.",
      );
      setPhase("idle");
    } finally {
      starting.current = false;
    }
  }, [conversation, phase]);

  // Auto-start: try immediately, then fall back to the first interaction anywhere.
  useEffect(() => {
    start();
  }, [start]);

  useEffect(() => {
    if (phase !== "idle") return;
    const kick = () => start();
    const opts = { once: true, capture: true } as const;
    window.addEventListener("pointerdown", kick, opts);
    window.addEventListener("keydown", kick, opts);
    window.addEventListener("touchstart", kick, opts);
    return () => {
      window.removeEventListener("pointerdown", kick, opts);
      window.removeEventListener("keydown", kick, opts);
      window.removeEventListener("touchstart", kick, opts);
    };
  }, [phase, start]);

  useEffect(() => {
    const onLeave = () => endSession(true);
    window.addEventListener("pagehide", onLeave);
    return () => {
      window.removeEventListener("pagehide", onLeave);
      endSession(true);
    };
  }, [endSession]);

  const sendText = useCallback(() => {
    const t = draft.trim();
    if (!t) return;
    conversation.sendUserMessage(t);
    setDraft("");
  }, [draft, conversation]);

  const robotState =
    phase === "connecting"
      ? "thinking"
      : phase === "live"
        ? conversation.isSpeaking
          ? "speaking"
          : "listening"
        : "idle";

  return (
    <div className="flex flex-col items-center">
      <button
        type="button"
        onClick={phase === "live" ? () => conversation.endSession() : start}
        aria-label={phase === "live" ? "End conversation" : "Start conversation"}
        className="rounded-3xl outline-none focus-visible:ring-2 focus-visible:ring-white/40"
      >
        <Robot state={robotState} />
      </button>

      <p className="mt-2 h-4 text-[11px] uppercase tracking-[0.35em] text-white/30">
        {phase === "idle" && "tap to begin"}
        {phase === "connecting" && "connecting"}
        {phase === "ended" && "tap to restart"}
      </p>

      {error && <p className="mt-3 max-w-xs text-center text-xs text-rose-300/70">{error}</p>}

      {phase === "live" && showText && (
        <form
          onSubmit={(e) => {
            e.preventDefault();
            sendText();
          }}
          className="mt-6 flex w-72 gap-2"
        >
          <input
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            placeholder="Type your reply"
            autoFocus
            className="flex-1 rounded-md border border-white/15 bg-white/5 px-3 py-2 text-sm text-white placeholder:text-white/25 outline-none focus:border-white/30"
          />
          <button type="submit" className="rounded-md bg-white/15 px-3 py-2 text-sm hover:bg-white/25">
            Send
          </button>
        </form>
      )}

      <div className="fixed inset-x-0 bottom-0 flex items-center justify-between px-5 py-4 text-[11px] text-white/25">
        <span>Not recorded — transcript only</span>
        {phase === "live" && (
          <button
            type="button"
            onClick={() => setShowText((v) => !v)}
            className="text-white/35 hover:text-white/60"
          >
            {showText ? "hide keyboard" : "type instead"}
          </button>
        )}
      </div>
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
