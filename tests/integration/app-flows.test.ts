import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { eq } from "drizzle-orm";
import { closeDbForTesting, ensureDb } from "@/db";
import { DEMO_USERS, seedDemoAccountsIfEmpty } from "@/db/seed-data";
import { users } from "@/db/schema";
import {
  AuthError,
  loginUser,
  requestPasswordReset,
  resetPasswordWithToken,
  signUpUser,
} from "@/lib/auth/service";
import {
  invalidateSessionToken,
  validateSessionToken,
} from "@/lib/auth/session";
import {
  clearCompletedItems,
  createItem,
  createList,
  deleteItem,
  deleteList,
  DomainError,
  getListDetail,
  getUserLists,
  removeListShare,
  renameList,
  reorderListItems,
  shareListWithUser,
  updateItem,
  updateListShareRole,
} from "@/lib/lists/service";
import { addDaysIso } from "@/lib/dates";

let testDbPath = "";

beforeAll(async () => {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), "kinetiqrehab-todo-test-"));
  testDbPath = path.join(tmpDir, "test.db");
  process.env.DATABASE_URL = `file:${testDbPath}`;
  process.env.DISABLE_RATE_LIMIT = "true";
  closeDbForTesting();
  await ensureDb();
});

afterAll(() => {
  closeDbForTesting();
  if (testDbPath) {
    try {
      fs.rmSync(path.dirname(testDbPath), { recursive: true, force: true });
    } catch {
      // ignore Windows cleanup race
    }
  }
});

describe("Authentication, Sessions, and Password Reset", () => {
  it("signs up a user with hashed password, prevents duplicate email, and validates sessions", async () => {
    const signup = await signUpUser({
      email: "alice@example.com",
      password: "Password123!",
      name: "Alice",
    });

    expect(signup.user.email).toBe("alice@example.com");
    expect(signup.token.length).toBeGreaterThan(20);

    // Ensure password is NOT stored in plain text in DB
    const db = await ensureDb();
    const row = await db
      .select()
      .from(users)
      .where(eq(users.id, signup.user.id))
      .limit(1);
    expect(row[0].passwordHash).not.toBe("Password123!");
    expect(row[0].passwordHash?.startsWith("scrypt$")).toBe(true);

    // Session persists and resolves user
    const active = await validateSessionToken(signup.token);
    expect(active?.user.id).toBe(signup.user.id);

    // Duplicate email rejected cleanly
    await expect(
      signUpUser({ email: "ALICE@example.com", password: "Password123!" })
    ).rejects.toMatchObject({ status: 409, code: "EMAIL_TAKEN" });

    // Wrong password rejected
    await expect(
      loginUser({ email: "alice@example.com", password: "WrongPassword!" })
    ).rejects.toBeInstanceOf(AuthError);

    // Logout revokes session
    await invalidateSessionToken(signup.token);
    expect(await validateSessionToken(signup.token)).toBeNull();
  });

  it("resets password with single-use token and revokes prior sessions", async () => {
    const login = await loginUser({
      email: "alice@example.com",
      password: "Password123!",
    });
    expect(await validateSessionToken(login.token)).not.toBeNull();

    const resetReq = await requestPasswordReset(
      "alice@example.com",
      "http://localhost:3000"
    );
    expect(resetReq.devResetUrl).toBeTruthy();

    const token = new URL(resetReq.devResetUrl!).searchParams.get("token")!;
    expect(token).toBeTruthy();

    await resetPasswordWithToken({ token, password: "NewPassword456!" });

    // Prior session must be invalidated
    expect(await validateSessionToken(login.token)).toBeNull();

    // Old password fails, new password succeeds
    await expect(
      loginUser({ email: "alice@example.com", password: "Password123!" })
    ).rejects.toThrow();

    const relogin = await loginUser({
      email: "alice@example.com",
      password: "NewPassword456!",
    });
    expect(relogin.user.email).toBe("alice@example.com");

    // Reusing the same reset token must fail
    await expect(
      resetPasswordWithToken({ token, password: "AnotherPassword789!" })
    ).rejects.toMatchObject({ code: "INVALID_RESET_TOKEN" });
  });
});

describe("Lists, Items, Due Dates, Reorder, Clear Completed, Sharing, and IDOR Security", () => {
  it("supports full CRUD, due dates, reordering, clear completed, and enforces cross-user isolation", async () => {
    const alice = await loginUser({
      email: "alice@example.com",
      password: "NewPassword456!",
    });
    const bob = await signUpUser({
      email: "bob@example.com",
      password: "Password123!",
      name: "Bob",
    });

    // Alice creates a list
    const list = await createList(alice.user.id, "Sprint Tasks");
    expect(list.openCount).toBe(0);

    // Bob CANNOT see Alice's list or mutate it (IDOR protection)
    expect(await getUserLists(bob.user.id)).toHaveLength(0);
    await expect(getListDetail(list.id, bob.user.id)).rejects.toMatchObject({
      status: 404,
    });
    await expect(
      renameList(list.id, bob.user.id, "Hacked")
    ).rejects.toMatchObject({ status: 404 });
    await expect(deleteList(list.id, bob.user.id)).rejects.toMatchObject({
      status: 404,
    });
    await expect(
      createItem(list.id, bob.user.id, { text: "Injected" })
    ).rejects.toMatchObject({ status: 404 });

    // Alice adds items (with overdue, today, and no due date)
    const itemA = await createItem(list.id, alice.user.id, {
      text: "First task",
      dueDate: addDaysIso(-3),
    });
    const itemB = await createItem(list.id, alice.user.id, {
      text: "Second task",
      dueDate: addDaysIso(0),
    });
    const itemC = await createItem(list.id, alice.user.id, {
      text: "Third task",
    });

    // Bob CANNOT edit or delete Alice's items directly by itemId (IDOR)
    await expect(
      updateItem(itemA.id, bob.user.id, { text: "Tampered" })
    ).rejects.toMatchObject({ status: 404 });
    await expect(deleteItem(itemA.id, bob.user.id)).rejects.toMatchObject({
      status: 404,
    });

    // Check open and overdue counts
    let detail = await getListDetail(list.id, alice.user.id);
    expect(detail.list.openCount).toBe(3);
    expect(detail.list.overdueCount).toBe(1);

    // Edit text and toggle completion
    await updateItem(itemB.id, alice.user.id, {
      text: "Second task updated",
      completed: true,
    });
    detail = await getListDetail(list.id, alice.user.id);
    expect(detail.list.openCount).toBe(2);
    expect(detail.list.completedCount).toBe(1);
    expect(
      detail.items.find((i) => i.id === itemB.id)?.text
    ).toBe("Second task updated");

    // Reorder items and verify persistence
    const reordered = await reorderListItems(list.id, alice.user.id, [
      itemA.id,
      itemC.id,
      itemB.id,
    ]);
    expect(reordered.map((i) => i.id)).toEqual([itemA.id, itemC.id, itemB.id]);

    // Reject foreign item ID in reorder
    const bobList = await createList(bob.user.id, "Bob Private");
    const bobItem = await createItem(bobList.id, bob.user.id, {
      text: "Bob task",
    });
    await expect(
      reorderListItems(list.id, alice.user.id, [itemA.id, bobItem.id])
    ).rejects.toBeInstanceOf(DomainError);

    // Clear completed removes only done items
    const cleared = await clearCompletedItems(list.id, alice.user.id);
    expect(cleared.deletedCount).toBe(1);
    detail = await getListDetail(list.id, alice.user.id);
    expect(detail.items.map((i) => i.id)).toEqual([itemA.id, itemC.id]);
    expect(detail.list.openCount).toBe(2);
    expect(detail.list.completedCount).toBe(0);

    // Sharing: Alice shares list with Bob as viewer first
    const share = await shareListWithUser(list.id, alice.user.id, {
      email: "bob@example.com",
      role: "viewer",
    });
    expect(share.role).toBe("viewer");

    // Bob can now read, but CANNOT mutate
    const bobView = await getListDetail(list.id, bob.user.id);
    expect(bobView.list.role).toBe("viewer");
    expect(bobView.items).toHaveLength(2);
    await expect(
      createItem(list.id, bob.user.id, { text: "Blocked" })
    ).rejects.toMatchObject({ status: 403, code: "READ_ONLY" });

    // Upgrade Bob to editor -> can add & toggle items, still cannot rename or delete list
    await updateListShareRole(list.id, alice.user.id, bob.user.id, "editor");
    const bobAdded = await createItem(list.id, bob.user.id, {
      text: "Collaborator task",
    });
    expect(bobAdded.text).toBe("Collaborator task");
    await expect(
      renameList(list.id, bob.user.id, "Bob Rename Attempt")
    ).rejects.toMatchObject({ status: 403 });
    await expect(deleteList(list.id, bob.user.id)).rejects.toMatchObject({
      status: 403,
    });

    // Bob leaves shared list -> access immediately revoked
    await removeListShare(list.id, bob.user.id, bob.user.id);
    await expect(getListDetail(list.id, bob.user.id)).rejects.toMatchObject({
      status: 404,
    });

    // Owner renames and deletes list cleanly
    const renamed = await renameList(list.id, alice.user.id, "Q4 Roadmap");
    expect(renamed.name).toBe("Q4 Roadmap");
    await deleteList(list.id, alice.user.id);
    await expect(getListDetail(list.id, alice.user.id)).rejects.toMatchObject({
      status: 404,
    });
  });

  it("seeds demo accounts idempotently with sample lists and working credentials", async () => {
    const db = await ensureDb();

    const first = await seedDemoAccountsIfEmpty(db);
    expect(first.seeded).toBe(true);

    // Calling again is a safe no-op
    const second = await seedDemoAccountsIfEmpty(db);
    expect(second.seeded).toBe(false);

    // Both demo accounts can log in and see their lists + shared lists
    const primaryLogin = await loginUser({
      email: DEMO_USERS.primary.email,
      password: DEMO_USERS.primary.password,
    });
    const collabLogin = await loginUser({
      email: DEMO_USERS.collaborator.email,
      password: DEMO_USERS.collaborator.password,
    });

    const primaryLists = await getUserLists(primaryLogin.user.id);
    expect(primaryLists.length).toBe(4); // 3 owned + 1 shared viewer
    expect(primaryLists.some((l) => l.name === "Product Launch" && l.overdueCount > 0)).toBe(true);
    expect(primaryLists.some((l) => l.name === "Design Review" && l.role === "viewer")).toBe(true);

    const collabLists = await getUserLists(collabLogin.user.id);
    expect(collabLists.some((l) => l.name === "Product Launch" && l.role === "editor")).toBe(true);
  });
});
