import { getSessionFromCookies } from "@/lib/auth/session";
import { createList, getUserLists } from "@/lib/lists/service";
import { createListSchema } from "@/lib/validation";
import { handleApiError, jsonError, jsonOk, parseJsonBody } from "@/lib/http";

export async function GET() {
  try {
    const session = await getSessionFromCookies();
    if (!session) {
      return jsonError("Authentication required.", 401, {
        code: "UNAUTHENTICATED",
      });
    }

    const lists = await getUserLists(session.user.id);
    return jsonOk({ lists });
  } catch (err) {
    return handleApiError(err);
  }
}

export async function POST(request: Request) {
  try {
    const session = await getSessionFromCookies();
    if (!session) {
      return jsonError("Authentication required.", 401, {
        code: "UNAUTHENTICATED",
      });
    }

    const body = await parseJsonBody(request);
    const parsed = createListSchema.parse(body);
    const list = await createList(session.user.id, parsed.name);
    return jsonOk({ list }, 201);
  } catch (err) {
    return handleApiError(err);
  }
}
