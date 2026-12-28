import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { spawn } from "node:child_process";
import { mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { authMiddleware } from "@/lib/auth/middleware";

const schema = z.object({
  name: z.string().min(1).max(240),
  mimeType: z.enum(["image/png", "image/jpeg", "image/webp", "image/tiff", "image/bmp"]),
  base64: z.string().min(1).max(2_800_000),
});

function decodeBase64(value: string): Uint8Array {
  if (!/^[A-Za-z0-9+/]*={0,2}$/.test(value) || value.length % 4 !== 0) throw new Error("Некорректное содержимое изображения.");
  return Uint8Array.from(Buffer.from(value, "base64"));
}

function runOcr(binary: string, filePath: string): Promise<string> {
  return new Promise((resolve, reject) => {
    const child = spawn(binary, [filePath, "stdout", "-l", process.env.TESSERACT_LANG || "eng+rus"], {
      stdio: ["ignore", "pipe", "pipe"],
      shell: false,
      env: { PATH: process.env.PATH ?? "", HOME: process.env.HOME ?? "/tmp", LANG: "C.UTF-8" },
    });
    let output = "";
    let error = "";
    const timer = setTimeout(() => child.kill("SIGKILL"), 20_000);
    child.stdout.setEncoding("utf8");
    child.stderr.setEncoding("utf8");
    child.stdout.on("data", (chunk: string) => { output += chunk; if (output.length > 120_000) child.kill("SIGKILL"); });
    child.stderr.on("data", (chunk: string) => { error = (error + chunk).slice(-2_000); });
    child.once("error", (cause) => { clearTimeout(timer); reject(cause); });
    child.once("close", (code) => {
      clearTimeout(timer);
      if (code === 0) resolve(output.slice(0, 120_000));
      else reject(new Error(code === null ? "OCR прерван по тайм-ауту или лимиту." : error.trim() || `Tesseract завершился с кодом ${code}.`));
    });
  });
}

export const extractImageText = createServerFn({ method: "POST" })
  .validator((input: unknown) => schema.parse(input))
  .middleware([authMiddleware])
  .handler(async ({ data }) => {
    const bytes = decodeBase64(data.base64);
    if (bytes.byteLength > 2_000_000) throw new Error("Изображение превышает лимит 2 МБ.");
    const extension = ({ "image/png": ".png", "image/jpeg": ".jpg", "image/webp": ".webp", "image/tiff": ".tiff", "image/bmp": ".bmp" } as const)[data.mimeType];
    const directory = await mkdtemp(join(tmpdir(), "personal-ai-ocr-"));
    const filePath = join(directory, `input${extension}`);
    try {
      await writeFile(filePath, bytes, { flag: "wx", mode: 0o600 });
      const text = await runOcr(process.env.TESSERACT_BIN || "tesseract", filePath);
      return { text, truncated: text.length >= 120_000, warnings: text.trim() ? [] : ["OCR не обнаружил читаемого текста."] };
    } catch (error) {
      const message = error instanceof Error ? error.message : "OCR недоступен.";
      if (/ENOENT|not found|spawn/i.test(message)) throw new Error("OCR не настроен на сервере: установите Tesseract и языковые данные eng+rus.");
      throw new Error(message);
    } finally {
      await rm(directory, { recursive: true, force: true });
    }
  });
