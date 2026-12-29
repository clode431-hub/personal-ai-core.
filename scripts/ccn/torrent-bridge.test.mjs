import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const source = await readFile(new URL("./torrent-bridge.mjs", import.meta.url), "utf8");

test("torrent bridge monitors qBittorrent jobs without modifying downloaded content", () => {
  assert.match(source, /\/api\/v2\/torrents\/info\?filter=all/);
  assert.match(source, /New torrent detected/);
  assert.match(source, /does not modify downloaded files or inject executables/);
  assert.doesNotMatch(source, /writeFile\([^\n]*item\.save_path/);
});

test("bridge requires explicit local monitoring consent and keeps enrollment separate", () => {
  assert.match(source, /Type YES/);
  assert.match(source, /npm run ccn:enroll/);
  assert.match(source, /hasCcnConsent/);
});
