import { cookies } from "next/headers";
import {
  clearSessionCookie,
  invalidateSessionToken,
  SESSION_COOKIE_NAME,
} from "@/lib/auth/session";
import { handleApiError, jsonOk } from "@/lib/http";

export async function POST() {
  try {
    const cookieStore = await cookies();
    const rawToken = cookieStore.get(SESSION_COOKIE_NAME)?.value;
    if (rawToken) {
      await invalidateSessionToken(rawToken);
    }
    await clearSessionCookie();
    return jsonOk({ ok: true });
  } catch (err) {
    return handleApiError(err);
  }
}
