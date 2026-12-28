import assert from "node:assert/strict";
import { test } from "node:test";
import { extractPageText, validateResearchUrl } from "./research-page.ts";

test("rejects unsafe and non-web research URLs", () => {
  for (const url of ["file:///etc/passwd", "javascript:alert(1)", "http://localhost/x", "http://127.0.0.1/x", "http://192.168.1.1/", "http://user:pass@example.org/"]) {
    assert.equal(validateResearchUrl(url), null, url);
  }
  assert.equal(validateResearchUrl("https://example.org/a")?.hostname, "example.org");
});

test("extracts bounded readable page text without script or navigation content", () => {
  const page = extractPageText("<html><title>A &amp; B</title><nav>menu</nav><script>secret()</script><main><h1>Hello</h1><p>Useful &lt;text&gt;.</p></main></html>", "https://example.org/a");
  assert.equal(page.title, "A & B");
  assert.match(page.text, /Hello/);
  assert.match(page.text, /Useful <text>/);
  assert.doesNotMatch(page.text, /secret|menu/);
  assert.equal(page.truncated, false);
});

test("marks oversized pages as truncated", () => {
  const page = extractPageText("x".repeat(2_000_001), "https://example.org/");
  assert.equal(page.truncated, true);
  assert.ok(page.text.length <= 24_000);
});
