import { createAuthClient } from "better-auth/react";
import { GROK_PROVIDERS } from "./providers";

type ViteAuthEnv = ImportMetaEnv & { readonly VITE_AUTH_ENABLED?: string };
export const authEnabled = (import.meta.env as ViteAuthEnv).VITE_AUTH_ENABLED !== "false";

export type AuthSession = {
  user: {
    id: string;
    name?: string | null;
    email?: string | null;
    image?: string | null;
  };
};

export const authClient = createAuthClient();
export { GROK_PROVIDERS };

export function getBearerToken(): string | null {
  // Production uses an HttpOnly same-origin session cookie; never expose it to JS.
  return null;
}

export async function signIn(
  providerId?: string,
  options?: { callbackURL?: string },
): Promise<void> {
  if (!providerId) return;
  await authClient.signIn.social({
    provider: providerId,
    callbackURL: options?.callbackURL ?? "/",
  });
}

export async function signOut(): Promise<void> {
  await authClient.signOut();
  window.location.assign("/");
}
