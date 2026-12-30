import { createFileRoute } from "@tanstack/react-router";
import { checkRateLimit } from "@/lib/personal/rate-limiter";
import { spawn } from "node:child_process";
import { readBoundedBody } from "@/lib/personal/bounded-response";

const MAX_TEXT_CHARS = 400;
const MAX_AUDIO_BYTES = 8 * 1024 * 1024;
const MAX_REQUEST_BYTES = 16_384;
const TIMEOUT_MS = 30_000;
const MOODS = new Set(["calm", "warm", "joy", "sad", "firm"]);

function jsonError(message: string, status: number): Response {
  return Response.json({ error: message }, { status });
}

export const Route = createFileRoute("/api/voice")({
  server: {
    handlers: {
      HEAD: async () => new Response(null, { status: 204 }),
      GET: async () => {
        // Health check
        return Response.json({ status: "ok", service: "voice" });
      },
      POST: async ({ request }: { request: Request }) => {
        const ip = request.headers.get("x-forwarded-for") ?? "unknown";
        const limit = checkRateLimit(`voice:${ip}`);
        if (!limit.allowed) {
          return jsonError("Rate limit exceeded", 429);
        }
        const contentLength = Number(request.headers.get("content-length") ?? "0");
        if (Number.isFinite(contentLength) && contentLength > MAX_REQUEST_BYTES) {
          return jsonError("Request is too large", 413);
        }

        let rawBody: string;
        try {
          const headers = new Headers();
          const declaredLength = request.headers.get("content-length");
          if (declaredLength) headers.set("content-length", declaredLength);
          rawBody = await readBoundedBody(new Response(request.body, { headers }), MAX_REQUEST_BYTES);
        } catch {
          return jsonError("Request is too large or could not be read", 413);
        }
        let body: unknown;
        try {
          body = JSON.parse(rawBody);
        } catch {
          return jsonError("Expected a valid JSON object", 400);
        }
        if (!body || typeof body !== "object" || Array.isArray(body)) {
          return jsonError("Expected a JSON object", 400);
        }

        const input = body as { text?: unknown; mood?: unknown };
        if (typeof input.text !== "string") return jsonError("Text is required", 400);
        const text = input.text.trim();
        if (!text || text.length > MAX_TEXT_CHARS) {
          return jsonError(`Text must contain 1–${MAX_TEXT_CHARS} characters`, 400);
        }
        const mood = typeof input.mood === "string" && MOODS.has(input.mood)
          ? input.mood
          : "calm";

        return new Promise<Response>((resolve) => {
          let settled = false;
          let sent = false;
          let stdout = Buffer.alloc(0);
          let stderr = "";
          const python = process.env.PIPER_PYTHON?.trim() || "python3";
          const child = spawn(python, ["-u", "scripts/voice_server.py"], {
            stdio: ["pipe", "pipe", "pipe"],
            windowsHide: true,
            env: {
              ...process.env,
              ...(process.env.PIPER_VOICE ? { PIPER_VOICE: process.env.PIPER_VOICE } : {}),
            },
          });

          const finish = (response: Response) => {
            if (settled) return;
            settled = true;
            clearTimeout(timer);
            resolve(response);
          };

          const timer = setTimeout(() => {
            child.kill("SIGKILL");
            finish(jsonError("Voice synthesis timed out", 504));
          }, TIMEOUT_MS);

          child.stdout.on("data", (chunk: Buffer) => {
            if (settled) return;
            stdout = Buffer.concat([stdout, chunk]);
            if (stdout.length > MAX_AUDIO_BYTES + 64) {
              child.kill("SIGKILL");
              finish(jsonError("Generated audio exceeded the size limit", 502));
              return;
            }

            if (!sent) {
              const readyEnd = stdout.indexOf(10);
              if (readyEnd < 0) return;
              const ready = stdout.subarray(0, readyEnd).toString("utf8").trim();
              if (ready !== "READY") {
                child.kill("SIGKILL");
                finish(jsonError("Voice engine failed to initialize", 503));
                return;
              }
              sent = true;
              stdout = stdout.subarray(readyEnd + 1);
              child.stdin.end(JSON.stringify({ text, mood }) + "\n");
            }
          });

          child.stderr.on("data", (chunk: Buffer) => {
            stderr = (stderr + chunk.toString("utf8")).slice(-4_000);
          });

          child.stdin.on("error", () => {
            if (!settled) finish(jsonError("Voice engine input failed", 503));
          });
          child.on("error", () => finish(jsonError("Voice engine could not start", 503)));
          child.on("close", (code) => {
            if (settled) return;
            if (code !== 0 || !sent) {
              finish(jsonError(
                stderr.includes("No module named") ? "Voice engine is not installed" : "Voice engine unavailable",
                503,
              ));
              return;
            }

            const headerEnd = stdout.indexOf(10);
            if (headerEnd < 0) {
              finish(jsonError("Voice engine returned an invalid audio response", 502));
              return;
            }
            const lengthText = stdout.subarray(0, headerEnd).toString("ascii").trim();
            if (!/^\d+$/.test(lengthText)) {
              finish(jsonError("Voice engine returned an invalid audio length", 502));
              return;
            }
            const expected = Number(lengthText);
            const audio = stdout.subarray(headerEnd + 1);
            if (
              expected < 44 ||
              expected > MAX_AUDIO_BYTES ||
              audio.length !== expected ||
              audio.subarray(0, 4).toString("ascii") !== "RIFF" ||
              audio.subarray(8, 12).toString("ascii") !== "WAVE"
            ) {
              finish(jsonError("Voice engine returned incomplete or invalid WAV audio", 502));
              return;
            }
            finish(new Response(audio, {
              status: 200,
              headers: {
                "content-type": "audio/wav",
                "content-length": String(audio.length),
                "cache-control": "no-store",
                "x-content-type-options": "nosniff",
              },
            }));
          });
        });
      },
    },
  },
});
