/**
 * Audio transcription endpoint for Personal AI Core.
 * Accepts audio upload and returns transcription via Whisper.
 */

import { createFileRoute } from "@tanstack/react-router";
import { writeFile, unlink } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { transcribeWithWhisper, isWhisperAvailable } from "@/lib/personal/whisper-local";

const MAX_AUDIO_BYTES = 10 * 1024 * 1024;

function jsonError(message: string, status: number): Response {
  return Response.json({ error: message }, { status });
}

export const Route = createFileRoute("/api/transcribe")({
  server: {
    handlers: {
      GET: async () => {
        const available = await isWhisperAvailable();
        return Response.json({ status: available ? "ok" : "unavailable", service: "transcribe" });
      },
      POST: async ({ request }: { request: Request }) => {
        if (!(await isWhisperAvailable())) {
          return jsonError("Whisper not available", 503);
        }
        
        const contentLength = Number(request.headers.get("content-length") ?? "0");
        if (contentLength > MAX_AUDIO_BYTES) {
          return jsonError("Audio too large", 413);
        }
        
        const audioData = await request.arrayBuffer();
        if (audioData.byteLength > MAX_AUDIO_BYTES) {
          return jsonError("Audio too large", 413);
        }
        
        const tempPath = join(tmpdir(), `audio_${Date.now()}.wav`);
        try {
          await writeFile(tempPath, Buffer.from(audioData));
          const result = await transcribeWithWhisper(tempPath);
          return Response.json({ text: result.text, language: result.language });
        } catch (err) {
          return jsonError("Transcription failed", 500);
        } finally {
          await unlink(tempPath).catch(() => {});
        }
      },
    },
  },
});
