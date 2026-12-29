/**
 * Simple email + password authentication for Personal AI.
 * Stores users in memory (replace with DB for production).
 * Email verification is optional and uses the existing SMTP mail-code system when available.
 */

import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { createHash, randomBytes, timingSafeEqual } from "node:crypto";

const emailSchema = z.string().trim().toLowerCase().email().max(200);
const passwordSchema = z.string().min(8).max(200);

export type User = {
  id: string;
  email: string;
  name: string;
  passwordHash: string;
  salt: string;
  verified: boolean;
  createdAt: string;
};

const users = new Map<string, User>();
const sessions = new Map<string, { userId: string; expires: number }>();

function hashPassword(password: string, salt: string): string {
  return createHash("sha256").update(salt + password).digest("hex");
}

function makeSalt(): string {
  return randomBytes(16).toString("hex");
}

const registerSchema = z.object({
  email: emailSchema,
  password: passwordSchema,
  name: z.string().trim().min(2).max(100),
});

export const registerUser = createServerFn({ method: "POST" })
  .validator((input: unknown) => registerSchema.parse(input))
  .handler(async ({ data }) => {
    if (users.has(data.email)) {
      return { ok: false, message: "Пользователь с такой почтой уже есть." };
    }
    const salt = makeSalt();
    const user: User = {
      id: randomBytes(16).toString("hex"),
      email: data.email,
      name: data.name,
      passwordHash: hashPassword(data.password, salt),
      salt,
      verified: false,
      createdAt: new Date().toISOString(),
    };
    users.set(data.email, user);
    return { ok: true, message: "Регистрация прошла. Можно войти.", userId: user.id };
  });

const loginSchema = z.object({
  email: emailSchema,
  password: passwordSchema,
});

export const loginUser = createServerFn({ method: "POST" })
  .validator((input: unknown) => loginSchema.parse(input))
  .handler(async ({ data }) => {
    const user = users.get(data.email);
    if (!user) return { ok: false, message: "Неверный email или пароль." };
    const hash = hashPassword(data.password, user.salt);
    const a = Buffer.from(hash);
    const b = Buffer.from(user.passwordHash);
    if (a.length !== b.length || !timingSafeEqual(a, b)) {
      return { ok: false, message: "Неверный email или пароль." };
    }
    const token = randomBytes(32).toString("hex");
    sessions.set(token, { userId: user.id, expires: Date.now() + 30 * 24 * 60 * 60 * 1000 });
    return {
      ok: true,
      message: "Вход выполнен.",
      token,
      user: { id: user.id, email: user.email, name: user.name },
    };
  });

export const getSessionUser = createServerFn({ method: "GET" })
  .handler(async () => {
    // In a real app this would read the session cookie/token.
    // For now this is a placeholder — the client stores the token.
    return { user: null };
  });
