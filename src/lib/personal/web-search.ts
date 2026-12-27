import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { authMiddleware } from "@/lib/auth/middleware";
import { env } from "@/lib/env.server";
import { parseSearchPayload, type SearchHit } from "@/lib/ultra/web";

const requestSchema = z.object({
  query: z.string().trim().min(2).max(300),
  limit: z.number().int().min(1).max(10).default(6),
});

function searchEndpoint(): URL {
  const configured = env("SEARCH_URL");
  if (!configured) {
    throw new Error("Веб-поиск не настроен: укажите SEARCH_URL для SearXNG.");
  }
  let base: URL;
  try {
    base = new URL(configured);
  } catch {
    throw new Error("SEARCH_URL должен быть корректным абсолютным URL.");
  }
  if ((base.protocol !== "http:" && base.protocol !== "https:") || base.username || base.password) {
    throw new Error("SEARCH_URL должен использовать HTTP(S) без встроенных учётных данных.");
  }
  if (!base.pathname || base.pathname === "/") base.pathname = "/search";
  base.searchParams.set("format", "json");
  return base;
}

function normalizeSearxPayload(payload: unknown): SearchHit[] {
  if (!payload || typeof payload !== "object") return [];
  const results = (payload as { results?: unknown }).results;
  if (!Array.isArray(results)) return [];
  return parseSearchPayload({
    results: results.map((item) => {
      if (!item || typeof item !== "object") return {};
      const row = item as { title?: unknown; url?: unknown; content?: unknown; snippet?: unknown };
      return {
        title: row.title,
        url: row.url,
        snippet: typeof row.content === "string" ? row.content : row.snippet,
      };
    }),
  });
}

/** Authenticated server-side web search through a privately configured SearXNG instance. */
export const searchWeb = createServerFn({ method: "POST" })
  .validator((input: unknown) => requestSchema.parse(input))
  .middleware([authMiddleware])
  .handler(async ({ data }): Promise<{ query: string; results: SearchHit[] }> => {
    const endpoint = searchEndpoint();
    endpoint.searchParams.set("q", data.query);
    const response = await fetch(endpoint, {
      headers: { accept: "application/json" },
      signal: AbortSignal.timeout(20_000),
      redirect: "error",
    });
    if (!response.ok) throw new Error(`Поиск вернул HTTP ${response.status}.`);
    const contentType = response.headers.get("content-type") ?? "";
    if (!contentType.toLowerCase().includes("application/json")) {
      throw new Error("Поисковый сервер вернул ответ не в JSON.");
    }
    const raw = await response.text();
    if (raw.length > 2_000_000) throw new Error("Ответ поискового сервера слишком большой.");
    let payload: unknown;
    try {
      payload = JSON.parse(raw);
    } catch {
      throw new Error("Поисковый сервер вернул повреждённый JSON.");
    }
    return { query: data.query, results: normalizeSearxPayload(payload).slice(0, data.limit) };
  });
