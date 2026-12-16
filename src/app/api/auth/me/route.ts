import { getSessionFromCookies } from "@/lib/auth/session";
import { getConfiguredOAuthProviders } from "@/lib/auth/oauth";
import { handleApiError, jsonError, jsonOk } from "@/lib/http";

export async function GET() {
  try {
    const session = await getSessionFromCookies();
    if (!session) {
      return jsonError("Not authenticated.", 401, { code: "UNAUTHENTICATED" });
    }
    return jsonOk({
      user: session.user,
      oauthProviders: getConfiguredOAuthProviders(),
    });
  } catch (err) {
    return handleApiError(err);
  }
}
