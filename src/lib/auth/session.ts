import { cookies } from "next/headers";
import { eq, lt } from "drizzle-orm";
import { ensureDb } from "@/db";
import { sessions, users } from "@/db/schema";
import { generateOpaqueToken, hashToken } from "./crypto";

export const SESSION_COOKIE_NAME = "kinetiqrehab_session";
const SESSION_TTL_MS = 30 * 24 * 60 * 60 * 1000; // 30 days
const SESSION_RENEW_THRESHOLD_MS = 15 * 24 * 60 * 60 * 1000; // renew when <15 days left

export interface SessionUser {
  id: string;
  email: string;
  name: string;
}

export interface ActiveSession {
  sessionId: string;
  user: SessionUser;
  expiresAt: number;
}

export async function createSessionRecord(userId: string): Promise<{
  token: string;
  sessionId: string;
  expiresAt: number;
}> {
  const db = await ensureDb();
  const token = generateOpaqueToken(32);
  const sessionId = hashToken(token);
  const now = Date.now();
  const expiresAt = now + SESSION_TTL_MS;

  await db.insert(sessions).values({
    id: sessionId,
    userId,
    expiresAt,
    createdAt: now,
  });

  // Periodically prune expired sessions opportunistically
  db.delete(sessions)
    .where(lt(sessions.expiresAt, now))
    .catch(() => {});

  return { token, sessionId, expiresAt };
}

function shouldUseSecureCookies(): boolean {
  if (process.env.NODE_ENV !== "production") return false;
  const appUrl = process.env.APP_URL?.trim() ?? "";
  if (
    appUrl.startsWith("http://localhost") ||
    appUrl.startsWith("http://127.0.0.1")
  ) {
    return false;
  }
  return true;
}

export async function setSessionCookie(
  token: string,
  expiresAt: number
): Promise<void> {
  const cookieStore = await cookies();
  cookieStore.set(SESSION_COOKIE_NAME, token, {
    httpOnly: true,
    sameSite: "lax",
    secure: shouldUseSecureCookies(),
    path: "/",
    expires: new Date(expiresAt),
  });
}

export async function clearSessionCookie(): Promise<void> {
  const cookieStore = await cookies();
  cookieStore.set(SESSION_COOKIE_NAME, "", {
    httpOnly: true,
    sameSite: "lax",
    secure: shouldUseSecureCookies(),
    path: "/",
    maxAge: 0,
  });
}

export async function validateSessionToken(
  rawToken: string
): Promise<ActiveSession | null> {
  if (!rawToken) return null;

  const db = await ensureDb();
  const sessionId = hashToken(rawToken);
  const rows = await db
    .select({
      sessionId: sessions.id,
      expiresAt: sessions.expiresAt,
      userId: users.id,
      email: users.email,
      name: users.name,
    })
    .from(sessions)
    .innerJoin(users, eq(sessions.userId, users.id))
    .where(eq(sessions.id, sessionId))
    .limit(1);

  const row = rows[0];
  if (!row) return null;

  const now = Date.now();
  if (row.expiresAt <= now) {
    await db.delete(sessions).where(eq(sessions.id, sessionId));
    return null;
  }

  let expiresAt = row.expiresAt;
  if (row.expiresAt - now < SESSION_RENEW_THRESHOLD_MS) {
    expiresAt = now + SESSION_TTL_MS;
    await db
      .update(sessions)
      .set({ expiresAt })
      .where(eq(sessions.id, sessionId));
  }

  return {
    sessionId: row.sessionId,
    expiresAt,
    user: {
      id: row.userId,
      email: row.email,
      name: row.name,
    },
  };
}

export async function getSessionFromCookies(): Promise<ActiveSession | null> {
  const cookieStore = await cookies();
  const rawToken = cookieStore.get(SESSION_COOKIE_NAME)?.value;
  if (!rawToken) return null;
  return validateSessionToken(rawToken);
}

export async function invalidateSessionToken(rawToken: string): Promise<void> {
  if (!rawToken) return;
  const db = await ensureDb();
  const sessionId = hashToken(rawToken);
  await db.delete(sessions).where(eq(sessions.id, sessionId));
}

export async function invalidateAllUserSessions(userId: string): Promise<void> {
  const db = await ensureDb();
  await db.delete(sessions).where(eq(sessions.userId, userId));
}
