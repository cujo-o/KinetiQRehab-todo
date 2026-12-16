import { getSessionFromCookies } from "@/lib/auth/session";
import { reorderListItems } from "@/lib/lists/service";
import { reorderItemsSchema } from "@/lib/validation";
import { handleApiError, jsonError, jsonOk, parseJsonBody } from "@/lib/http";

type RouteContext = { params: Promise<{ listId: string }> };

export async function PATCH(request: Request, context: RouteContext) {
  try {
    const session = await getSessionFromCookies();
    if (!session) {
      return jsonError("Authentication required.", 401, {
        code: "UNAUTHENTICATED",
      });
    }

    const { listId } = await context.params;
    const body = await parseJsonBody(request);
    const parsed = reorderItemsSchema.parse(body);
    const items = await reorderListItems(
      listId,
      session.user.id,
      parsed.orderedIds
    );
    return jsonOk({ items });
  } catch (err) {
    return handleApiError(err);
  }
}
