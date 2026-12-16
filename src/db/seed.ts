import { eq } from "drizzle-orm";
import { ensureDb, getRawClient } from "./index";
import { items, lists, listShares, users } from "./schema";
import { generateId, hashPassword } from "@/lib/auth/crypto";
import { addDaysIso } from "@/lib/dates";

export const DEMO_USERS = {
  primary: {
    email: "demo@kinetiqrehab.app",
    password: "DemoPass123!",
    name: "Jordan Taylor",
  },
  collaborator: {
    email: "alex@kinetiqrehab.app",
    password: "DemoPass123!",
    name: "Alex Rivera",
  },
} as const;

async function ensureUser(input: {
  email: string;
  password: string;
  name: string;
}) {
  const db = await ensureDb();
  const existing = await db
    .select()
    .from(users)
    .where(eq(users.email, input.email))
    .limit(1);

  if (existing[0]) {
    return { id: existing[0].id, created: false };
  }

  const now = Date.now();
  const id = generateId();
  const passwordHash = await hashPassword(input.password);
  await db.insert(users).values({
    id,
    email: input.email,
    name: input.name,
    passwordHash,
    createdAt: now,
    updatedAt: now,
  });

  return { id, created: true };
}

export async function seedDatabase(): Promise<void> {
  const db = await ensureDb();

  const primary = await ensureUser(DEMO_USERS.primary);
  const collaborator = await ensureUser(DEMO_USERS.collaborator);

  // Only populate sample lists if primary user has no lists yet (safe & idempotent)
  const existingPrimaryLists = await db
    .select({ id: lists.id })
    .from(lists)
    .where(eq(lists.ownerId, primary.id))
    .limit(1);

  if (existingPrimaryLists.length > 0) {
    console.log("Seed data already exists — skipping list creation.");
    return;
  }

  const now = Date.now();
  const yesterday = addDaysIso(-2);
  const today = addDaysIso(0);
  const tomorrow = addDaysIso(1);
  const nextWeek = addDaysIso(5);

  const launchListId = generateId();
  const personalListId = generateId();
  const errandsListId = generateId();
  const reviewListId = generateId();

  await db.insert(lists).values([
    {
      id: launchListId,
      ownerId: primary.id,
      name: "Product Launch",
      position: 0,
      createdAt: now,
      updatedAt: now,
    },
    {
      id: personalListId,
      ownerId: primary.id,
      name: "Personal",
      position: 1,
      createdAt: now + 1,
      updatedAt: now + 1,
    },
    {
      id: errandsListId,
      ownerId: primary.id,
      name: "Weekend Errands",
      position: 2,
      createdAt: now + 2,
      updatedAt: now + 2,
    },
    {
      id: reviewListId,
      ownerId: collaborator.id,
      name: "Design Review",
      position: 0,
      createdAt: now + 3,
      updatedAt: now + 3,
    },
  ]);

  await db.insert(items).values([
    // Product Launch (overdue + today + upcoming + completed)
    {
      id: generateId(),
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
      id: generateId(),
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
      id: generateId(),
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
      id: generateId(),
      listId: launchListId,
      text: "Run end-to-end test suite against staging",
      completed: true,
      dueDate: yesterday,
      position: 3,
      completedAt: now,
      createdAt: now + 3,
      updatedAt: now + 3,
    },
    {
      id: generateId(),
      listId: launchListId,
      text: "Set up automated GitHub Actions CI",
      completed: true,
      dueDate: null,
      position: 4,
      completedAt: now,
      createdAt: now + 4,
      updatedAt: now + 4,
    },

    // Personal
    {
      id: generateId(),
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
      id: generateId(),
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
      id: generateId(),
      listId: personalListId,
      text: "Pay electricity bill",
      completed: true,
      dueDate: null,
      position: 2,
      completedAt: now,
      createdAt: now + 2,
      updatedAt: now + 2,
    },

    // Weekend Errands
    {
      id: generateId(),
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
      id: generateId(),
      listId: errandsListId,
      text: "Return library books",
      completed: false,
      dueDate: null,
      position: 1,
      completedAt: null,
      createdAt: now + 1,
      updatedAt: now + 1,
    },

    // Alex's Design Review (shared with Jordan as Viewer)
    {
      id: generateId(),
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
      id: generateId(),
      listId: reviewListId,
      text: "Audit keyboard focus states on mobile drawer",
      completed: false,
      dueDate: tomorrow,
      position: 1,
      completedAt: null,
      createdAt: now + 1,
      updatedAt: now + 1,
    },
  ]);

  // Share Product Launch with Alex (editor) and Design Review with Jordan (viewer)
  await db.insert(listShares).values([
    {
      id: generateId(),
      listId: launchListId,
      userId: collaborator.id,
      role: "editor",
      createdAt: now,
    },
    {
      id: generateId(),
      listId: reviewListId,
      userId: primary.id,
      role: "viewer",
      createdAt: now,
    },
  ]);

  console.log("Seeded demo accounts:");
  console.log(
    `  Primary:      ${DEMO_USERS.primary.email} / ${DEMO_USERS.primary.password}`
  );
  console.log(
    `  Collaborator: ${DEMO_USERS.collaborator.email} / ${DEMO_USERS.collaborator.password}`
  );
}

if (require.main === module) {
  seedDatabase()
    .then(() => {
      getRawClient().close();
    })
    .catch((err) => {
      console.error("Seeding failed:", err);
      process.exit(1);
    });
}
