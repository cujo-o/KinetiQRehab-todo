import { resetPasswordSchema } from "@/lib/validation";
import { resetPasswordWithToken } from "@/lib/auth/service";
import { clearSessionCookie } from "@/lib/auth/session";
import { checkRateLimit, getClientIp } from "@/lib/auth/rate-limit";
import { handleApiError, jsonError, jsonOk, parseJsonBody } from "@/lib/http";

export async function POST(request: Request) {
  try {
    const ip = getClientIp(request);
    const rate = checkRateLimit(`reset:${ip}`, 15, 5 * 60 * 1000);
    if (!rate.allowed) {
      return jsonError(
        `Too many attempts. Try again in ${rate.retryAfterSeconds}s.`,
        429,
        { code: "RATE_LIMITED" }
      );
    }

    const body = await parseJsonBody(request);
    const parsed = resetPasswordSchema.parse(body);
    await resetPasswordWithToken(parsed);
    await clearSessionCookie();

    return jsonOk({
      message: "Your password has been reset. You can now sign in.",
    });
  } catch (err) {
    return handleApiError(err);
  }
}
