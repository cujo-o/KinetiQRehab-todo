import { forgotPasswordSchema } from "@/lib/validation";
import { requestPasswordReset } from "@/lib/auth/service";
import { getAppOrigin } from "@/lib/auth/oauth";
import { checkRateLimit, getClientIp } from "@/lib/auth/rate-limit";
import { handleApiError, jsonError, jsonOk, parseJsonBody } from "@/lib/http";

export async function POST(request: Request) {
  try {
    const ip = getClientIp(request);
    const rate = checkRateLimit(`forgot:${ip}`, 10, 5 * 60 * 1000);
    if (!rate.allowed) {
      return jsonError(
        `Too many reset requests. Try again in ${rate.retryAfterSeconds}s.`,
        429,
        { code: "RATE_LIMITED" }
      );
    }

    const body = await parseJsonBody(request);
    const parsed = forgotPasswordSchema.parse(body);
    const result = await requestPasswordReset(
      parsed.email,
      getAppOrigin(request)
    );

    return jsonOk({
      message:
        "If an account exists for that email, we've sent password reset instructions.",
      ...(result.devResetUrl ? { devResetUrl: result.devResetUrl } : {}),
    });
  } catch (err) {
    return handleApiError(err);
  }
}
