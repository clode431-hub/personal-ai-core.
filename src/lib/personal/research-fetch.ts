import { lookup } from "node:dns/promises";
import { isIP } from "node:net";
import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { authMiddleware } from "@/lib/auth/middleware";
import { extractPageText, validateResearchUrl } from "./research-page.ts";

const schema = z.object({ url: z.string().trim().min(8).max(2_000) });

function blockedAddress(address: string): boolean {
  const v = address.toLowerCase().split("%")[0];
  if (isIP(v) === 4) {
    const parts = v.split(".").map(Number);
    const [a, b] = parts;
    return a === 0 || a === 10 || a === 127 || a >= 224 ||
      (a === 169 && b === 254) || (a === 172 && b >= 16 && b <= 31) ||
      (a === 192 && b === 168) || (a === 100 && b >= 64 && b <= 127);
  }
  if (isIP(v) === 6) {
    return v === "::" || v === "::1" || /^f[cd]/.test(v) ||
      /^fe[89ab]/.test(v) || /^::ffff:(?:10\.|127\.|192\.168\.|169\.254\.)/.test(v);
  }
  return true;
}

async function assertPublicHost(url: URL): Promise<void> {
  const host = url.hostname.replace(/^\[|\]$/g, "");
  if (isIP(host)) {
    if (blockedAddress(host)) throw new Error("Запрос к локальному или специальному IP запрещён.");
    return;
  }
  const records = await lookup(host, { all: true, verbatim: true });
  if (!records.length || records.some((record) => blockedAddress(record.address))) {
    throw new Error("Домен разрешается в локальный или специальный IP; запрос отклонён.");
  }
}

/**
 * Authenticated page reader with DNS/IP checks, redirect-by-redirect validation,
 * bounded response size and HTML-only extraction. Page text is untrusted data.
 */
export const fetchResearchPage = createServerFn({ method: "POST" })
  .validator((input: unknown) => schema.parse(input))
  .middleware([authMiddleware])
  .handler(async ({ data }) => {
    let current = validateResearchUrl(data.url);
    if (!current) throw new Error("Разрешены только публичные HTTP(S) URL без credentials.");
    for (let redirects = 0; redirects <= 3; redirects++) {
      await assertPublicHost(current);
      const response = await fetch(current, {
        headers: { accept: "text/html,application/xhtml+xml;q=0.9" },
        signal: AbortSignal.timeout(12_000),
        redirect: "manual",
      });
      if ([301, 302, 303, 307, 308].includes(response.status)) {
        const location = response.headers.get("location");
        if (!location) throw new Error("Редирект без Location отклонён.");
        const next = validateResearchUrl(new URL(location, current).toString());
        if (!next) throw new Error("Небезопасный URL редиректа отклонён.");
        current = next;
        continue;
      }
      if (!response.ok) throw new Error(`Страница вернула HTTP ${response.status}.`);
      const type = (response.headers.get("content-type") ?? "").toLowerCase();
      if (!type.includes("text/html") && !type.includes("application/xhtml+xml")) {
        throw new Error("Поддерживаются только HTML/XHTML страницы; PDF и бинарные файлы пока не обрабатываются.");
      }
      const declared = Number(response.headers.get("content-length") ?? 0);
      if (declared > 2_000_000) throw new Error("Страница превышает лимит 2 МБ.");
      const raw = await response.text();
      if (raw.length > 2_000_000) throw new Error("Страница превышает лимит 2 МБ.");
      return extractPageText(raw, current.toString());
    }
    throw new Error("Превышен лимит перенаправлений.");
  });
