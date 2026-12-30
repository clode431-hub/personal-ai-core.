/**
 * API endpoint generator.
 * Creates simple REST endpoints for common operations.
 */

export type EndpointFile = { path: string; content: string };

export function generateApiEndpoint(name: string, method: "GET" | "POST" = "GET"): EndpointFile {
  const slug = name.toLowerCase().replace(/[^a-z0-9]+/g, "-").slice(0, 30) || "endpoint";
  return {
    path: `src/api/${slug}.ts`,
    content: `import type { Context } from "hono";

export async function ${method.toLowerCase()}${slug.charAt(0).toUpperCase() + slug.slice(1)}(c: Context) {
  const body = method === "POST" ? await c.req.json().catch(() => ({})) : {};
  return c.json({ ok: true, name: "${name}", method: "${method}", data: body });
}
`,
  };
}
