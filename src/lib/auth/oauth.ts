import { and, eq } from "drizzle-orm";
import { ensureDb } from "@/db";
import { oauthAccounts, users } from "@/db/schema";
import { generateId } from "./crypto";

export interface OAuthProvidersConfig {
  google: boolean;
  github: boolean;
}

export function getConfiguredOAuthProviders(): OAuthProvidersConfig {
  return {
    google: Boolean(
      process.env.GOOGLE_CLIENT_ID?.trim() &&
        process.env.GOOGLE_CLIENT_SECRET?.trim()
    ),
    github: Boolean(
      process.env.GITHUB_CLIENT_ID?.trim() &&
        process.env.GITHUB_CLIENT_SECRET?.trim()
    ),
  };
}

export function getAppOrigin(request?: Request): string {
  const configured = process.env.APP_URL?.trim();
  if (configured) {
    return configured.replace(/\/+$/, "");
  }
  if (request) {
    const url = new URL(request.url);
    return url.origin;
  }
  const vercelHost =
    process.env.VERCEL_PROJECT_PRODUCTION_URL?.trim() ||
    process.env.VERCEL_URL?.trim();
  if (vercelHost) {
    return `https://${vercelHost.replace(/^https?:\/\//, "").replace(/\/+$/, "")}`;
  }
  return "http://localhost:3000";
}

export async function findOrCreateOAuthUser(input: {
  provider: "google" | "github";
  providerAccountId: string;
  email: string;
  name: string;
}): Promise<{ id: string; email: string; name: string }> {
  const db = await ensureDb();
  const normalizedEmail = input.email.trim().toLowerCase();
  const displayName =
    input.name.trim() || normalizedEmail.split("@")[0] || "User";

  const existingLink = await db
    .select({
      userId: users.id,
      email: users.email,
      name: users.name,
    })
    .from(oauthAccounts)
    .innerJoin(users, eq(oauthAccounts.userId, users.id))
    .where(
      and(
        eq(oauthAccounts.provider, input.provider),
        eq(oauthAccounts.providerAccountId, input.providerAccountId)
      )
    )
    .limit(1);

  if (existingLink[0]) {
    return {
      id: existingLink[0].userId,
      email: existingLink[0].email,
      name: existingLink[0].name,
    };
  }

  const now = Date.now();
  const existingUserRows = await db
    .select({ id: users.id, email: users.email, name: users.name })
    .from(users)
    .where(eq(users.email, normalizedEmail))
    .limit(1);

  let user = existingUserRows[0];
  if (!user) {
    const newUserId = generateId();
    await db.insert(users).values({
      id: newUserId,
      email: normalizedEmail,
      name: displayName,
      passwordHash: null,
      createdAt: now,
      updatedAt: now,
    });
    user = { id: newUserId, email: normalizedEmail, name: displayName };
  }

  await db.insert(oauthAccounts).values({
    id: generateId(),
    userId: user.id,
    provider: input.provider,
    providerAccountId: input.providerAccountId,
    createdAt: now,
  });

  return user;
}
