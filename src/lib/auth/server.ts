/** Stub auth server for public deploy. */

export const auth = {
  api: {
    getSession: async () => null,
  },
};
export const SESSION_TOKEN_COOKIE = "session";
export const authConfigured = false;
