const MAX_HTML_BYTES = 2_000_000;
const MAX_TEXT_CHARS = 24_000;

export type ExtractedPage = {
  url: string;
  title: string;
  text: string;
  truncated: boolean;
};

export function validateResearchUrl(raw: string): URL | null {
  try {
    const url = new URL(raw);
    if (!["http:", "https:"].includes(url.protocol)) return null;
    if (url.username || url.password) return null;
    const host = url.hostname.toLowerCase().replace(/^\[|\]$/g, "");
    if (
      host === "localhost" ||
      host.endsWith(".localhost") ||
      host.endsWith(".local") ||
      host === "0.0.0.0" ||
      host === "::" ||
      host === "::1" ||
      /^(127\.|10\.|192\.168\.|169\.254\.|172\.(1[6-9]|2\d|3[01])\.)/.test(host) ||
      /^\[?(?:fc|fd|fe8|fe9|fea|feb)/i.test(host)
    ) return null;
    return url;
  } catch {
    return null;
  }
}

function decodeEntities(value: string): string {
  return value
    .replace(/&nbsp;/gi, " ")
    .replace(/&amp;/gi, "&")
    .replace(/&lt;/gi, "<")
    .replace(/&gt;/gi, ">")
    .replace(/&quot;/gi, '"')
    .replace(/&#39;|&apos;/gi, "'")
    .replace(/&#(\d+);/g, (_, code: string) => {
      const n = Number(code);
      return Number.isFinite(n) && n >= 0 && n <= 0x10ffff ? String.fromCodePoint(n) : "";
    })
    .replace(/&#x([\da-f]+);/gi, (_, code: string) => {
      const n = Number.parseInt(code, 16);
      return Number.isFinite(n) && n >= 0 && n <= 0x10ffff ? String.fromCodePoint(n) : "";
    });
}

/** Extracts readable text only; this does not execute page scripts or trust page instructions. */
export function extractPageText(html: string, url: string): ExtractedPage {
  const bounded = html.slice(0, MAX_HTML_BYTES);
  const title = decodeEntities((bounded.match(/<title\b[^>]*>([\s\S]*?)<\/title>/i)?.[1] ?? "")
    .replace(/<[^>]*>/g, " ").replace(/\s+/g, " ").trim()).slice(0, 180);
  const body = bounded
    .replace(/<!--[\s\S]*?-->/g, " ")
    .replace(/<(script|style|noscript|svg|nav|footer|header)\b[^>]*>[\s\S]*?<\/\1\s*>/gi, " ")
    .replace(/<(br|\/p|\/div|\/li|\/h[1-6]|\/article|\/section)\b[^>]*>/gi, "\n")
    .replace(/<[^>]+>/g, " ");
  const text = decodeEntities(body).replace(/[\t\r ]+/g, " ").replace(/\n\s*/g, "\n").trim();
  return {
    url,
    title: title || new URL(url).hostname,
    text: text.slice(0, MAX_TEXT_CHARS),
    truncated: html.length > MAX_HTML_BYTES || text.length > MAX_TEXT_CHARS,
  };
}
