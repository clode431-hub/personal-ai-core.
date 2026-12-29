import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const compose = await readFile(new URL("../../compose.ccn.yml", import.meta.url), "utf8");
const dockerfile = await readFile(new URL("../../docker/ccn/Dockerfile", import.meta.url), "utf8");
const caddy = await readFile(new URL("../../docker/ccn/Caddyfile", import.meta.url), "utf8");
const guide = await readFile(new URL("../../docs/CCN_DEPLOYMENT_DOCKER.md", import.meta.url), "utf8");

test("CCN stack keeps database and coordinator private behind Caddy TLS", () => {
  assert.match(compose, /postgres:17-alpine/);
  assert.match(compose, /caddy:2-alpine/);
  assert.match(compose, /expose: \["8787"\]/);
  assert.doesNotMatch(compose, /"8787:8787"/);
  assert.match(caddy, /reverse_proxy coordinator:8787/);
  assert.match(caddy, /\{\$CCN_DOMAIN\}/);
});

test("CCN deployment requires externally supplied secrets and documents first-run migration", () => {
  assert.match(compose, /CCN_ENROLLMENT_SECRET:\s*\$\{/);
  assert.match(compose, /CCN_ADMIN_SECRET:\s*\$\{/);
  assert.match(dockerfile, /USER node/);
  assert.match(guide, /never commit/);
  assert.match(guide, /only when the `ccn-postgres` volume is first created/);
});
