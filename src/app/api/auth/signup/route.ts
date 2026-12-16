import { signupSchema } from "@/lib/validation";
import { signUpUser } from "@/lib/auth/service";
import { setSessionCookie } from "@/lib/auth/session";
import { checkRateLimit, getClientIp } from "@/lib/auth/rate-limit";
import { handleApiError, jsonError, jsonOk, parseJsonBody } from "@/lib/http";

export async function POST(request: Request) {
  try {
    const ip = getClientIp(request);
    const rate = checkRateLimit(`signup:${ip}`, 15, 5 * 60 * 1000);
    if (!rate.allowed) {
      return jsonError(
        `Too many signup attempts. Try again in ${rate.retryAfterSeconds}s.`,
        429,
        { code: "RATE_LIMITED" }
      );
    }

    const body = await parseJsonBody(request);
    const parsed = signupSchema.parse(body);
    const { user, token, expiresAt } = await signUpUser(parsed);
    await setSessionCookie(token, expiresAt);

    return jsonOk({ user }, 201);
  } catch (err) {
    return handleApiError(err);
  }
}
