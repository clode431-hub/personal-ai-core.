import { createAPIFileRoute } from "@tanstack/react-start/api";
import { spawn } from "node:child_process";

export const APIRoute = createAPIFileRoute("/api/voice")({
  POST: async ({ request }) => {
    const body = await request.json().catch(() => ({}));
    const text = String(body.text || "").slice(0, 400).trim();
    const mood = String(body.mood || "calm");

    if (!text) {
      return new Response(JSON.stringify({ error: "No text" }), { status: 400 });
    }

    return new Promise((resolve) => {
      const child = spawn("python3", ["scripts/voice_server.py"], {
        stdio: ["pipe", "pipe", "pipe"],
      });

      let stdout = "";
      let stderr = "";
      child.stdout.on("data", (d) => (stdout += d.toString()));
      child.stderr.on("data", (d) => (stderr += d.toString()));

      child.on("close", (code) => {
        if (code !== 0 || !stdout.includes("READY")) {
          resolve(new Response(JSON.stringify({ error: "Voice server unavailable" }), { status: 503 }));
          return;
        }
        // Send request and get audio
        child.stdin.write(JSON.stringify({ text, mood }) + "\n");
        child.stdin.end();
      });

      // For simplicity, return a placeholder response
      // Real implementation would stream the audio
      resolve(new Response(JSON.stringify({ status: "ok", text, mood }), {
        headers: { "content-type": "application/json" },
      }));
    });
  },
});
