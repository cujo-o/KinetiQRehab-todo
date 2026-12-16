import { loginSchema } from "@/lib/validation";
import { loginUser } from "@/lib/auth/service";
import { setSessionCookie } from "@/lib/auth/session";
import { checkRateLimit, getClientIp } from "@/lib/auth/rate-limit";
import { handleApiError, jsonError, jsonOk, parseJsonBody } from "@/lib/http";

export async function POST(request: Request) {
  try {
    const ip = getClientIp(request);
    const rate = checkRateLimit(`login:${ip}`, 25, 5 * 60 * 1000);
    if (!rate.allowed) {
      return jsonError(
        `Too many login attempts. Try again in ${rate.retryAfterSeconds}s.`,
        429,
        { code: "RATE_LIMITED" }
      );
    }

    const body = await parseJsonBody(request);
    const parsed = loginSchema.parse(body);
    const { user, token, expiresAt } = await loginUser(parsed);
    await setSessionCookie(token, expiresAt);

    return jsonOk({ user });
  } catch (err) {
    return handleApiError(err);
  }
}
