/**
 * Database schema generator.
 * Creates safe, deterministic SQLite schema files.
 */

export type SchemaFile = { path: string; content: string };

const IDENTIFIER = /^[A-Za-z_][A-Za-z0-9_]{0,62}$/;

function normalizeIdentifier(value: string, fallback: string): string {
  const normalized = value.trim().toLowerCase().replace(/[^a-z0-9_]+/g, "_").replace(/^_+|_+$/g, "").slice(0, 30);
  return IDENTIFIER.test(normalized) ? normalized : fallback;
}

export function generateSchema(name: string, fields: string[] = ["id", "name", "created_at"]): SchemaFile {
  if (!Array.isArray(fields) || fields.length < 1 || fields.length > 32) {
    throw new RangeError("Schema must contain between 1 and 32 fields.");
  }
  const table = normalizeIdentifier(name, "items");
  const normalizedFields = fields.map((field) => {
    if (typeof field !== "string") throw new TypeError("Schema field names must be strings.");
    const trimmed = field.trim();
    if (!IDENTIFIER.test(trimmed)) throw new TypeError("Invalid schema field name.");
    return normalizeIdentifier(trimmed, "");
  });
  if (new Set(normalizedFields).size !== normalizedFields.length) {
    throw new TypeError("Schema field names must be unique.");
  }
  const columns = normalizedFields.map((field) => {
    const identifier = `"${field}"`;
    if (field === "id") return `  ${identifier} TEXT PRIMARY KEY`;
    if (field === "created_at") return `  ${identifier} TEXT NOT NULL DEFAULT (datetime('now'))`;
    return `  ${identifier} TEXT`;
  });
  return {
    path: `schema/${table}.sql`,
    content: `CREATE TABLE IF NOT EXISTS "${table}" (\n${columns.join(",\n")}\n);\n`,
  };
}
