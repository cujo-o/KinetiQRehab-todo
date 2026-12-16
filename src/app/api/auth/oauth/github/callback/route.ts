import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import { findOrCreateOAuthUser, getAppOrigin } from "@/lib/auth/oauth";
import { createSessionRecord, setSessionCookie } from "@/lib/auth/session";

export async function GET(request: Request) {
  const origin = getAppOrigin(request);
  const url = new URL(request.url);
  const code = url.searchParams.get("code");
  const state = url.searchParams.get("state");
  const errorParam = url.searchParams.get("error");

  const cookieStore = await cookies();
  const storedState = cookieStore.get("kinetiqrehab_oauth_state")?.value;
  cookieStore.delete("kinetiqrehab_oauth_state");

  if (errorParam || !code || !state || !storedState || state !== storedState) {
    return NextResponse.redirect(new URL("/login?error=oauth_failed", origin));
  }

  const clientId = process.env.GITHUB_CLIENT_ID?.trim();
  const clientSecret = process.env.GITHUB_CLIENT_SECRET?.trim();
  if (!clientId || !clientSecret) {
    return NextResponse.redirect(
      new URL("/login?error=oauth_unconfigured", origin)
    );
  }

  try {
    const redirectUri = `${origin}/api/auth/oauth/github/callback`;
    const tokenRes = await fetch(
      "https://github.com/login/oauth/access_token",
      {
        method: "POST",
        headers: {
          Accept: "application/json",
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          client_id: clientId,
          client_secret: clientSecret,
          code,
          redirect_uri: redirectUri,
        }),
      }
    );

    if (!tokenRes.ok) {
      return NextResponse.redirect(new URL("/login?error=oauth_failed", origin));
    }

    const tokenData = (await tokenRes.json()) as { access_token?: string };
    if (!tokenData.access_token) {
      return NextResponse.redirect(new URL("/login?error=oauth_failed", origin));
    }

    const headers = {
      Authorization: `Bearer ${tokenData.access_token}`,
      Accept: "application/vnd.github+json",
      "User-Agent": "KinetiQRehab-todo",
    };

    const userRes = await fetch("https://api.github.com/user", { headers });
    if (!userRes.ok) {
      return NextResponse.redirect(new URL("/login?error=oauth_failed", origin));
    }

    const profile = (await userRes.json()) as {
      id?: number;
      login?: string;
      name?: string | null;
      email?: string | null;
    };

    let email = profile.email ?? null;
    const emailsRes = await fetch("https://api.github.com/user/emails", {
      headers,
    });
    if (emailsRes.ok) {
      const emails = (await emailsRes.json()) as Array<{
        email: string;
        primary: boolean;
        verified: boolean;
      }>;
      const primaryVerified =
        emails.find((e) => e.primary && e.verified) ??
        emails.find((e) => e.verified);
      if (primaryVerified) {
        email = primaryVerified.email;
      }
    }

    if (!profile.id || !email) {
      return NextResponse.redirect(new URL("/login?error=oauth_email", origin));
    }

    const user = await findOrCreateOAuthUser({
      provider: "github",
      providerAccountId: String(profile.id),
      email,
      name: profile.name || profile.login || email.split("@")[0],
    });

    const session = await createSessionRecord(user.id);
    await setSessionCookie(session.token, session.expiresAt);

    return NextResponse.redirect(new URL("/", origin));
  } catch (err) {
    console.error("GitHub OAuth callback error:", err);
    return NextResponse.redirect(new URL("/login?error=oauth_failed", origin));
  }
}
