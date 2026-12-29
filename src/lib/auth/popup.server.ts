/**
 * OAuth popup is intentionally disabled.
 *
 * The current PERSONAL AI deployment supports first-party email/password
 * authentication only. Do not expose a popup flow that points at unconfigured
 * external identity providers or attempts to mint a session token.
 */
export async function handleAuthPopupRequest(_request: Request): Promise<Response> {
  return new Response(
    "OAuth sign-in is not configured. Use the first-party email/password login.",
    {
      status: 503,
      headers: {
        "content-type": "text/plain; charset=utf-8",
        "cache-control": "no-store",
      },
    },
  );
}
