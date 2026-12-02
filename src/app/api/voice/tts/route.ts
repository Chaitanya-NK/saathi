import { ttsRequestSchema } from "@/lib/api-schemas";
import { enforceLimit } from "@/server/cache/rate-limit";
import { authedRoute, parseJson } from "@/server/http/route";
import { textToSpeech } from "@/server/voice/voice-service";

export const maxDuration = 60;

export const POST = authedRoute(async ({ req, user }) => {
  const { text, language } = await parseJson(req, ttsRequestSchema);
  await enforceLimit("voice", user.id);
  const speech = await textToSpeech(text, language);
  const audio = Buffer.from(speech.audioBase64, "base64");
  return new Response(audio, {
    headers: {
      "content-type": speech.mimeType,
      "content-length": String(audio.byteLength),
      "cache-control": "private, max-age=86400",
    },
  });
});
