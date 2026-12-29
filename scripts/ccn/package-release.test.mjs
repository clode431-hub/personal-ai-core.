import assert from "node:assert/strict";
import { test } from "node:test";
import { readFile } from "node:fs/promises";

const pack = await readFile(new URL("./package-release.sh", import.meta.url), "utf8");
const terms = await readFile(new URL("../../docs/CCN_PARTICIPANT_TERMS.md", import.meta.url), "utf8");
const workflow = await readFile(new URL("../../.github/workflows/ccn-release.yml", import.meta.url), "utf8");

test("Companion package contains only the opt-in worker, enrollment and stop clients", () => {
  for (const file of ["worker.mjs", "enroll.mjs", "stop.mjs"]) assert.ok(pack.includes(file));
  assert.match(pack, /CCN_PARTICIPANT_TERMS\.md/);
  assert.match(pack, /CCN_COMPANION_README\.md/);
  assert.doesNotMatch(pack, /coordinator\.mjs/);
});
test("packaging does not install or start the worker", () => {
  assert.doesNotMatch(pack, /systemctl|launchctl|schtasks|npm run worker|ccn:worker/);
});
test("participant terms require explicit opt-in and disclose prototype limits", () => {
  assert.match(terms, /explicitly agrees/);
  assert.match(terms, /does not enforce a strict 5% CPU/);
  assert.match(terms, /Downloading this package alone does not enroll/);
});
test("release workflow creates a torrent and publishes a prerelease with checksum", () => {
  assert.match(workflow, /mktorrent/);
  assert.match(workflow, /-w "https:\/\/github\.com\/clode431-hub\/personal-ai-core\./);
  assert.match(workflow, /sha256sum/);
  assert.match(workflow, /--prerelease/);
  assert.match(pack, /safe semantic version/);
});
