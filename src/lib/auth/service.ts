import { and, eq, gt, isNull } from "drizzle-orm";
import { ensureDb } from "@/db";
import { passwordResetTokens, users } from "@/db/schema";
import {
  generateId,
  generateOpaqueToken,
  hashPassword,
  hashToken,
  verifyPassword,
} from "./crypto";
import { sendPasswordResetEmail } from "./email";
import {
  createSessionRecord,
  invalidateAllUserSessions,
  type SessionUser,
} from "./session";

const RESET_TOKEN_TTL_MS = 30 * 60 * 1000; // 30 minutes

export class AuthError extends Error {
  status: number;
  code: string;
  fieldErrors?: Record<string, string>;

  constructor(
    message: string,
    status = 400,
    code = "AUTH_ERROR",
    fieldErrors?: Record<string, string>
  ) {
    super(message);
    this.status = status;
    this.code = code;
    this.fieldErrors = fieldErrors;
  }
}

export async function signUpUser(input: {
  email: string;
  password: string;
  name?: string;
}): Promise<{ user: SessionUser; token: string; expiresAt: number }> {
  const db = await ensureDb();
  const normalizedEmail = input.email.trim().toLowerCase();
  const displayName =
    input.name?.trim() || normalizedEmail.split("@")[0] || "User";

  const existing = await db
    .select({ id: users.id })
    .from(users)
    .where(eq(users.email, normalizedEmail))
    .limit(1);

  if (existing.length > 0) {
    throw new AuthError(
      "An account with this email already exists.",
      409,
      "EMAIL_TAKEN",
      { email: "An account with this email already exists." }
    );
  }

  const now = Date.now();
  const userId = generateId();
  const passwordHash = await hashPassword(input.password);

  try {
    await db.insert(users).values({
      id: userId,
      email: normalizedEmail,
      name: displayName,
      passwordHash,
      createdAt: now,
      updatedAt: now,
    });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : "";
    if (message.toLowerCase().includes("unique")) {
      throw new AuthError(
        "An account with this email already exists.",
        409,
        "EMAIL_TAKEN",
        { email: "An account with this email already exists." }
      );
    }
    throw err;
  }

  const session = await createSessionRecord(userId);
  return {
    user: { id: userId, email: normalizedEmail, name: displayName },
    token: session.token,
    expiresAt: session.expiresAt,
  };
}

export async function loginUser(input: {
  email: string;
  password: string;
}): Promise<{ user: SessionUser; token: string; expiresAt: number }> {
  const db = await ensureDb();
  const normalizedEmail = input.email.trim().toLowerCase();

  const rows = await db
    .select({
      id: users.id,
      email: users.email,
      name: users.name,
      passwordHash: users.passwordHash,
    })
    .from(users)
    .where(eq(users.email, normalizedEmail))
    .limit(1);

  const user = rows[0];
  const valid = await verifyPassword(input.password, user?.passwordHash);

  if (!user || !valid) {
    throw new AuthError(
      "Incorrect email or password.",
      401,
      "INVALID_CREDENTIALS"
    );
  }

  const session = await createSessionRecord(user.id);
  return {
    user: { id: user.id, email: user.email, name: user.name },
    token: session.token,
    expiresAt: session.expiresAt,
  };
}

export async function requestPasswordReset(
  email: string,
  appOrigin: string
): Promise<{ devResetUrl?: string }> {
  const db = await ensureDb();
  const normalizedEmail = email.trim().toLowerCase();

  const rows = await db
    .select({ id: users.id, email: users.email, name: users.name })
    .from(users)
    .where(eq(users.email, normalizedEmail))
    .limit(1);

  const user = rows[0];
  if (!user) {
    // Always succeed silently so we never disclose registered emails
    return {};
  }

  const rawToken = generateOpaqueToken(32);
  const tokenHash = hashToken(rawToken);
  const now = Date.now();

  // Invalidate any previous unused reset tokens for this user
  await db
    .delete(passwordResetTokens)
    .where(eq(passwordResetTokens.userId, user.id));

  await db.insert(passwordResetTokens).values({
    id: tokenHash,
    userId: user.id,
    expiresAt: now + RESET_TOKEN_TTL_MS,
    usedAt: null,
    createdAt: now,
  });

  const resetUrl = `${appOrigin}/reset-password?token=${encodeURIComponent(rawToken)}`;
  const delivery = await sendPasswordResetEmail({
    to: user.email,
    name: user.name,
    resetUrl,
  });

  // Only surface preview link in local non-production console mode or explicit E2E test mode
  if (
    delivery.delivery === "console" &&
    (process.env.NODE_ENV !== "production" ||
      process.env.ALLOW_DEV_RESET_PREVIEW === "true")
  ) {
    return { devResetUrl: resetUrl };
  }

  return {};
}

export async function resetPasswordWithToken(input: {
  token: string;
  password: string;
}): Promise<void> {
  const db = await ensureDb();
  const tokenHash = hashToken(input.token.trim());
  const now = Date.now();

  const rows = await db
    .select({
      id: passwordResetTokens.id,
      userId: passwordResetTokens.userId,
    })
    .from(passwordResetTokens)
    .where(
      and(
        eq(passwordResetTokens.id, tokenHash),
        gt(passwordResetTokens.expiresAt, now),
        isNull(passwordResetTokens.usedAt)
      )
    )
    .limit(1);

  const tokenRecord = rows[0];
  if (!tokenRecord) {
    throw new AuthError(
      "This password reset link is invalid or has expired.",
      400,
      "INVALID_RESET_TOKEN"
    );
  }

  const newHash = await hashPassword(input.password);

  await db
    .update(users)
    .set({ passwordHash: newHash, updatedAt: now })
    .where(eq(users.id, tokenRecord.userId));

  await db
    .update(passwordResetTokens)
    .set({ usedAt: now })
    .where(eq(passwordResetTokens.id, tokenRecord.id));

  // Revoke all active sessions after password change
  await invalidateAllUserSessions(tokenRecord.userId);
}
