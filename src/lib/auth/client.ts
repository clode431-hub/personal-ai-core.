/** Stub auth client for public deploy. */

export const authEnabled = false;
export const authClient = { useSession: () => ({ data: null, isPending: false }) };
export const GROK_PROVIDERS: { id: string; name: string }[] = [];

export async function signIn(_opts?: unknown): Promise<void> {}
export async function signOut(): Promise<void> {}
