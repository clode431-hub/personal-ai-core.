import assert from "node:assert/strict";
import { test } from "node:test";
import { generateSchema } from "./schema-generator.ts";

test("generates a deterministic SQLite schema with safe identifiers", () => {
  const result = generateSchema("User Profiles");
  assert.equal(result.path, "schema/user_profiles.sql");
  assert.match(result.content, /"id" TEXT PRIMARY KEY/);
  assert.match(result.content, /"created_at" TEXT NOT NULL DEFAULT/);
});

test("normalizes unsafe table-name characters and quotes identifiers", () => {
  const result = generateSchema("users; DROP TABLE accounts;");
  assert.equal(result.path, "schema/users_drop_table_accounts.sql");
  assert.doesNotMatch(result.content, /DROP TABLE/);
});

test("rejects unsafe and duplicate field names", () => {
  assert.throws(() => generateSchema("users", ["id", "name; DROP TABLE users"]), /Invalid schema field/);
  assert.throws(() => generateSchema("users", ["id", "id"]), /unique/);
});

test("enforces field-count limits", () => {
  assert.throws(() => generateSchema("users", []), /between 1 and 32/);
  assert.throws(() => generateSchema("users", Array.from({ length: 33 }, (_, i) => `field_${i}`)), /between 1 and 32/);
});
