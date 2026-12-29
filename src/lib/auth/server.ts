/**
 * First-party PERSONAL AI authentication.
 * Better Auth uses PostgreSQL and requires verified email addresses.
 * Missing server configuration fails closed; local-only mode remains separate.
 */
import { betterAuth } from "better-auth";
import { tanstackStartCookies } from "better-auth/tanstack-start";
import pg from "pg";
import { env } from "../env.server.ts";
import { readSmtp, sendMail } from "../personal/mail.ts";

const databaseUrl = env("DATABASE_URL");
const secret = env("BETTER_AUTH_SECRET");
const baseURL = env("BETTER_AUTH_URL");
export const authConfigured = Boolean(databaseUrl && secret && baseURL);

const pool = authConfigured
  ? new pg.Pool({ connectionString: databaseUrl, max: 5, idleTimeoutMillis: 30_000 })
  : null;

const instance = authConfigured && pool
  ? betterAuth({
      appName: "PERSONAL AI",
      baseURL: baseURL!,
      secret: secret!,
      database: pool,
      trustedOrigins: [baseURL!],
      emailAndPassword: {
        enabled: true,
        requireEmailVerification: true,
        minPasswordLength: 10,
        maxPasswordLength: 200,
      },
      emailVerification: {
        sendOnSignUp: true,
        autoSignInAfterVerification: true,
        sendVerificationEmail: async ({ user, url }) => {
          const smtp = readSmtp();
          if (!smtp) throw new Error("SMTP is not configured");
          await sendMail(
            smtp,
            user.email,
            "Подтверждение email — PERSONAL AI",
            `Чтобы подтвердить адрес электронной почты, открой ссылку:\n\n${url}\n\nЕсли ты не создавал аккаунт, просто проигнорируй это письмо.`,
          );
        },
      },
      plugins: [tanstackStartCookies()],
    })
  : null;

const unavailable = {
  api: {
    getSession: async () => null,
    signInWithOAuth2: async () =>
      new Response("Authentication is not configured.", { status: 503 }),
  },
  handler: async () =>
    new Response(
      "Authentication is not configured. Set DATABASE_URL, BETTER_AUTH_SECRET, BETTER_AUTH_URL and SMTP_*.",
      { status: 503 },
    ),
};

export const auth = (instance ?? unavailable) as unknown as ReturnType<typeof betterAuth>;
