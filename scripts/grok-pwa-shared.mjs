/** Stub for PWA shared helpers. */

export function acceptsHtml(accept) {
  return !accept || accept.includes("text/html") || accept.includes("*/*");
}

export function createHeadInjector(_opts) {
  return {
    push(chunk) { return [chunk]; },
    flush() { return []; },
  };
}

export function isDocumentPath(path) {
  return path === "/" || !path.includes(".");
}

export function isInstallQuery(url) {
  return url.includes("install=1");
}

export function renderInstallPageHtml(template, _opts) {
  return template || "<!doctype html><title>Install</title><p>Install page</p>";
}

export function renderWebManifest(_host) {
  return JSON.stringify({
    name: "Personal AI",
    short_name: "AI",
    start_url: "/",
    display: "standalone",
  });
}
