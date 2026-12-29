import assert from "node:assert/strict";
import { test } from "node:test";
import { readFile } from "node:fs/promises";

const source = await readFile(new URL("./stop.mjs", import.meta.url), "utf8");

test("stop disables local consent before attempting remote revocation", () => {
  assert.ok(source.indexOf("consent.enabled = false") < source.indexOf("await fetch("));
});
test("remote revocation requires both coordinator and worker token", () => {
  assert.match(source, /Both CCN_COORDINATOR_URL and CCN_WORKER_TOKEN are required/);
  assert.match(source, /base\.protocol !== "https:"/);
});
test("remote revocation requires explicit server confirmation", () => {
  assert.match(source, /result\.ok !== true \|\| result\.consentEnabled !== false/);
  assert.match(source, /Local participation remains disabled/);
});
