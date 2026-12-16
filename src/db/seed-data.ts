import { eq } from "drizzle-orm";
import type { LibSQLDatabase } from "drizzle-orm/libsql";
import * as schema from "./schema";
import { items, lists, listShares, users } from "./schema";
import { hashPassword } from "@/lib/auth/crypto";
import { addDaysIso } from "@/lib/dates";

export const DEMO_USERS = {
  primary: {
    id: "seed-user-demo",
    email: "demo@kinetiqrehab.app",
    password: "DemoPass123!",
    name: "Jordan Taylor",
  },
  collaborator: {
    id: "seed-user-alex",
    email: "alex@kinetiqrehab.app",
    password: "DemoPass123!",
    name: "Alex Rivera",
  },
} as const;

/**
 * Seeds the two judge/demo accounts and sample lists once per database.
 * Uses deterministic IDs + ON CONFLICT DO NOTHING so concurrent serverless
 * cold starts are completely safe and idempotent.
 */
export async function seedDemoAccountsIfEmpty(
  db: LibSQLDatabase<typeof schema>
): Promise<{ seeded: boolean }> {
  const existingPrimary = await db
    .select({ id: users.id })
    .from(users)
    .where(eq(users.email, DEMO_USERS.primary.email))
    .limit(1);

  if (existingPrimary.length > 0) {
    // Also ensure collaborator exists if primary was already present
    const existingCollab = await db
      .select({ id: users.id })
      .from(users)
      .where(eq(users.email, DEMO_USERS.collaborator.email))
      .limit(1);
    if (existingCollab.length === 0) {
      const now = Date.now();
      const collabHash = await hashPassword(DEMO_USERS.collaborator.password);
      await db
        .insert(users)
        .values({
          id: DEMO_USERS.collaborator.id,
          email: DEMO_USERS.collaborator.email,
          name: DEMO_USERS.collaborator.name,
          passwordHash: collabHash,
          createdAt: now,
          updatedAt: now,
        })
        .onConflictDoNothing();
    }
    return { seeded: false };
  }

  const now = Date.now();
  const [primaryHash, collabHash] = await Promise.all([
    hashPassword(DEMO_USERS.primary.password),
    hashPassword(DEMO_USERS.collaborator.password),
  ]);

  await db
    .insert(users)
    .values([
      {
        id: DEMO_USERS.primary.id,
        email: DEMO_USERS.primary.email,
        name: DEMO_USERS.primary.name,
        passwordHash: primaryHash,
        createdAt: now,
        updatedAt: now,
      },
      {
        id: DEMO_USERS.collaborator.id,
        email: DEMO_USERS.collaborator.email,
        name: DEMO_USERS.collaborator.name,
        passwordHash: collabHash,
        createdAt: now + 1,
        updatedAt: now + 1,
      },
    ])
    .onConflictDoNothing();

  // Resolve actual IDs in case collaborator already existed under another ID
  const [primaryRow] = await db
    .select({ id: users.id })
    .from(users)
    .where(eq(users.email, DEMO_USERS.primary.email))
    .limit(1);
  const [collabRow] = await db
    .select({ id: users.id })
    .from(users)
    .where(eq(users.email, DEMO_USERS.collaborator.email))
    .limit(1);

  if (!primaryRow || !collabRow) {
    return { seeded: false };
  }

  const yesterday = addDaysIso(-2);
  const today = addDaysIso(0);
  const tomorrow = addDaysIso(1);
  const nextWeek = addDaysIso(5);

  const launchListId = "seed-list-product-launch";
  const personalListId = "seed-list-personal";
  const errandsListId = "seed-list-weekend-errands";
  const reviewListId = "seed-list-design-review";

  await db
    .insert(lists)
    .values([
      {
        id: launchListId,
        ownerId: primaryRow.id,
        name: "Product Launch",
        position: 0,
        createdAt: now,
        updatedAt: now,
      },
      {
        id: personalListId,
        ownerId: primaryRow.id,
        name: "Personal",
        position: 1,
        createdAt: now + 1,
        updatedAt: now + 1,
      },
      {
        id: errandsListId,
        ownerId: primaryRow.id,
        name: "Weekend Errands",
        position: 2,
        createdAt: now + 2,
        updatedAt: now + 2,
      },
      {
        id: reviewListId,
        ownerId: collabRow.id,
        name: "Design Review",
        position: 0,
        createdAt: now + 3,
        updatedAt: now + 3,
      },
    ])
    .onConflictDoNothing();

  await db
    .insert(items)
    .values([
      {
        id: "seed-item-launch-1",
        listId: launchListId,
        text: "Finalize deployment checklist and DNS records",
        completed: false,
        dueDate: yesterday,
        position: 0,
        completedAt: null,
        createdAt: now,
        updatedAt: now,
      },
      {
        id: "seed-item-launch-2",
        listId: launchListId,
        text: "Verify production HTTPS headers and session cookies",
        completed: false,
        dueDate: today,
        position: 1,
        completedAt: null,
        createdAt: now + 1,
        updatedAt: now + 1,
      },
      {
        id: "seed-item-launch-3",
        listId: launchListId,
        text: "Draft release notes for v1.0",
        completed: false,
        dueDate: tomorrow,
        position: 2,
        completedAt: null,
        createdAt: now + 2,
        updatedAt: now + 2,
      },
      {
        id: "seed-item-launch-4",
        listId: launchListId,
        text: "Run automated tests against staging",
        completed: true,
        dueDate: yesterday,
        position: 3,
        completedAt: now,
        createdAt: now + 3,
        updatedAt: now + 3,
      },
      {
        id: "seed-item-launch-5",
        listId: launchListId,
        text: "Set up automated GitHub Actions CI",
        completed: true,
        dueDate: null,
        position: 4,
        completedAt: now,
        createdAt: now + 4,
        updatedAt: now + 4,
      },
      {
        id: "seed-item-personal-1",
        listId: personalListId,
        text: "Book dentist appointment",
        completed: false,
        dueDate: today,
        position: 0,
        completedAt: null,
        createdAt: now,
        updatedAt: now,
      },
      {
        id: "seed-item-personal-2",
        listId: personalListId,
        text: "Renew passport before summer trip",
        completed: false,
        dueDate: nextWeek,
        position: 1,
        completedAt: null,
        createdAt: now + 1,
        updatedAt: now + 1,
      },
      {
        id: "seed-item-personal-3",
        listId: personalListId,
        text: "Pay electricity bill",
        completed: true,
        dueDate: null,
        position: 2,
        completedAt: now,
        createdAt: now + 2,
        updatedAt: now + 2,
      },
      {
        id: "seed-item-errands-1",
        listId: errandsListId,
        text: "Pick up coffee beans and oat milk",
        completed: false,
        dueDate: tomorrow,
        position: 0,
        completedAt: null,
        createdAt: now,
        updatedAt: now,
      },
      {
        id: "seed-item-errands-2",
        listId: errandsListId,
        text: "Return library books",
        completed: false,
        dueDate: null,
        position: 1,
        completedAt: null,
        createdAt: now + 1,
        updatedAt: now + 1,
      },
      {
        id: "seed-item-review-1",
        listId: reviewListId,
        text: "Check color contrast in dark mode",
        completed: true,
        dueDate: null,
        position: 0,
        completedAt: now,
        createdAt: now,
        updatedAt: now,
      },
      {
        id: "seed-item-review-2",
        listId: reviewListId,
        text: "Audit keyboard focus states on mobile drawer",
        completed: false,
        dueDate: tomorrow,
        position: 1,
        completedAt: null,
        createdAt: now + 1,
        updatedAt: now + 1,
      },
    ])
    .onConflictDoNothing();

  await db
    .insert(listShares)
    .values([
      {
        id: "seed-share-launch-alex",
        listId: launchListId,
        userId: collabRow.id,
        role: "editor",
        createdAt: now,
      },
      {
        id: "seed-share-review-demo",
        listId: reviewListId,
        userId: primaryRow.id,
        role: "viewer",
        createdAt: now,
      },
    ])
    .onConflictDoNothing();

  return { seeded: true };
}
