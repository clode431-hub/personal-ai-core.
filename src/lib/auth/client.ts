/** Auth client stub for public deploys where authentication is disabled. */

export const authEnabled = false;

export type AuthSession = {
  user: {
    id: string;
    name?: string | null;
    email?: string | null;
    image?: string | null;
  };
};

export const authClient = {
  useSession: (): { data: AuthSession | null; isPending: boolean } => ({
    data: null,
    isPending: false,
  }),
};

export type OAuthProvider = {
  id: string;
  name: string;
  providerId: string;
  label: string;
};

export const GROK_PROVIDERS: OAuthProvider[] = [];

export function getBearerToken(): string | null {
  return null;
}

export async function signIn(
  _providerId?: string,
  _options?: { callbackURL?: string },
): Promise<void> {}

export async function signOut(): Promise<void> {}
