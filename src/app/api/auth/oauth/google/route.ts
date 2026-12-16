import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import {
  createPkceChallenge,
  generateOpaqueToken,
} from "@/lib/auth/crypto";
import { getAppOrigin } from "@/lib/auth/oauth";

export async function GET(request: Request) {
  const clientId = process.env.GOOGLE_CLIENT_ID?.trim();
  const clientSecret = process.env.GOOGLE_CLIENT_SECRET?.trim();
  const origin = getAppOrigin(request);

  if (!clientId || !clientSecret) {
    return NextResponse.redirect(
      new URL("/login?error=oauth_unconfigured", origin)
    );
  }

  const state = generateOpaqueToken(24);
  const verifier = generateOpaqueToken(32);
  const challenge = createPkceChallenge(verifier);
  const redirectUri = `${origin}/api/auth/oauth/google/callback`;

  const cookieStore = await cookies();
  const opts = {
    httpOnly: true,
    sameSite: "lax" as const,
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: 600,
  };
  cookieStore.set("kinetiqrehab_oauth_state", state, opts);
  cookieStore.set("kinetiqrehab_oauth_verifier", verifier, opts);

  const authUrl = new URL("https://accounts.google.com/o/oauth2/v2/auth");
  authUrl.searchParams.set("client_id", clientId);
  authUrl.searchParams.set("redirect_uri", redirectUri);
  authUrl.searchParams.set("response_type", "code");
  authUrl.searchParams.set("scope", "openid email profile");
  authUrl.searchParams.set("state", state);
  authUrl.searchParams.set("code_challenge", challenge);
  authUrl.searchParams.set("code_challenge_method", "S256");
  authUrl.searchParams.set("prompt", "select_account");

  return NextResponse.redirect(authUrl);
}
