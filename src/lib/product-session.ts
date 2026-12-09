import { authHeaders, httpRequest } from "./http";
import { markSessionActive } from "./session";

/**
 * Persist SPA OIDC login as HttpOnly `be_code_session` (survives full-page navigations).
 * Do not replace the in-memory IdP access token with the product JWT — commerce still
 * needs the OIDC Bearer (`x-oidc-access-token`) for the rest of this page lifetime.
 */
export async function establishProductSession(idToken?: string | null): Promise<void> {
  try {
    await httpRequest("/auth/oidc/session", {
      method: "POST",
      body: "{}",
      coalesce: false,
      skipAuthHandlers: true,
      headers: {
        ...authHeaders(),
        ...(idToken ? { "x-id-token": idToken } : {}),
      },
    });
    markSessionActive();
  } catch {
    /* Cookie may already exist; /auth/me can still succeed via Bearer or session cookie */
  }
}
