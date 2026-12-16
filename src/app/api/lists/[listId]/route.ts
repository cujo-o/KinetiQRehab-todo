import { getSessionFromCookies } from "@/lib/auth/session";
import { deleteList, getListDetail, renameList } from "@/lib/lists/service";
import { updateListSchema } from "@/lib/validation";
import { handleApiError, jsonError, jsonOk, parseJsonBody } from "@/lib/http";

type RouteContext = { params: Promise<{ listId: string }> };

export async function GET(_request: Request, context: RouteContext) {
  try {
    const session = await getSessionFromCookies();
    if (!session) {
      return jsonError("Authentication required.", 401, {
        code: "UNAUTHENTICATED",
      });
    }

    const { listId } = await context.params;
    const detail = await getListDetail(listId, session.user.id);
    return jsonOk(detail);
  } catch (err) {
    return handleApiError(err);
  }
}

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
    const parsed = updateListSchema.parse(body);
    const list = await renameList(listId, session.user.id, parsed.name);
    return jsonOk({ list });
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

    const { listId } = await context.params;
    await deleteList(listId, session.user.id);
    return jsonOk({ ok: true });
  } catch (err) {
    return handleApiError(err);
  }
}
