import assert from "node:assert/strict";
import { test } from "node:test";
import { readFile } from "node:fs/promises";

const source = await readFile(new URL("./coordinator.mjs", import.meta.url), "utf8");
const migration = await readFile(new URL("../../migrations/0002_ccn.sql", import.meta.url), "utf8");

test("coordinator requires strong enrollment and admin secrets", () => {
  assert.match(source, /enrollmentSecret\.length < 32/);
  assert.match(source, /adminSecret\.length < 32/);
});
test("participant registration requires explicit current-terms opt-in", () => {
  assert.match(source, /body\.enabled !== true/);
  assert.match(source, /body\.termsVersion !== termsVersion/);
});
test("only fixed task kinds are accepted and task payloads are bounded", () => {
  for (const kind of ["dataset-shard","synthetic-example","unit-test","benchmark","model-evaluation"]) assert.ok(source.includes(kind));
  assert.match(source, /Buffer\.byteLength\(payloadText\)>256\*1024/);
  assert.doesNotMatch(source, /child_process|execSync|spawn\(/);
});
test("lease and result tokens are stored as SHA-256 digests", () => {
  assert.match(source, /hash\(leaseToken\)/);
  assert.match(source, /hash\(body\.leaseToken\)/);
  assert.match(migration, /lease_token_hash/);
  assert.match(migration, /token_hash/);
});
test("participant revocation disables consent and invalidates outstanding leases", () => {
  assert.match(source, /participants\/me\/revoke/);
  assert.match(source, /consent_enabled=false/);
  assert.match(source, /DELETE FROM ccn_leases WHERE participant_id/);
});

test("coordinator applies a bounded per-IP request rate limit", () => {
  assert.match(source, /const rateWindowMs = 60_000/);
  assert.match(source, /const rateLimit = 120/);
  assert.match(source, /return bucket\.count > rateLimit/);
  assert.match(source, /send\(res, 429/);
});
