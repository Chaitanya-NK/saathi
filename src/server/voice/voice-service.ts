import "server-only";

import { transcribe } from "ai";

import { groq } from "@/server/ai/models";
import { hashOf, keys } from "@/server/cache/keys";
import { getJson, setJson } from "@/server/cache/redis";
import { env } from "@/server/env";
import { AppError, upstreamUnavailable } from "@/server/http/errors";
import { logger } from "@/server/logger";

const SARVAM_BASE = "https://api.sarvam.ai";
const TTS_CACHE_TTL = 24 * 60 * 60;
/** Upstash values must stay small; longer clips are simply not cached. */
const TTS_CACHE_MAX_BYTES = 700_000;

export interface Transcript {
  text: string;
  language: string | null;
  engine: "sarvam" | "whisper";
}

class SarvamQuotaError extends Error {}

async function sarvamTranscribe(audio: Blob, filename: string): Promise<Transcript> {
  const key = env().SARVAM_API_KEY;
  if (!key) throw new SarvamQuotaError("Sarvam not configured");

  const form = new FormData();
  form.append("file", audio, filename);
  form.append("model", env().SARVAM_STT_MODEL);
  form.append("mode", "transcribe");
  form.append("language_code", "unknown");

  const res = await fetch(`${SARVAM_BASE}/speech-to-text`, {
    method: "POST",
    headers: { "api-subscription-key": key },
    body: form,
    signal: AbortSignal.timeout(30_000),
  });
  // 402 = credits exhausted, 429 = rate limited: both fall back to Whisper.
  if (res.status === 402 || res.status === 429 || res.status === 403) {
    throw new SarvamQuotaError(`Sarvam STT unavailable (${res.status})`);
  }
  if (!res.ok) throw new Error(`Sarvam STT failed with ${res.status}`);
  const body = (await res.json()) as { transcript?: string; language_code?: string | null };
  return { text: (body.transcript ?? "").trim(), language: body.language_code ?? null, engine: "sarvam" };
}

async function whisperTranscribe(audio: Blob): Promise<Transcript> {
  const result = await transcribe({
    model: groq().transcription("whisper-large-v3-turbo"),
    audio: new Uint8Array(await audio.arrayBuffer()),
    maxRetries: 1,
  });
  return { text: result.text.trim(), language: result.language ?? null, engine: "whisper" };
}

/** Sarvam first (best for Indian languages and code-mixed speech), Groq Whisper as fallback. */
export async function speechToText(audio: Blob, filename = "audio.webm"): Promise<Transcript> {
  try {
    return await sarvamTranscribe(audio, filename);
  } catch (err) {
    logger.info("falling back to whisper for STT", { reason: err instanceof Error ? err.message : String(err) });
    try {
      return await whisperTranscribe(audio);
    } catch (fallbackErr) {
      throw upstreamUnavailable("Speech recognition", fallbackErr);
    }
  }
}

export interface Speech {
  audioBase64: string;
  mimeType: string;
}

/** Text to speech with Sarvam Bulbul. Cached by text + voice so a reply is never synthesised twice. */
export async function textToSpeech(text: string, language: string): Promise<Speech> {
  const e = env();
  if (!e.SARVAM_API_KEY) {
    throw new AppError("UPSTREAM_UNAVAILABLE", "Read-aloud is not configured.");
  }
  const cacheKey = keys.tts(hashOf(text, language, e.SARVAM_TTS_MODEL, e.SARVAM_TTS_SPEAKER));
  const hit = await getJson<Speech>(cacheKey);
  if (hit) return hit;

  const res = await fetch(`${SARVAM_BASE}/text-to-speech`, {
    method: "POST",
    headers: { "api-subscription-key": e.SARVAM_API_KEY, "content-type": "application/json" },
    body: JSON.stringify({
      text,
      language_code: language,
      model: e.SARVAM_TTS_MODEL,
      speaker: e.SARVAM_TTS_SPEAKER,
      speech_sample_rate: 24000,
      output_audio_codec: "opus",
    }),
    signal: AbortSignal.timeout(30_000),
  });
  if (res.status === 402 || res.status === 429) {
    throw new AppError("UPSTREAM_UNAVAILABLE", "Read-aloud is unavailable right now (voice credits used up).");
  }
  if (!res.ok) throw upstreamUnavailable("Read-aloud", new Error(`Sarvam TTS ${res.status}: ${await res.text()}`));

  const body = (await res.json()) as { audios?: string[] };
  const audioBase64 = body.audios?.[0];
  if (!audioBase64) throw upstreamUnavailable("Read-aloud");

  const speech: Speech = { audioBase64, mimeType: "audio/ogg" };
  if (audioBase64.length * 0.75 <= TTS_CACHE_MAX_BYTES) await setJson(cacheKey, speech, TTS_CACHE_TTL);
  return speech;
}
