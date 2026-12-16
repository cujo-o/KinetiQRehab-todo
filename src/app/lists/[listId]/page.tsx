import { redirect } from "next/navigation";
import { getSessionFromCookies } from "@/lib/auth/session";
import { DomainError, getListDetail, getUserLists } from "@/lib/lists/service";
import { TodoApp } from "@/components/workspace/TodoApp";

export const dynamic = "force-dynamic";

export default async function ListPage({
  params,
}: {
  params: Promise<{ listId: string }>;
}) {
  const session = await getSessionFromCookies();
  if (!session) {
    redirect("/login");
  }

  const { listId } = await params;

  let detail;
  try {
    detail = await getListDetail(listId, session.user.id);
  } catch (err) {
    if (err instanceof DomainError && (err.status === 404 || err.status === 403)) {
      redirect("/");
    }
    throw err;
  }

  const lists = await getUserLists(session.user.id);

  return (
    <TodoApp
      user={session.user}
      initialLists={lists}
      initialDetail={detail}
    />
  );
}
