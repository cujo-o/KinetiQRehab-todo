import { getSessionFromCookies } from "@/lib/auth/session";
import { removeListShare, updateListShareRole } from "@/lib/lists/service";
import { updateShareSchema } from "@/lib/validation";
import { handleApiError, jsonError, jsonOk, parseJsonBody } from "@/lib/http";

type RouteContext = {
  params: Promise<{ listId: string; targetUserId: string }>;
};

export async function PATCH(request: Request, context: RouteContext) {
  try {
    const session = await getSessionFromCookies();
    if (!session) {
      return jsonError("Authentication required.", 401, {
        code: "UNAUTHENTICATED",
      });
    }

    const { listId, targetUserId } = await context.params;
    const body = await parseJsonBody(request);
    const parsed = updateShareSchema.parse(body);
    const share = await updateListShareRole(
      listId,
      session.user.id,
      targetUserId,
      parsed.role
    );
    return jsonOk({ share });
  } catch (err) {
    return handleApiError(err);
  }
}

export async function DELETE(_request: Request, context: RouteContext) {
  try {
    const session = await getSessionFromCookies();
    if (!session) {
      return jsonError("Authentication required.", 401, {
        code: "UNAUTHENTICATED",
      });
    }

    const { listId, targetUserId } = await context.params;
    await removeListShare(listId, session.user.id, targetUserId);
    return jsonOk({ ok: true });
  } catch (err) {
    return handleApiError(err);
  }
}
