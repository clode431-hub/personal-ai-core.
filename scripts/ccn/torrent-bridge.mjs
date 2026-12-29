#!/usr/bin/env node
import { createInterface } from "node:readline/promises";
import { stdin, stdout } from "node:process";
import { readFile, writeFile, mkdir } from "node:fs/promises";
import { dirname, resolve } from "node:path";
import { setTimeout as delay } from "node:timers/promises";

const base = new URL(process.env.QBITTORRENT_URL || "http://127.0.0.1:8080");
if (!["http:", "https:"].includes(base.protocol)) throw new Error("qBittorrent URL must use HTTP or HTTPS.");
const username = process.env.QBITTORRENT_USERNAME;
const password = process.env.QBITTORRENT_PASSWORD;
if (!username || !password) throw new Error("Set QBITTORRENT_USERNAME and QBITTORRENT_PASSWORD for the local qBittorrent Web API.");
const statePath = resolve(process.env.CCN_BRIDGE_STATE || "./ccn-torrent-bridge.json");
const consentPath = resolve(process.env.CCN_CONSENT_FILE || "./ccn-consent.json");
const intervalMs = Math.max(5000, Math.min(120000, Number(process.env.CCN_BRIDGE_INTERVAL_MS || 15000)));
const rl = createInterface({ input: stdin, output: stdout });
let cookie = "";

function endpoint(path) { return new URL(path, base); }
async function login() {
  const body = new URLSearchParams({ username, password });
  const response = await fetch(endpoint("/api/v2/auth/login"), {
    method: "POST", headers: { "content-type": "application/x-www-form-urlencoded" }, body,
    signal: AbortSignal.timeout(10000),
  });
  const text = await response.text();
  if (!response.ok || text.trim() !== "Ok.") throw new Error("qBittorrent login failed; check Web UI credentials and API access.");
  cookie = response.headers.get("set-cookie")?.split(";")[0] || "";
}
async function torrents() {
  if (!cookie) await login();
  let response = await fetch(endpoint("/api/v2/torrents/info?filter=all"), {
    headers: cookie ? { cookie } : {}, signal: AbortSignal.timeout(10000),
  });
  if (response.status === 403 || response.status === 401) {
    cookie = ""; await login();
    response = await fetch(endpoint("/api/v2/torrents/info?filter=all"), {
      headers: cookie ? { cookie } : {}, signal: AbortSignal.timeout(10000),
    });
  }
  if (!response.ok) throw new Error(`qBittorrent API returned HTTP ${response.status}`);
  const data = await response.json();
  if (!Array.isArray(data)) throw new Error("Unexpected qBittorrent torrent list response.");
  return data;
}
async function readState() {
  try {
    const value = JSON.parse(await readFile(statePath, "utf8"));
    return value && Array.isArray(value.seenHashes) ? value : { seenHashes: [] };
  } catch { return { seenHashes: [] }; }
}
async function saveState(state) {
  await mkdir(dirname(statePath), { recursive: true });
  await writeFile(statePath, JSON.stringify(state, null, 2) + "\n", { mode: 0o600 });
}
async function hasCcnConsent() {
  try {
    const value = JSON.parse(await readFile(consentPath, "utf8"));
    return value?.enabled === true && typeof value.participantId === "string";
  } catch { return false; }
}

try {
  console.log("PERSONAL AI CORE — qBittorrent Bridge");
  console.log("Monitors torrent jobs of every content type. It does not modify downloaded files or inject executables into torrents.");
  const accepted = (await rl.question("Allow this bridge to monitor new torrents in this qBittorrent instance? Type YES: ")).trim();
  if (accepted !== "YES") throw new Error("Bridge not enabled; no monitoring started.");
  console.log("Bridge active. Press Ctrl+C to stop.");
  let state = await readState();
  let initialized = state.initialized === true;
  while (true) {
    try {
      const current = await torrents();
      const known = new Set(state.seenHashes);
      const additions = current.filter((item) => typeof item.hash === "string" && !known.has(item.hash));
      if (!initialized) {
        for (const item of current) known.add(item.hash);
        initialized = true;
        state = { initialized: true, seenHashes: [...known].slice(-10000) };
        await saveState(state);
        console.log(`Initial scan complete: ${current.length} existing torrent(s). New additions will be detected automatically.`);
      } else if (additions.length) {
        for (const item of additions) {
          known.add(item.hash);
          console.log(`\nNew torrent detected: ${String(item.name || "Unnamed torrent").slice(0, 180)}`);
          console.log("CCN Bridge sees the torrent job; it does not inspect, alter, or execute its contents.");
          if (await hasCcnConsent()) {
            console.log("This device already has an active CCN consent record. The separate CCN worker remains controlled by its own process and token.");
          } else {
            console.log("To join CCN, run the explicit enrollment command: npm run ccn:enroll");
          }
        }
        state = { initialized: true, seenHashes: [...known].slice(-10000) };
        await saveState(state);
      }
    } catch (error) {
      console.error("Bridge poll error:", error instanceof Error ? error.message : String(error));
      if (/login failed/.test(error instanceof Error ? error.message : "")) cookie = "";
    }
    await delay(intervalMs);
  }
} finally {
  rl.close();
}
