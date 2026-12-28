import assert from "node:assert/strict";
import { test } from "node:test";
import { readSmtp } from "./mail.ts";

test("smtp config is absent until all secrets are set", () => {
  const source = (key: string) => ({ SMTP_HOST: "smtp.yandex.ru" }[key]);
  assert.equal(readSmtp(source), null);
});

test("smtp config reads host, port and sender", () => {
  const values: Record<string, string> = {
    SMTP_HOST: "smtp.yandex.ru",
    SMTP_PORT: "465",
    SMTP_USER: "ai@example.com",
    SMTP_PASS: "secret",
    SMTP_FROM: "ai@example.com",
  };
  const config = readSmtp((key) => values[key]);
  assert.equal(config?.host, "smtp.yandex.ru");
  assert.equal(config?.port, 465);
  assert.equal(config?.secure, true);
});
