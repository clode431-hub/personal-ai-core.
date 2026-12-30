/**
 * Offline audio transcription endpoint backed by a locally installed whisper.cpp.
 * Accepts bounded PCM WAV uploads only. No hosted transcription fallback exists.
 */
import { createFileRoute } from "@tanstack/react-router";
import { randomUUID } from "node:crypto";
import { writeFile, unlink } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { checkRateLimit } from "@/lib/personal/rate-limiter";
import { transcribeWithWhisper, isWhisperAvailable } from "@/lib/personal/whisper-local";

const MAX_AUDIO_BYTES = 10 * 1024 * 1024;
const MIN_AUDIO_BYTES = 44;

function jsonError(message: string, status: number): Response {
  return Response.json({ error: message }, { status, headers: { "cache-control": "no-store" } });
}

async function readBoundedAudio(request: Request): Promise<Buffer> {
  if (!request.body) throw new Error("Audio body is required");
  const reader = request.body.getReader();
  const chunks: Uint8Array[] = [];
  let total = 0;
  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      total += value.byteLength;
      if (total > MAX_AUDIO_BYTES) {
        await reader.cancel("audio size limit exceeded");
        throw new RangeError("Audio too large");
      }
      chunks.push(value);
    }
  } finally {
    reader.releaseLock();
  }
  return Buffer.concat(chunks.map((chunk) => Buffer.from(chunk)), total);
}

export const Route = createFileRoute("/api/transcribe")({
  server: {
    handlers: {
      GET: async () => {
        const available = await isWhisperAvailable();
        return Response.json(
          { status: available ? "ok" : "unavailable", service: "transcribe" },
          { headers: { "cache-control": "no-store" } },
        );
      },
      POST: async ({ request }: { request: Request }) => {
        const clientKey = request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || "unknown";
        const limit = checkRateLimit(`transcribe:${clientKey}`);
        if (!limit.allowed) return jsonError("Rate limit exceeded", 429);

        const contentType = request.headers.get("content-type")?.split(";")[0]?.trim().toLowerCase();
        if (contentType !== "audio/wav" && contentType !== "audio/x-wav") {
          return jsonError("Content-Type must be audio/wav", 415);
        }

        const contentLengthHeader = request.headers.get("content-length");
        if (contentLengthHeader !== null) {
          const contentLength = Number(contentLengthHeader);
          if (!Number.isSafeInteger(contentLength) || contentLength < MIN_AUDIO_BYTES) {
            return jsonError("Invalid audio content length", 400);
          }
          if (contentLength > MAX_AUDIO_BYTES) return jsonError("Audio too large", 413);
        }

        let audioData: Buffer;
        try {
          audioData = await readBoundedAudio(request);
        } catch (error) {
          return error instanceof RangeError
            ? jsonError("Audio too large", 413)
            : jsonError("Audio body could not be read", 400);
        }
        if (audioData.length < MIN_AUDIO_BYTES) return jsonError("Audio file is too small", 400);
        if (
          audioData.subarray(0, 4).toString("ascii") !== "RIFF" ||
          audioData.subarray(8, 12).toString("ascii") !== "WAVE"
        ) {
          return jsonError("Uploaded data is not a valid WAV container", 415);
        }
        if (!(await isWhisperAvailable())) return jsonError("Local Whisper model is not installed", 503);

        const tempPath = join(tmpdir(), `personal-ai-whisper-${randomUUID()}.wav`);
        try {
          await writeFile(tempPath, audioData, { flag: "wx", mode: 0o600 });
          const result = await transcribeWithWhisper(tempPath);
          return Response.json(
            { text: result.text, language: result.language, duration: result.duration },
            { headers: { "cache-control": "no-store" } },
          );
        } catch {
          return jsonError("Local transcription failed", 503);
        } finally {
          await unlink(tempPath).catch(() => undefined);
        }
      },
    },
  },
});
