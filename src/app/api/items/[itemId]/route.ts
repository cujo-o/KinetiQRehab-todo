import { getSessionFromCookies } from "@/lib/auth/session";
import { deleteItem, updateItem } from "@/lib/lists/service";
import { updateItemSchema } from "@/lib/validation";
import { handleApiError, jsonError, jsonOk, parseJsonBody } from "@/lib/http";

type RouteContext = { params: Promise<{ itemId: string }> };

export async function PATCH(request: Request, context: RouteContext) {
  try {
    const session = await getSessionFromCookies();
    if (!session) {
      return jsonError("Authentication required.", 401, {
        code: "UNAUTHENTICATED",
      });
    }

    const { itemId } = await context.params;
    const body = await parseJsonBody(request);
    const parsed = updateItemSchema.parse(body);
    const item = await updateItem(itemId, session.user.id, parsed);
    return jsonOk({ item });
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

    const { itemId } = await context.params;
    const listId = await deleteItem(itemId, session.user.id);
    return jsonOk({ ok: true, listId });
  } catch (err) {
    return handleApiError(err);
  }
}
