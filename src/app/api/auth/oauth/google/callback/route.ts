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
  const verifier = cookieStore.get("kinetiqrehab_oauth_verifier")?.value;

  cookieStore.delete("kinetiqrehab_oauth_state");
  cookieStore.delete("kinetiqrehab_oauth_verifier");

  if (errorParam || !code || !state || !storedState || state !== storedState || !verifier) {
    return NextResponse.redirect(new URL("/login?error=oauth_failed", origin));
  }

  const clientId = process.env.GOOGLE_CLIENT_ID?.trim();
  const clientSecret = process.env.GOOGLE_CLIENT_SECRET?.trim();
  if (!clientId || !clientSecret) {
    return NextResponse.redirect(
      new URL("/login?error=oauth_unconfigured", origin)
    );
  }

  try {
    const redirectUri = `${origin}/api/auth/oauth/google/callback`;
    const tokenRes = await fetch("https://oauth2.googleapis.com/token", {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({
        code,
        client_id: clientId,
        client_secret: clientSecret,
        redirect_uri: redirectUri,
        grant_type: "authorization_code",
        code_verifier: verifier,
      }),
    });

    if (!tokenRes.ok) {
      return NextResponse.redirect(new URL("/login?error=oauth_failed", origin));
    }

    const tokens = (await tokenRes.json()) as { access_token?: string };
    if (!tokens.access_token) {
      return NextResponse.redirect(new URL("/login?error=oauth_failed", origin));
    }

    const userRes = await fetch(
      "https://openidconnect.googleapis.com/v1/userinfo",
      {
        headers: { Authorization: `Bearer ${tokens.access_token}` },
      }
    );
    if (!userRes.ok) {
      return NextResponse.redirect(new URL("/login?error=oauth_failed", origin));
    }

    const profile = (await userRes.json()) as {
      sub?: string;
      email?: string;
      email_verified?: boolean;
      name?: string;
    };

    if (!profile.sub || !profile.email || profile.email_verified === false) {
      return NextResponse.redirect(new URL("/login?error=oauth_email", origin));
    }

    const user = await findOrCreateOAuthUser({
      provider: "google",
      providerAccountId: profile.sub,
      email: profile.email,
      name: profile.name || profile.email.split("@")[0],
    });

    const session = await createSessionRecord(user.id);
    await setSessionCookie(session.token, session.expiresAt);

    return NextResponse.redirect(new URL("/", origin));
  } catch (err) {
    console.error("Google OAuth callback error:", err);
    return NextResponse.redirect(new URL("/login?error=oauth_failed", origin));
  }
}
