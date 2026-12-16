import { getSessionFromCookies } from "@/lib/auth/session";
import { createItem } from "@/lib/lists/service";
import { createItemSchema } from "@/lib/validation";
import { handleApiError, jsonError, jsonOk, parseJsonBody } from "@/lib/http";

type RouteContext = { params: Promise<{ listId: string }> };

export async function POST(request: Request, context: RouteContext) {
  try {
    const session = await getSessionFromCookies();
    if (!session) {
      return jsonError("Authentication required.", 401, {
        code: "UNAUTHENTICATED",
      });
    }

    const { listId } = await context.params;
    const body = await parseJsonBody(request);
    const parsed = createItemSchema.parse(body);
    const item = await createItem(listId, session.user.id, parsed);
    return jsonOk({ item }, 201);
  } catch (err) {
    return handleApiError(err);
  }
}
