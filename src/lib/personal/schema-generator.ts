/**
 * Database schema generator.
 * Creates simple SQL schemas for common use cases.
 */

export type SchemaFile = { path: string; content: string };

export function generateSchema(name: string, fields: string[] = ["id", "name", "created_at"]): SchemaFile {
  const table = name.toLowerCase().replace(/[^a-z0-9]+/g, "_").slice(0, 30) || "items";
  const cols = fields.map(f => {
    if (f === "id") return "  id TEXT PRIMARY KEY";
    if (f === "created_at") return "  created_at TEXT DEFAULT (datetime('now'))";
    return `  ${f} TEXT`;
  }).join(",\n");
  return {
    path: `schema/${table}.sql`,
    content: `CREATE TABLE IF NOT EXISTS ${table} (\n${cols}\n);\n`,
  };
}
