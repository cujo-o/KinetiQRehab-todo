import { redirect } from "next/navigation";
import { getSessionFromCookies } from "@/lib/auth/session";
import { getConfiguredOAuthProviders } from "@/lib/auth/oauth";
import { SignupForm } from "@/components/auth/SignupForm";

export const dynamic = "force-dynamic";

export default async function SignupPage() {
  const session = await getSessionFromCookies();
  if (session) {
    redirect("/");
  }

  const oauthProviders = getConfiguredOAuthProviders();
  return <SignupForm oauthProviders={oauthProviders} />;
}
