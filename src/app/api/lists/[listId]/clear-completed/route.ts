import { getSessionFromCookies } from "@/lib/auth/session";
import { clearCompletedItems } from "@/lib/lists/service";
import { handleApiError, jsonError, jsonOk } from "@/lib/http";

type RouteContext = { params: Promise<{ listId: string }> };

export async function POST(_request: Request, context: RouteContext) {
  try {
    const session = await getSessionFromCookies();
    if (!session) {
      return jsonError("Authentication required.", 401, {
        code: "UNAUTHENTICATED",
      });
    }

    const { listId } = await context.params;
    const result = await clearCompletedItems(listId, session.user.id);
    return jsonOk(result);
  } catch (err) {
    return handleApiError(err);
  }
}
