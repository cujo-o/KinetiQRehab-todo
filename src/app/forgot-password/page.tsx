import { redirect } from "next/navigation";
import { getSessionFromCookies } from "@/lib/auth/session";
import { ForgotPasswordForm } from "@/components/auth/ForgotPasswordForm";

export const dynamic = "force-dynamic";

export default async function ForgotPasswordPage() {
  const session = await getSessionFromCookies();
  if (session) {
    redirect("/");
  }

  return <ForgotPasswordForm />;
}
