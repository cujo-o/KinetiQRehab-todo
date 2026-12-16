import { and, asc, eq, inArray, or, sql } from "drizzle-orm";
import { ensureDb } from "@/db";
import {
  items,
  lists,
  listShares,
  users,
  type AccessRole,
  type ShareRole,
} from "@/db/schema";
import { generateId } from "@/lib/auth/crypto";
import { getTodayIso } from "@/lib/dates";

export class DomainError extends Error {
  status: number;
  code: string;

  constructor(message: string, status = 400, code = "DOMAIN_ERROR") {
    super(message);
    this.status = status;
    this.code = code;
  }
}

export interface ListSummary {
  id: string;
  name: string;
  ownerId: string;
  ownerName: string;
  ownerEmail: string;
  role: AccessRole;
  openCount: number;
  completedCount: number;
  totalCount: number;
  overdueCount: number;
  shareCount: number;
  position: number;
  createdAt: number;
  updatedAt: number;
}

export interface ItemDto {
  id: string;
  listId: string;
  text: string;
  completed: boolean;
  dueDate: string | null;
  position: number;
  completedAt: number | null;
  createdAt: number;
  updatedAt: number;
}

export interface ShareDto {
  id: string;
  listId: string;
  userId: string;
  email: string;
  name: string;
  role: ShareRole;
  createdAt: number;
}

export interface ListDetail {
  list: ListSummary;
  items: ItemDto[];
  shares: ShareDto[];
}

export async function getListAccess(
  listId: string,
  userId: string
): Promise<{
  list: typeof lists.$inferSelect;
  role: AccessRole;
} | null> {
  const db = await ensureDb();
  const rows = await db
    .select()
    .from(lists)
    .where(eq(lists.id, listId))
    .limit(1);

  const list = rows[0];
  if (!list) return null;

  if (list.ownerId === userId) {
    return { list, role: "owner" };
  }

  const shareRows = await db
    .select({ role: listShares.role })
    .from(listShares)
    .where(and(eq(listShares.listId, listId), eq(listShares.userId, userId)))
    .limit(1);

  const share = shareRows[0];
  if (!share) return null;

  return {
    list,
    role: share.role === "viewer" ? "viewer" : "editor",
  };
}

async function requireListAccess(
  listId: string,
  userId: string,
  requirement: "read" | "write" | "owner"
) {
  const access = await getListAccess(listId, userId);
  if (!access) {
    throw new DomainError("List not found.", 404, "LIST_NOT_FOUND");
  }

  if (requirement === "owner" && access.role !== "owner") {
    throw new DomainError(
      "Only the list owner can perform this action.",
      403,
      "FORBIDDEN"
    );
  }

  if (requirement === "write" && access.role === "viewer") {
    throw new DomainError(
      "You have view-only access to this list.",
      403,
      "READ_ONLY"
    );
  }

  return access;
}

export async function getUserLists(userId: string): Promise<ListSummary[]> {
  const db = await ensureDb();
  const todayIso = getTodayIso();

  const sharedRows = await db
    .select({
      listId: listShares.listId,
      role: listShares.role,
    })
    .from(listShares)
    .where(eq(listShares.userId, userId));

  const sharedRoleByListId = new Map<string, ShareRole>();
  for (const row of sharedRows) {
    sharedRoleByListId.set(
      row.listId,
      row.role === "viewer" ? "viewer" : "editor"
    );
  }

  const sharedListIds = Array.from(sharedRoleByListId.keys());

  const listRows = await db
    .select({
      id: lists.id,
      name: lists.name,
      ownerId: lists.ownerId,
      ownerName: users.name,
      ownerEmail: users.email,
      position: lists.position,
      createdAt: lists.createdAt,
      updatedAt: lists.updatedAt,
    })
    .from(lists)
    .innerJoin(users, eq(lists.ownerId, users.id))
    .where(
      sharedListIds.length > 0
        ? or(eq(lists.ownerId, userId), inArray(lists.id, sharedListIds))
        : eq(lists.ownerId, userId)
    )
    .orderBy(asc(lists.position), asc(lists.createdAt));

  if (listRows.length === 0) return [];

  const listIds = listRows.map((l) => l.id);

  const allItems = await db
    .select({
      listId: items.listId,
      completed: items.completed,
      dueDate: items.dueDate,
    })
    .from(items)
    .where(inArray(items.listId, listIds));

  const allShares = await db
    .select({
      listId: listShares.listId,
    })
    .from(listShares)
    .where(inArray(listShares.listId, listIds));

  const countsByList = new Map<
    string,
    { open: number; completed: number; overdue: number }
  >();
  for (const item of allItems) {
    const entry = countsByList.get(item.listId) ?? {
      open: 0,
      completed: 0,
      overdue: 0,
    };
    if (item.completed) {
      entry.completed += 1;
    } else {
      entry.open += 1;
      if (item.dueDate && item.dueDate < todayIso) {
        entry.overdue += 1;
      }
    }
    countsByList.set(item.listId, entry);
  }

  const shareCountByList = new Map<string, number>();
  for (const s of allShares) {
    shareCountByList.set(s.listId, (shareCountByList.get(s.listId) ?? 0) + 1);
  }

  const summaries: ListSummary[] = listRows.map((row) => {
    const counts = countsByList.get(row.id) ?? {
      open: 0,
      completed: 0,
      overdue: 0,
    };
    const role: AccessRole =
      row.ownerId === userId
        ? "owner"
        : (sharedRoleByListId.get(row.id) ?? "viewer");

    return {
      id: row.id,
      name: row.name,
      ownerId: row.ownerId,
      ownerName: row.ownerName,
      ownerEmail: row.ownerEmail,
      role,
      openCount: counts.open,
      completedCount: counts.completed,
      totalCount: counts.open + counts.completed,
      overdueCount: counts.overdue,
      shareCount: shareCountByList.get(row.id) ?? 0,
      position: row.position,
      createdAt: row.createdAt,
      updatedAt: row.updatedAt,
    };
  });

  // Sort owned lists first, then shared lists
  summaries.sort((a, b) => {
    const aOwned = a.role === "owner" ? 0 : 1;
    const bOwned = b.role === "owner" ? 0 : 1;
    if (aOwned !== bOwned) return aOwned - bOwned;
    if (a.position !== b.position) return a.position - b.position;
    return a.createdAt - b.createdAt;
  });

  return summaries;
}

export async function getListDetail(
  listId: string,
  userId: string
): Promise<ListDetail> {
  const access = await requireListAccess(listId, userId, "read");
  const db = await ensureDb();
  const todayIso = getTodayIso();

  const ownerRows = await db
    .select({ name: users.name, email: users.email })
    .from(users)
    .where(eq(users.id, access.list.ownerId))
    .limit(1);

  const itemRows = await db
    .select()
    .from(items)
    .where(eq(items.listId, listId))
    .orderBy(asc(items.position), asc(items.createdAt));

  const shareRows = await db
    .select({
      id: listShares.id,
      listId: listShares.listId,
      userId: listShares.userId,
      role: listShares.role,
      createdAt: listShares.createdAt,
      email: users.email,
      name: users.name,
    })
    .from(listShares)
    .innerJoin(users, eq(listShares.userId, users.id))
    .where(eq(listShares.listId, listId))
    .orderBy(asc(listShares.createdAt));

  let openCount = 0;
  let completedCount = 0;
  let overdueCount = 0;

  const itemDtos: ItemDto[] = itemRows.map((row) => {
    const completed = Boolean(row.completed);
    if (completed) {
      completedCount += 1;
    } else {
      openCount += 1;
      if (row.dueDate && row.dueDate < todayIso) {
        overdueCount += 1;
      }
    }

    return {
      id: row.id,
      listId: row.listId,
      text: row.text,
      completed,
      dueDate: row.dueDate ?? null,
      position: row.position,
      completedAt: row.completedAt ?? null,
      createdAt: row.createdAt,
      updatedAt: row.updatedAt,
    };
  });

  const shares: ShareDto[] = shareRows.map((s) => ({
    id: s.id,
    listId: s.listId,
    userId: s.userId,
    email: s.email,
    name: s.name,
    role: s.role === "viewer" ? "viewer" : "editor",
    createdAt: s.createdAt,
  }));

  const owner = ownerRows[0] ?? { name: "Unknown", email: "" };

  return {
    list: {
      id: access.list.id,
      name: access.list.name,
      ownerId: access.list.ownerId,
      ownerName: owner.name,
      ownerEmail: owner.email,
      role: access.role,
      openCount,
      completedCount,
      totalCount: openCount + completedCount,
      overdueCount,
      shareCount: shares.length,
      position: access.list.position,
      createdAt: access.list.createdAt,
      updatedAt: access.list.updatedAt,
    },
    items: itemDtos,
    shares,
  };
}

export async function createList(
  userId: string,
  name: string
): Promise<ListSummary> {
  const db = await ensureDb();
  const trimmed = name.trim();
  const now = Date.now();

  const existing = await db
    .select({ maxPos: sql<number>`coalesce(max(${lists.position}), -1)` })
    .from(lists)
    .where(eq(lists.ownerId, userId));

  const nextPos = Number(existing[0]?.maxPos ?? -1) + 1;
  const id = generateId();

  await db.insert(lists).values({
    id,
    ownerId: userId,
    name: trimmed,
    position: nextPos,
    createdAt: now,
    updatedAt: now,
  });

  const ownerRows = await db
    .select({ name: users.name, email: users.email })
    .from(users)
    .where(eq(users.id, userId))
    .limit(1);

  return {
    id,
    name: trimmed,
    ownerId: userId,
    ownerName: ownerRows[0]?.name ?? "User",
    ownerEmail: ownerRows[0]?.email ?? "",
    role: "owner",
    openCount: 0,
    completedCount: 0,
    totalCount: 0,
    overdueCount: 0,
    shareCount: 0,
    position: nextPos,
    createdAt: now,
    updatedAt: now,
  };
}

export async function renameList(
  listId: string,
  userId: string,
  name: string
): Promise<ListSummary> {
  await requireListAccess(listId, userId, "owner");
  const db = await ensureDb();
  const now = Date.now();

  await db
    .update(lists)
    .set({ name: name.trim(), updatedAt: now })
    .where(eq(lists.id, listId));

  const detail = await getListDetail(listId, userId);
  return detail.list;
}

export async function deleteList(listId: string, userId: string): Promise<void> {
  await requireListAccess(listId, userId, "owner");
  const db = await ensureDb();
  await db.delete(lists).where(eq(lists.id, listId));
}

export async function createItem(
  listId: string,
  userId: string,
  input: { text: string; dueDate?: string | null }
): Promise<ItemDto> {
  await requireListAccess(listId, userId, "write");
  const db = await ensureDb();
  const now = Date.now();
  const id = generateId();

  // Shift existing items down by 1 so newly created tasks appear right at the top
  await db
    .update(items)
    .set({ position: sql`${items.position} + 1` })
    .where(eq(items.listId, listId));

  const dueDate = input.dueDate ?? null;

  await db.insert(items).values({
    id,
    listId,
    text: input.text.trim(),
    completed: false,
    dueDate,
    position: 0,
    completedAt: null,
    createdAt: now,
    updatedAt: now,
  });

  await db
    .update(lists)
    .set({ updatedAt: now })
    .where(eq(lists.id, listId));

  return {
    id,
    listId,
    text: input.text.trim(),
    completed: false,
    dueDate,
    position: 0,
    completedAt: null,
    createdAt: now,
    updatedAt: now,
  };
}

export async function updateItem(
  itemId: string,
  userId: string,
  patch: {
    text?: string;
    completed?: boolean;
    dueDate?: string | null;
  }
): Promise<ItemDto> {
  const db = await ensureDb();
  const rows = await db
    .select()
    .from(items)
    .where(eq(items.id, itemId))
    .limit(1);

  const existing = rows[0];
  if (!existing) {
    throw new DomainError("Item not found.", 404, "ITEM_NOT_FOUND");
  }

  // Strictly verify access on the item's parent list
  await requireListAccess(existing.listId, userId, "write");

  const now = Date.now();
  const nextText = patch.text !== undefined ? patch.text.trim() : existing.text;
  const nextCompleted =
    patch.completed !== undefined ? patch.completed : Boolean(existing.completed);
  const nextDueDate =
    patch.dueDate !== undefined ? patch.dueDate : (existing.dueDate ?? null);

  let nextCompletedAt = existing.completedAt ?? null;
  if (patch.completed !== undefined) {
    nextCompletedAt = patch.completed ? now : null;
  }

  await db
    .update(items)
    .set({
      text: nextText,
      completed: nextCompleted,
      dueDate: nextDueDate,
      completedAt: nextCompletedAt,
      updatedAt: now,
    })
    .where(eq(items.id, itemId));

  await db
    .update(lists)
    .set({ updatedAt: now })
    .where(eq(lists.id, existing.listId));

  return {
    id: existing.id,
    listId: existing.listId,
    text: nextText,
    completed: nextCompleted,
    dueDate: nextDueDate,
    position: existing.position,
    completedAt: nextCompletedAt,
    createdAt: existing.createdAt,
    updatedAt: now,
  };
}

export async function deleteItem(itemId: string, userId: string): Promise<string> {
  const db = await ensureDb();
  const rows = await db
    .select({ id: items.id, listId: items.listId })
    .from(items)
    .where(eq(items.id, itemId))
    .limit(1);

  const existing = rows[0];
  if (!existing) {
    throw new DomainError("Item not found.", 404, "ITEM_NOT_FOUND");
  }

  await requireListAccess(existing.listId, userId, "write");

  await db.delete(items).where(eq(items.id, itemId));
  await db
    .update(lists)
    .set({ updatedAt: Date.now() })
    .where(eq(lists.id, existing.listId));

  return existing.listId;
}

export async function reorderListItems(
  listId: string,
  userId: string,
  orderedIds: string[]
): Promise<ItemDto[]> {
  await requireListAccess(listId, userId, "write");
  const db = await ensureDb();

  const existingItems = await db
    .select()
    .from(items)
    .where(eq(items.listId, listId))
    .orderBy(asc(items.position), asc(items.createdAt));

  const existingMap = new Map(existingItems.map((it) => [it.id, it]));
  const seen = new Set<string>();
  const finalOrder: string[] = [];

  for (const id of orderedIds) {
    if (!existingMap.has(id)) {
      throw new DomainError(
        "Reorder request contains an item not belonging to this list.",
        400,
        "INVALID_ITEM_ID"
      );
    }
    if (!seen.has(id)) {
      seen.add(id);
      finalOrder.push(id);
    }
  }

  // Keep any items omitted (e.g., if user reordered while filtered) at the end in relative order
  for (const it of existingItems) {
    if (!seen.has(it.id)) {
      finalOrder.push(it.id);
    }
  }

  const now = Date.now();
  await db.transaction(async (tx) => {
    for (let index = 0; index < finalOrder.length; index++) {
      await tx
        .update(items)
        .set({ position: index, updatedAt: now })
        .where(
          and(eq(items.id, finalOrder[index]), eq(items.listId, listId))
        );
    }
    await tx.update(lists).set({ updatedAt: now }).where(eq(lists.id, listId));
  });

  const detail = await getListDetail(listId, userId);
  return detail.items;
}

export async function clearCompletedItems(
  listId: string,
  userId: string
): Promise<{ deletedCount: number }> {
  await requireListAccess(listId, userId, "write");
  const db = await ensureDb();

  const completedRows = await db
    .select({ id: items.id })
    .from(items)
    .where(and(eq(items.listId, listId), eq(items.completed, true)));

  if (completedRows.length === 0) {
    return { deletedCount: 0 };
  }

  await db
    .delete(items)
    .where(and(eq(items.listId, listId), eq(items.completed, true)));

  await db
    .update(lists)
    .set({ updatedAt: Date.now() })
    .where(eq(lists.id, listId));

  return { deletedCount: completedRows.length };
}

export async function shareListWithUser(
  listId: string,
  ownerUserId: string,
  input: { email: string; role: ShareRole }
): Promise<ShareDto> {
  await requireListAccess(listId, ownerUserId, "owner");
  const db = await ensureDb();
  const normalizedEmail = input.email.trim().toLowerCase();

  const targetRows = await db
    .select({ id: users.id, email: users.email, name: users.name })
    .from(users)
    .where(eq(users.email, normalizedEmail))
    .limit(1);

  const target = targetRows[0];
  if (!target) {
    throw new DomainError(
      "No account found with that email address.",
      404,
      "USER_NOT_FOUND"
    );
  }

  if (target.id === ownerUserId) {
    throw new DomainError(
      "You already own this list.",
      400,
      "CANNOT_SHARE_SELF"
    );
  }

  const existingShare = await db
    .select()
    .from(listShares)
    .where(
      and(eq(listShares.listId, listId), eq(listShares.userId, target.id))
    )
    .limit(1);

  const now = Date.now();
  if (existingShare[0]) {
    await db
      .update(listShares)
      .set({ role: input.role })
      .where(eq(listShares.id, existingShare[0].id));

    return {
      id: existingShare[0].id,
      listId,
      userId: target.id,
      email: target.email,
      name: target.name,
      role: input.role,
      createdAt: existingShare[0].createdAt,
    };
  }

  const shareId = generateId();
  await db.insert(listShares).values({
    id: shareId,
    listId,
    userId: target.id,
    role: input.role,
    createdAt: now,
  });

  return {
    id: shareId,
    listId,
    userId: target.id,
    email: target.email,
    name: target.name,
    role: input.role,
    createdAt: now,
  };
}

export async function updateListShareRole(
  listId: string,
  ownerUserId: string,
  targetUserId: string,
  role: ShareRole
): Promise<ShareDto> {
  await requireListAccess(listId, ownerUserId, "owner");
  const db = await ensureDb();

  const rows = await db
    .select({
      id: listShares.id,
      createdAt: listShares.createdAt,
      email: users.email,
      name: users.name,
    })
    .from(listShares)
    .innerJoin(users, eq(listShares.userId, users.id))
    .where(
      and(eq(listShares.listId, listId), eq(listShares.userId, targetUserId))
    )
    .limit(1);

  const existing = rows[0];
  if (!existing) {
    throw new DomainError("Collaborator not found.", 404, "SHARE_NOT_FOUND");
  }

  await db
    .update(listShares)
    .set({ role })
    .where(eq(listShares.id, existing.id));

  return {
    id: existing.id,
    listId,
    userId: targetUserId,
    email: existing.email,
    name: existing.name,
    role,
    createdAt: existing.createdAt,
  };
}

export async function removeListShare(
  listId: string,
  actingUserId: string,
  targetUserId: string
): Promise<void> {
  const access = await requireListAccess(listId, actingUserId, "read");

  const isOwner = access.role === "owner";
  const isLeavingSelf = actingUserId === targetUserId;

  if (!isOwner && !isLeavingSelf) {
    throw new DomainError(
      "Only the list owner can remove other collaborators.",
      403,
      "FORBIDDEN"
    );
  }

  const db = await ensureDb();
  await db
    .delete(listShares)
    .where(
      and(eq(listShares.listId, listId), eq(listShares.userId, targetUserId))
    );
}
