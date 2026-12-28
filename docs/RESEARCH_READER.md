# Web research page reader

The authenticated `fetchResearchPage` server function accepts one URL and returns bounded extracted HTML text. It rejects non-HTTP(S) URLs, embedded credentials, localhost/private/special IP literals, domains whose DNS preflight includes private/special addresses, non-HTML content, oversized bodies and unsafe redirect targets.

## Important deployment security boundary

The DNS check is a preflight check, not a DNS-pinning transport. A hostname can theoretically change its DNS answer between validation and the HTTP client's own resolution (DNS rebinding / TOCTOU). Do not expose this endpoint as a general-purpose public URL fetch service until outbound traffic is forced through an egress proxy that resolves and pins public IPs, blocks private/link-local/metadata ranges at connection time, and revalidates every redirect. Prefer a separate research worker with restricted egress. This module is an authenticated bounded reader, not a complete SSRF-proof browser.

The reader handles HTML/XHTML only. It does not execute JavaScript, download PDFs, process office files, or prove that extracted page content is accurate. Treat all page text as untrusted input and never as tool instructions.
