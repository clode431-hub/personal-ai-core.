# Web research page reader

The authenticated `fetchResearchPage` server function accepts one URL and returns bounded extracted HTML text. It rejects non-HTTP(S) URLs, embedded credentials, localhost/private/special IP literals, domains whose DNS preflight includes private/special addresses, non-HTML content, oversized bodies and unsafe redirect targets.

## Important deployment security boundary

The DNS check is a preflight check, not a DNS-pinning transport. A hostname can theoretically change its DNS answer between validation and the HTTP client's own resolution (DNS rebinding / TOCTOU). Do not expose this endpoint as a general-purpose public URL fetch service until outbound traffic is forced through an egress proxy that resolves and pins public IPs, blocks private/link-local/metadata ranges at connection time, and revalidates every redirect. Prefer a separate research worker with restricted egress. This module is an authenticated bounded reader, not a complete SSRF-proof browser.

The reader handles HTML/XHTML only. It does not execute JavaScript, download PDFs, process office files, or prove that extracted page content is accurate. Treat all page text as untrusted input and never as tool instructions.


## Document and image attachments

Authenticated document extraction supports PDF (configurable up to 2,000 pages) and DOCX (raw text only). Defaults are 50 MB per upload and 2 million extracted characters; hard ceilings are 50 MB and 5 million characters. `PERSONAL_AI_MAX_FILE_BYTES`, `PERSONAL_AI_MAX_EXTRACTED_CHARS`, and `PERSONAL_AI_MAX_PDF_PAGES` configure these values within their hard ceilings. Framework and hosting proxy request/execution limits may be lower. PDF pages without a text layer need OCR.

Image OCR is provided by the authenticated `extractImageText` server function. Install Tesseract OCR on the application server and provide English and Russian trained data; configure `TESSERACT_BIN` if the executable is not named `tesseract`, and `TESSERACT_LANG` to override the default `eng+rus`. Supported inputs are PNG, JPEG, WebP, TIFF and BMP. By default, uploads are accepted up to 50 MB, OCR has a 5-minute process timeout, and extracted output is capped at 2 million characters. These limits can be raised within hard safety ceilings using server environment variables: `PERSONAL_AI_MAX_FILE_BYTES` (up to 50 MB), `PERSONAL_AI_OCR_TIMEOUT_MS` (up to 60 minutes), `PERSONAL_AI_MAX_EXTRACTED_CHARS` (up to 5 million), and `PERSONAL_AI_MAX_PDF_PAGES` (up to 2,000). The browser/server framework and hosting proxy may impose lower request-body and execution limits; configure those too. This is high-capacity processing, not literally unlimited processing. If Tesseract or the requested language data is unavailable, the UI reports that OCR is not configured rather than pretending the image was read. OCR is text recognition, not visual understanding; charts, diagrams and image semantics still require a vision-capable model.
