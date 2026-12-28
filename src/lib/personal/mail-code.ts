import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { readSmtp, sendMail } from "./mail.ts";

const emailSchema = z.string().trim().toLowerCase().email().max(200);
const requestSchema = z.object({ email: emailSchema });
const confirmSchema = z.object({ email: emailSchema, code: z.string().trim().regex(/^\d{6}$/) });

type Pending = { code: string; expires: number; tries: number };
const pending = new Map<string, Pending>();

function makeCode(): string {
  return String(Math.floor(100000 + Math.random() * 900000));
}

export const requestMailCode = createServerFn({ method: "POST" })
  .validator((input: unknown) => requestSchema.parse(input))
  .handler(async ({ data }) => {
    const config = readSmtp();
    if (!config) {
      return {
        ok: false,
        message: "SMTP не настроен. Нужны SMTP_HOST, SMTP_PORT, SMTP_USER, SMTP_PASS и SMTP_FROM на сервере.",
      };
    }
    const code = makeCode();
    pending.set(data.email, { code, expires: Date.now() + 10 * 60_000, tries: 0 });
    await sendMail(
      config,
      data.email,
      "Код PERSONAL AI",
      `Код подтверждения: ${code}\n\nОн действует 10 минут. Если это не ты, просто удали письмо.`,
    );
    return { ok: true, message: "Код отправлен на почту. Он действует 10 минут." };
  });

export const confirmMailCode = createServerFn({ method: "POST" })
  .validator((input: unknown) => confirmSchema.parse(input))
  .handler(async ({ data }) => {
    const item = pending.get(data.email);
    if (!item || item.expires < Date.now()) {
      pending.delete(data.email);
      return { ok: false, message: "Код не найден или истёк. Запроси новый." };
    }
    item.tries += 1;
    if (item.tries > 5 || item.code !== data.code) {
      if (item.tries > 5) pending.delete(data.email);
      return { ok: false, message: "Код не совпал." };
    }
    pending.delete(data.email);
    return { ok: true, message: "Почта подтверждена." };
  });
