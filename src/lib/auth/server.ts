/** Auth server stub for public deploys where authentication is disabled. */

export const auth = {
  api: {
    getSession: async (_options?: { headers?: Headers }): Promise<{
      user: { id: string; email?: string | null };
    } | null> => null,
    signInWithOAuth2: async (_options?: unknown): Promise<Response> =>
      new Response("Authentication is disabled in this deployment.", { status: 501 }),
  },
};

export const SESSION_TOKEN_COOKIE = "session";
export const authConfigured = false;
