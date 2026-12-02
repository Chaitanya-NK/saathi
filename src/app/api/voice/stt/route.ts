import { enforceLimit } from "@/server/cache/rate-limit";
import { AppError, badRequest } from "@/server/http/errors";
import { authedRoute, json } from "@/server/http/route";
import { speechToText } from "@/server/voice/voice-service";

export const maxDuration = 60;

/** ~2 minutes of compressed speech. */
const MAX_AUDIO_BYTES = 4 * 1024 * 1024;

export const POST = authedRoute(async ({ req, user }) => {
  const form = await req.formData();
  const audio = form.get("audio");
  if (!(audio instanceof File)) throw badRequest("Attach audio in the `audio` field.");
  if (audio.size === 0) throw badRequest("The recording is empty.");
  if (audio.size > MAX_AUDIO_BYTES) throw new AppError("PAYLOAD_TOO_LARGE", "Recordings must be under 2 minutes.");
  if (!audio.type.startsWith("audio/") && !audio.type.startsWith("video/webm")) {
    throw new AppError("UNSUPPORTED_MEDIA_TYPE", "Unsupported audio format.");
  }

  await enforceLimit("voice", user.id);
  const transcript = await speechToText(audio, audio.name || "speech.webm");
  return json(transcript);
});
