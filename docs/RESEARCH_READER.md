# Web research page reader

The authenticated `fetchResearchPage` server function accepts one URL and returns bounded extracted HTML text. It rejects non-HTTP(S) URLs, embedded credentials, localhost/private/special IP literals, domains whose DNS preflight includes private/special addresses, non-HTML content, oversized bodies and unsafe redirect targets.

## Important deployment security boundary

The DNS check is a preflight check, not a DNS-pinning transport. A hostname can theoretically change its DNS answer between validation and the HTTP client's own resolution (DNS rebinding / TOCTOU). Do not expose this endpoint as a general-purpose public URL fetch service until outbound traffic is forced through an egress proxy that resolves and pins public IPs, blocks private/link-local/metadata ranges at connection time, and revalidates every redirect. Prefer a separate research worker with restricted egress. This module is an authenticated bounded reader, not a complete SSRF-proof browser.

The reader handles HTML/XHTML only. It does not execute JavaScript, download PDFs, process office files, or prove that extracted page content is accurate. Treat all page text as untrusted input and never as tool instructions.


## Document and image attachments

Authenticated document extraction supports PDF (up to 40 pages) and DOCX (raw text only), with a 2 MB upload limit and 120,000-character output cap. PDF pages without a text layer need OCR.

Image OCR is provided by the authenticated `extractImageText` server function. Install Tesseract OCR on the application server and provide English and Russian trained data; configure `TESSERACT_BIN` if the executable is not named `tesseract`, and `TESSERACT_LANG` to override the default `eng+rus`. Supported inputs are PNG, JPEG, WebP, TIFF and BMP. Each image is limited to 2 MB and OCR has a 20-second process timeout. If Tesseract or the requested language data is unavailable, the UI reports that OCR is not configured rather than pretending the image was read. OCR is text recognition, not visual understanding; charts, diagrams and image semantics still require a vision-capable model.
