import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import { generateOpaqueToken } from "@/lib/auth/crypto";
import { getAppOrigin } from "@/lib/auth/oauth";

export async function GET(request: Request) {
  const clientId = process.env.GITHUB_CLIENT_ID?.trim();
  const clientSecret = process.env.GITHUB_CLIENT_SECRET?.trim();
  const origin = getAppOrigin(request);

  if (!clientId || !clientSecret) {
    return NextResponse.redirect(
      new URL("/login?error=oauth_unconfigured", origin)
    );
  }

  const state = generateOpaqueToken(24);
  const redirectUri = `${origin}/api/auth/oauth/github/callback`;

  const cookieStore = await cookies();
  cookieStore.set("kinetiqrehab_oauth_state", state, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: 600,
  });

  const authUrl = new URL("https://github.com/login/oauth/authorize");
  authUrl.searchParams.set("client_id", clientId);
  authUrl.searchParams.set("redirect_uri", redirectUri);
  authUrl.searchParams.set("scope", "read:user user:email");
  authUrl.searchParams.set("state", state);

  return NextResponse.redirect(authUrl);
}
