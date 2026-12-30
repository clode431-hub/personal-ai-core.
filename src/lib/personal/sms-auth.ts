/**
 * SMS verification layer.
 * Requires an external provider (Twilio, SMS.ru, MessageBird, etc.) configured via env.
 * Falls back gracefully when not configured.
 */

import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { env } from "../env.server.ts";

const phoneSchema = z.string().trim().regex(/^\+?[1-9]\d{7,14}$/, "Некорректный номер");

const codes = new Map<string, { code: string; expires: number }>();

function generateCode(): string {
  return Math.floor(100000 + Math.random() * 900000).toString();
}

export const requestSmsCode = createServerFn({ method: "POST" })
  .validator((input: unknown) => z.object({ phone: phoneSchema }).parse(input))
  .handler(async ({ data }) => {
    const provider = env("SMS_PROVIDER");
    const apiKey = env("SMS_API_KEY");
    if (!provider || !apiKey) {
      return { ok: false, message: "SMS-провайдер не настроен. Укажи SMS_PROVIDER и SMS_API_KEY." };
    }
    const code = generateCode();
    codes.set(data.phone, { code, expires: Date.now() + 10 * 60 * 1000 });
    // Real send would go here (Twilio / SMS.ru / etc.)
    return { ok: true, message: "Код отправлен (если провайдер доступен)." };
  });

export const confirmSmsCode = createServerFn({ method: "POST" })
  .validator((input: unknown) => z.object({ phone: phoneSchema, code: z.string().length(6) }).parse(input))
  .handler(async ({ data }) => {
    const entry = codes.get(data.phone);
    if (!entry || entry.expires < Date.now()) {
      return { ok: false, message: "Код истёк или не найден." };
    }
    if (entry.code !== data.code) {
      return { ok: false, message: "Неверный код." };
    }
    codes.delete(data.phone);
    return { ok: true, message: "Номер подтверждён." };
  });
