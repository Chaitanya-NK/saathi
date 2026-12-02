"use client";

import { Mic, Square } from "lucide-react";
import { useState } from "react";

import { Button } from "@/components/ui/button";
import { Spinner } from "@/components/ui/spinner";
import { api, ApiError } from "@/lib/api-client";
import { cn } from "@/lib/utils";

import { useRecorder } from "./use-recorder";

interface MicButtonProps {
  onTranscript: (text: string) => void;
  onError: (message: string) => void;
  disabled?: boolean;
}

/** Tap to record, tap again to stop and transcribe (Sarvam, with Whisper fallback on the server). */
export function MicButton({ onTranscript, onError, disabled }: MicButtonProps) {
  const { state, start, stop } = useRecorder();
  const [busy, setBusy] = useState(false);
  const recording = state === "recording";

  async function toggle() {
    if (!recording) {
      const ok = await start();
      if (!ok) onError("Microphone is not available. Check your browser's permission.");
      return;
    }
    const audio = await stop();
    if (!audio) return;
    setBusy(true);
    try {
      const form = new FormData();
      form.append("audio", audio, audio.type.includes("mp4") ? "speech.m4a" : "speech.webm");
      const { text } = await api<{ text: string }>("/api/voice/stt", { method: "POST", body: form });
      if (text) onTranscript(text);
      else onError("Didn't catch that. Please try again.");
    } catch (err) {
      onError(err instanceof ApiError ? err.message : "Voice input failed.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <Button
      size="icon"
      variant={recording ? "primary" : "secondary"}
      aria-label={recording ? "Stop recording" : "Speak your question"}
      aria-pressed={recording}
      disabled={disabled || busy}
      onClick={toggle}
      className={cn(recording && "animate-pulse")}
    >
      {busy ? (
        <Spinner label="Transcribing" />
      ) : recording ? (
        <Square className="size-4" />
      ) : (
        <Mic className="size-[18px]" />
      )}
    </Button>
  );
}
