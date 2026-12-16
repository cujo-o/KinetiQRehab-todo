import { redirect } from "next/navigation";
import { getSessionFromCookies } from "@/lib/auth/session";
import { getConfiguredOAuthProviders } from "@/lib/auth/oauth";
import { LoginForm } from "@/components/auth/LoginForm";

export const dynamic = "force-dynamic";

export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string }>;
}) {
  const session = await getSessionFromCookies();
  if (session) {
    redirect("/");
  }

  const params = await searchParams;
  const oauthProviders = getConfiguredOAuthProviders();

  return (
    <LoginForm
      oauthProviders={oauthProviders}
      initialErrorCode={params.error}
    />
  );
}
