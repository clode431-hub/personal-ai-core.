import { spawn, type ChildProcessWithoutNullStreams } from "node:child_process";
import { createReadStream, readdirSync, statSync } from "node:fs";
import { join } from "node:path";
import type { Plugin } from "vite";
import { defineConfig } from "vite";
import { tanstackStart } from "@tanstack/react-start/plugin/vite";
import viteReact from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";
import { nitro } from "nitro/vite";
// @ts-expect-error JS plugin alongside the TS vite config
import { grokPwaPlugin } from "./scripts/grok-pwa-plugin.mjs";
// @ts-expect-error JS plugin alongside the TS vite config
import { appEnvPlugin } from "./scripts/app-env-plugin.mjs";
import { isMigrationFile } from "./scripts/migration-plan.mjs";

/** Serves the iPhone package and the full project zip as real downloads. */
function ipaDownloadPlugin(): Plugin {
  return {
    name: "ipa-download",
    apply: "serve",
    configureServer(server) {
      const files: Record<string, string> = {
        "/PERSONAL_AI.ipa": join(server.config.root, "PERSONAL_AI.ipa"),
        "/PERSONAL_AI_FULL.zip": join(server.config.root, "PERSONAL_AI_FULL.zip"),
      };
      server.middlewares.use((req, res, next) => {
        const path = (req.url ?? "").split("?")[0] ?? "";
        const name = path.startsWith("/") ? path.slice(path.lastIndexOf("/")) : "";
        const file = files[name];
        if (!file) return next();
        let size = 0;
        try {
          size = statSync(file).size;
        } catch {
          return next();
        }
        res.statusCode = 200;
        res.setHeader("Content-Type", "application/octet-stream");
        res.setHeader("Content-Disposition", `attachment; filename="${name.slice(1)}"`);
        res.setHeader("Content-Length", String(size));
        res.setHeader("X-Content-Type-Options", "nosniff");
        res.setHeader("Cache-Control", "no-store");
        createReadStream(file).pipe(res);
      });
    },
  };
}

/**
 * Dev-only human voice. Piper (Irina) stays in one process and answers
 * POST /api/voice with a wav. The phone plays that file through the speaker.
 */
function voicePlugin(): Plugin {
  return {
    name: "personal-voice",
    apply: "serve",
    configureServer(server) {
      const child = spawn("python3", ["-u", join(server.config.root, "scripts/voice_server.py")], {
        stdio: ["pipe", "pipe", "pipe"],
      }) as ChildProcessWithoutNullStreams;
      let ready = false;
      let buf = Buffer.alloc(0);
      const waiters: Array<(wav: Buffer) => void> = [];
      const jobs: Array<{ text: string; mood: string; resolve: (wav: Buffer) => void; reject: (err: Error) => void }> = [];
      let busy = false;

      const failAll = (err: Error) => {
        for (const job of jobs.splice(0)) job.reject(err);
        for (const waiter of waiters.splice(0)) waiter(Buffer.alloc(0));
      };

      const pump = () => {
        if (!ready || busy || !jobs.length || !child.stdin.writable) return;
        const job = jobs.shift();
        if (!job) return;
        busy = true;
        waiters.push((wav) => {
          busy = false;
          if (!wav.length) job.reject(new Error("empty voice"));
          else job.resolve(wav);
          pump();
        });
        child.stdin.write(`${JSON.stringify({ text: job.text, mood: job.mood })}\n`);
      };

      child.stdout.on("data", (chunk: Buffer) => {
        buf = Buffer.concat([buf, chunk]);
        if (!ready) {
          const nl = buf.indexOf(0x0a);
          if (nl < 0) return;
          if (!buf.subarray(0, nl).toString().includes("READY")) return;
          ready = true;
          buf = buf.subarray(nl + 1);
          pump();
        }
        while (true) {
          const nl = buf.indexOf(0x0a);
          if (nl < 0) break;
          const len = Number(buf.subarray(0, nl).toString());
          if (!Number.isFinite(len) || len < 0 || len > 8_000_000) {
            buf = buf.subarray(nl + 1);
            break;
          }
          if (buf.length < nl + 1 + len) break;
          const wav = buf.subarray(nl + 1, nl + 1 + len);
          buf = buf.subarray(nl + 1 + len);
          waiters.shift()?.(wav);
        }
      });
      child.stderr.on("data", (chunk: Buffer) => {
        const line = chunk.toString().trim();
        if (line) server.config.logger.warn(`[voice] ${line}`);
      });
      child.on("exit", () => failAll(new Error("voice process stopped")));

      const say = (text: string, mood: string) =>
        new Promise<Buffer>((resolve, reject) => {
          jobs.push({ text, mood, resolve, reject });
          pump();
        });

      server.middlewares.use("/api/voice", (req, res) => {
        if (req.method !== "POST") {
          res.statusCode = 405;
          res.end();
          return;
        }
        const chunks: Buffer[] = [];
        req.on("data", (chunk: Buffer) => chunks.push(chunk));
        req.on("end", () => {
          let text = "";
          let mood = "calm";
          try {
            const body = JSON.parse(Buffer.concat(chunks).toString()) as { text?: unknown; mood?: unknown };
            text = String(body.text ?? "");
            mood = String(body.mood ?? "calm");
          } catch {
            text = "";
          }
          text = text.replace(/\s+/g, " ").trim().slice(0, 400);
          if (!["calm", "warm", "joy", "sad", "firm"].includes(mood)) mood = "calm";
          if (!text) {
            res.statusCode = 400;
            res.end();
            return;
          }
          say(text, mood)
            .then((wav) => {
              res.setHeader("Content-Type", "audio/wav");
              res.setHeader("Cache-Control", "no-store");
              res.end(wav);
            })
            .catch(() => {
              res.statusCode = 500;
              res.end();
            });
        });
      });

      server.httpServer?.on("close", () => {
        child.kill();
      });
    },
  };
}

/** The files `src/lib/db.ts` globs — same directory, same non-recursive scope. */
function hasGlobbedMigrations(root: string): boolean {
  try {
    return readdirSync(join(root, "migrations")).some(isMigrationFile);
  } catch {
    return false;
  }
}

/**
 * Finish PGLite bootstrap during dev-server setup (before traffic). Vite awaits
 * async `configureServer` hooks. Production: `src/lib/db` kicks `ensureDbReady`
 * on import.
 *
 * Vite awaiting the hook puts this on time-to-first-render, so an app with no
 * migrations — no schema to apply — skips it entirely rather than paying for a
 * PGLite instance it never queries.
 */
function pgliteBootstrapPlugin(): Plugin {
  return {
    name: "app-builder:pglite-bootstrap",
    apply: "serve",
    async configureServer(server) {
      if (!hasGlobbedMigrations(server.config.root)) return;
      try {
        const mod = (await server.ssrLoadModule("/src/lib/db.ts")) as {
          ensureDbReady?: () => Promise<void>;
        };
        if (typeof mod.ensureDbReady === "function") {
          await mod.ensureDbReady();
        }
      } catch (err) {
        console.error("[app-builder] DB bootstrap failed:", err);
        throw err;
      }
    },
  };
}

/**
 * Live-preview OAuth popup — handled HERE so the agent never has to create a
 * `/auth/popup` route (and cannot break it by scaffolding a React page that
 * paints the full app shell in the popup).
 *
 * `signIn` (client.ts) opens `/auth/popup?providerId=…` in a top-level window.
 * This middleware runs before TanStack Start, calls `handleAuthPopupRequest`,
 * and returns the 302 / completion HTML. Deployed apps do not use the popup
 * (full-page OAuth redirect), so `apply: "serve"` is enough.
 */
function authPopupPlugin(): Plugin {
  return {
    name: "app-builder:auth-popup",
    apply: "serve",
    configureServer(server) {
      // Register immediately (not in a returned post-hook) so we run BEFORE
      // TanStack Start / the SPA HTML fallback. A model-authored
      // `src/routes/auth/popup.tsx` React page must never win this path.
      server.middlewares.use(async (req, res, next) => {
        try {
          const rawUrl = req.url ?? "";
          const pathOnly = rawUrl.split("?", 1)[0] ?? "";
          if (pathOnly !== "/auth/popup") {
            next();
            return;
          }
          if ((req.method ?? "GET").toUpperCase() !== "GET") {
            res.statusCode = 405;
            res.setHeader("content-type", "text/plain; charset=utf-8");
            res.end("Method Not Allowed");
            return;
          }

          const host = String(
            req.headers["x-forwarded-host"] ?? req.headers.host ?? "localhost:8080",
          );
          const proto = String(
            req.headers["x-forwarded-proto"] ??
              ((req.socket as { encrypted?: boolean } | undefined)?.encrypted ? "https" : "http"),
          );
          const requestHeaders = new Headers();
          for (const [key, value] of Object.entries(req.headers)) {
            if (value === undefined) continue;
            if (Array.isArray(value)) {
              for (const v of value) requestHeaders.append(key, v);
            } else {
              requestHeaders.set(key, value);
            }
          }
          // Ensure Host is the public preview host so Better Auth's dynamic
          // baseURL / redirect_uri match the popup origin.
          if (!requestHeaders.has("host")) requestHeaders.set("host", host);

          const request = new Request(`${proto}://${host}${rawUrl}`, {
            method: "GET",
            headers: requestHeaders,
          });

          const mod = (await server.ssrLoadModule("/src/lib/auth/popup.server.ts")) as {
            handleAuthPopupRequest: (req: Request) => Promise<Response>;
          };
          const response = await mod.handleAuthPopupRequest(request);

          res.statusCode = response.status;
          // Preserve multiple Set-Cookie headers (OAuth state + session).
          const setCookies =
            typeof response.headers.getSetCookie === "function"
              ? response.headers.getSetCookie()
              : [];
          response.headers.forEach((value, key) => {
            if (key.toLowerCase() === "set-cookie") return;
            res.setHeader(key, value);
          });
          for (const cookie of setCookies) {
            res.appendHeader("set-cookie", cookie);
          }
          const body = Buffer.from(await response.arrayBuffer());
          res.end(body);
        } catch (err) {
          console.error("[app-builder] /auth/popup handler failed:", err);
          if (!res.headersSent) {
            res.statusCode = 500;
            res.setHeader("content-type", "text/plain; charset=utf-8");
            res.end("auth popup failed");
          }
        }
      });
    },
  };
}

// `0.0.0.0:8080` is the live-preview contract — don't change host/port.
// The dev server starts once `src/router.tsx` and `src/routes/` exist — see
// AGENTS.md § "First scaffold".
export default defineConfig(({ command, isPreview }) => ({
  server: {
    host: "0.0.0.0",
    port: 8080,
    strictPort: true,
  },
  preview: {
    host: "0.0.0.0",
    port: 8081,
    strictPort: true,
    allowedHosts: true,
  },
  resolve: { tsconfigPaths: true },
  plugins: [
    ipaDownloadPlugin(),
    pgliteBootstrapPlugin(),
    voicePlugin(),
    // Before tanstackStart so /auth/popup never falls through to the SPA.
    authPopupPlugin(),
    // Dev-only /__app-env, read by scripts/check-auth-invariant.mjs.
    appEnvPlugin(),
    // PWA head + ?install=1 tutorial page; runs before Start/Nitro.
    grokPwaPlugin(),
    tailwindcss(),
    tanstackStart(),
    ...(command === "build" || isPreview
      ? [
          nitro({
            preset: "cloudflare-pages",
            // Auto-registers server/middleware/* (the PWA install page +
            // manifest + head-tag middleware). Nitro v3 defaults serverDir to
            // false, so removing this silently unwires /?install=1 on deploys.
            serverDir: "./server",
          }),
        ]
      : []),
    viteReact(),
  ],
}));
