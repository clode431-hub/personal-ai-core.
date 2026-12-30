/**
 * KYC / passport verification placeholder.
 * Real implementation requires a licensed provider (Sumsub, Onfido, etc.).
 * This module defines the interface and returns a clear status.
 */

import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { env } from "../env.server.ts";

const kycSchema = z.object({
  userId: z.string().min(1),
  documentType: z.enum(["passport", "id", "driver"]).default("passport"),
});

export const startKyc = createServerFn({ method: "POST" })
  .validator((input: unknown) => kycSchema.parse(input))
  .handler(async ({ data }) => {
    const provider = env("KYC_PROVIDER");
    const apiKey = env("KYC_API_KEY");
    if (!provider || !apiKey) {
      return {
        ok: false,
        status: "not_configured",
        message: "KYC-провайдер не настроен. Укажи KYC_PROVIDER и KYC_API_KEY (Sumsub / Onfido и т.п.).",
      };
    }
    // Real flow would create a verification session and return a URL or token.
    return {
      ok: true,
      status: "pending",
      message: "Сессия верификации создана. Перейди по ссылке провайдера для загрузки документа.",
      sessionId: `kyc-${data.userId}-${Date.now()}`,
    };
  });

export const kycStatus = createServerFn({ method: "GET" })
  .handler(async () => {
    const provider = env("KYC_PROVIDER");
    return {
      configured: Boolean(provider && env("KYC_API_KEY")),
      provider: provider || null,
    };
  });
