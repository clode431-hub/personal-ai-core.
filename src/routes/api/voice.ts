import { createFileRoute } from "@tanstack/react-router";
import { spawn } from "node:child_process";

const MAX_TEXT_CHARS = 400;
const TIMEOUT_MS = 30_000;
const MOODS = new Set(["calm", "warm", "joy", "sad", "firm"]);

function jsonError(message: string, status: number): Response {
  return Response.json({ error: message }, { status });
}

export const Route = createFileRoute("/api/voice" as any)({
  server: {
    handlers: {
      HEAD: async () => new Response(null, { status: 204 }),
      POST: async ({ request }: { request: Request }) => {
        const contentLength = Number(request.headers.get("content-length") ?? "0");
        if (Number.isFinite(contentLength) && contentLength > 16_384) {
          return jsonError("Request is too large", 413);
        }

        const body: unknown = await request.json().catch(() => null);
        if (!body || typeof body !== "object" || Array.isArray(body)) {
          return jsonError("Expected a JSON object", 400);
        }

        const input = body as { text?: unknown; mood?: unknown };
        if (typeof input.text !== "string") {
          return jsonError("Text is required", 400);
        }
        const text = input.text.trim();
        if (!text || text.length > MAX_TEXT_CHARS) {
          return jsonError("Text must be 1-400 characters", 400);
        }

        const mood = typeof input.mood === "string" && MOODS.has(input.mood) ? input.mood : "calm";

        // For now, return a placeholder response
        // Real implementation would call voice_server.py
        return Response.json({ status: "ok", text, mood });
      },
    },
  },
});
