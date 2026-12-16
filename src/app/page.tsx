import { redirect } from "next/navigation";
import { getSessionFromCookies } from "@/lib/auth/session";
import { getListDetail, getUserLists } from "@/lib/lists/service";
import { TodoApp } from "@/components/workspace/TodoApp";

export const dynamic = "force-dynamic";

export default async function HomePage() {
  const session = await getSessionFromCookies();
  if (!session) {
    redirect("/login");
  }

  const lists = await getUserLists(session.user.id);
  const initialDetail =
    lists.length > 0
      ? await getListDetail(lists[0].id, session.user.id)
      : null;

  return (
    <TodoApp
      user={session.user}
      initialLists={lists}
      initialDetail={initialDetail}
    />
  );
}
