import assert from "node:assert/strict";
import { afterEach, test } from "node:test";
import { gateIdentityEnabled } from "./gate-identity.server.ts";

const keys = ["VERCEL", "GROK_PROJECT_ID", "VITE_AUTH_ENABLED"] as const;
const original = new Map(keys.map((key) => [key, process.env[key]]));

afterEach(() => {
  for (const key of keys) {
    const value = original.get(key);
    if (value === undefined) delete process.env[key];
    else process.env[key] = value;
  }
});

test("standalone Vercel does not require the unrelated Grok Gate identity", () => {
  process.env.VERCEL = "1";
  delete process.env.GROK_PROJECT_ID;
  process.env.VITE_AUTH_ENABLED = "true";
  assert.equal(gateIdentityEnabled(), false);
});

test("Grok-hosted deployments continue to require the platform identity", () => {
  process.env.VERCEL = "1";
  process.env.GROK_PROJECT_ID = "project-123";
  process.env.VITE_AUTH_ENABLED = "true";
  assert.equal(gateIdentityEnabled(), true);
});

test("non-Vercel previews retain the existing default gate behavior", () => {
  delete process.env.VERCEL;
  delete process.env.GROK_PROJECT_ID;
  delete process.env.VITE_AUTH_ENABLED;
  assert.equal(gateIdentityEnabled(), true);
});

test("non-Vercel local mode can explicitly disable the platform gate", () => {
  delete process.env.VERCEL;
  delete process.env.GROK_PROJECT_ID;
  process.env.VITE_AUTH_ENABLED = "false";
  assert.equal(gateIdentityEnabled(), false);
});
