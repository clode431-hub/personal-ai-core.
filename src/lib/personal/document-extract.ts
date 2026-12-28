import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { authMiddleware } from "@/lib/auth/middleware";

const schema = z.object({
  name: z.string().min(1).max(240),
  mimeType: z.string().max(160).default("application/octet-stream"),
  base64: z.string().min(1).max(2_800_000),
});

function decodeBase64(value: string): Uint8Array {
  if (!/^[A-Za-z0-9+/]*={0,2}$/.test(value) || value.length % 4 !== 0) {
    throw new Error("Некорректное содержимое файла.");
  }
  return Uint8Array.from(Buffer.from(value, "base64"));
}

export const extractDocumentText = createServerFn({ method: "POST" })
  .validator((input: unknown) => schema.parse(input))
  .middleware([authMiddleware])
  .handler(async ({ data }) => {
    const extension = data.name.toLowerCase().split(".").pop() ?? "";
    if (!["pdf", "docx"].includes(extension)) {
      throw new Error("Поддерживаются только PDF и DOCX.");
    }
    const bytes = decodeBase64(data.base64);
    if (bytes.byteLength > 2_000_000) {
      throw new Error("Файл превышает лимит 2 МБ.");
    }

    if (extension === "docx") {
      const mammoth = await import("mammoth");
      const result = await mammoth.extractRawText({ buffer: Buffer.from(bytes) });
      return { text: result.value.slice(0, 120_000), truncated: result.value.length > 120_000, warnings: result.messages.map((item) => item.message).slice(0, 10) };
    }

    const pdfjs = await import("pdfjs-dist/legacy/build/pdf.mjs");
    const document = await pdfjs.getDocument({ data: new Uint8Array(bytes), useSystemFonts: true, isEvalSupported: false }).promise;
    try {
      const pageCount = Math.min(document.numPages, 40);
      const pages: string[] = [];
      let total = 0;
      for (let pageNumber = 1; pageNumber <= pageCount && total < 120_000; pageNumber += 1) {
        const page = await document.getPage(pageNumber);
        const content = await page.getTextContent();
        const line = content.items
          .map((item) => ("str" in item && typeof item.str === "string" ? item.str : ""))
          .filter(Boolean)
          .join(" ");
        pages.push(line);
        total += line.length;
      }
      const text = pages.join("\n\n").slice(0, 120_000);
      return { text, truncated: document.numPages > pageCount || total > 120_000, warnings: text.trim() ? [] : ["В PDF не обнаружен текстовый слой. Для сканированных страниц требуется OCR."] };
    } finally {
      await document.destroy();
    }
  });
