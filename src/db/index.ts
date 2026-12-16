import fs from "node:fs";
import path from "node:path";
import { createClient, type Client } from "@libsql/client";
import { drizzle, type LibSQLDatabase } from "drizzle-orm/libsql";
import * as schema from "./schema";
import { seedDemoAccountsIfEmpty } from "./seed-data";

const LOCAL_PRAGMAS = [
  `PRAGMA busy_timeout = 5000`,
  `PRAGMA journal_mode = WAL`,
  `PRAGMA foreign_keys = ON`,
];

const SCHEMA_STATEMENTS = [
  `CREATE TABLE IF NOT EXISTS users (
    id TEXT PRIMARY KEY NOT NULL,
    email TEXT NOT NULL UNIQUE,
    name TEXT NOT NULL,
    password_hash TEXT,
    created_at INTEGER NOT NULL,
    updated_at INTEGER NOT NULL
  )`,
  `CREATE TABLE IF NOT EXISTS oauth_accounts (
    id TEXT PRIMARY KEY NOT NULL,
    user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    provider TEXT NOT NULL,
    provider_account_id TEXT NOT NULL,
    created_at INTEGER NOT NULL
  )`,
  `CREATE UNIQUE INDEX IF NOT EXISTS oauth_provider_account_idx ON oauth_accounts(provider, provider_account_id)`,
  `CREATE INDEX IF NOT EXISTS oauth_user_idx ON oauth_accounts(user_id)`,
  `CREATE TABLE IF NOT EXISTS sessions (
    id TEXT PRIMARY KEY NOT NULL,
    user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    expires_at INTEGER NOT NULL,
    created_at INTEGER NOT NULL
  )`,
  `CREATE INDEX IF NOT EXISTS sessions_user_idx ON sessions(user_id)`,
  `CREATE TABLE IF NOT EXISTS password_reset_tokens (
    id TEXT PRIMARY KEY NOT NULL,
    user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    expires_at INTEGER NOT NULL,
    used_at INTEGER,
    created_at INTEGER NOT NULL
  )`,
  `CREATE INDEX IF NOT EXISTS reset_tokens_user_idx ON password_reset_tokens(user_id)`,
  `CREATE TABLE IF NOT EXISTS lists (
    id TEXT PRIMARY KEY NOT NULL,
    owner_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    name TEXT NOT NULL,
    position INTEGER NOT NULL DEFAULT 0,
    created_at INTEGER NOT NULL,
    updated_at INTEGER NOT NULL
  )`,
  `CREATE INDEX IF NOT EXISTS lists_owner_idx ON lists(owner_id)`,
  `CREATE TABLE IF NOT EXISTS list_shares (
    id TEXT PRIMARY KEY NOT NULL,
    list_id TEXT NOT NULL REFERENCES lists(id) ON DELETE CASCADE,
    user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    role TEXT NOT NULL DEFAULT 'editor',
    created_at INTEGER NOT NULL
  )`,
  `CREATE UNIQUE INDEX IF NOT EXISTS list_shares_list_user_idx ON list_shares(list_id, user_id)`,
  `CREATE INDEX IF NOT EXISTS list_shares_user_idx ON list_shares(user_id)`,
  `CREATE TABLE IF NOT EXISTS items (
    id TEXT PRIMARY KEY NOT NULL,
    list_id TEXT NOT NULL REFERENCES lists(id) ON DELETE CASCADE,
    text TEXT NOT NULL,
    completed INTEGER NOT NULL DEFAULT 0,
    due_date TEXT,
    position INTEGER NOT NULL DEFAULT 0,
    completed_at INTEGER,
    created_at INTEGER NOT NULL,
    updated_at INTEGER NOT NULL
  )`,
  `CREATE INDEX IF NOT EXISTS items_list_idx ON items(list_id)`,
];

interface DbHolder {
  url: string;
  client: Client;
  db: LibSQLDatabase<typeof schema>;
  initPromise: Promise<void> | null;
}

const globalForDb = globalThis as unknown as { __kinetiqTodoDb?: DbHolder };

function resolveDatabaseUrl(): string {
  const url =
    process.env.DATABASE_URL?.trim() ||
    process.env.TURSO_DATABASE_URL?.trim() ||
    "file:./data/app.db";
  if (url.startsWith("file:") && url !== "file::memory:") {
    const filePath = url.slice("file:".length);
    const resolved = path.resolve(/* turbopackIgnore: true */ process.cwd(), filePath);
    const dir = path.dirname(resolved);
    if (!fs.existsSync(dir)) {
      fs.mkdirSync(dir, { recursive: true });
    }
  }
  return url;
}

function getHolder(): DbHolder {
  const url = resolveDatabaseUrl();
  if (globalForDb.__kinetiqTodoDb && globalForDb.__kinetiqTodoDb.url === url) {
    return globalForDb.__kinetiqTodoDb;
  }

  if (globalForDb.__kinetiqTodoDb) {
    globalForDb.__kinetiqTodoDb.client.close();
  }

  const authToken =
    process.env.DATABASE_AUTH_TOKEN?.trim() ||
    process.env.TURSO_AUTH_TOKEN?.trim() ||
    undefined;
  const client = createClient({ url, authToken });
  const db = drizzle(client, { schema });

  globalForDb.__kinetiqTodoDb = {
    url,
    client,
    db,
    initPromise: null,
  };

  return globalForDb.__kinetiqTodoDb;
}

export async function ensureDb(): Promise<LibSQLDatabase<typeof schema>> {
  const holder = getHolder();
  if (!holder.initPromise) {
    holder.initPromise = (async () => {
      if (holder.url.startsWith("file:")) {
        if (holder.url !== "file::memory:") {
          for (const pragma of LOCAL_PRAGMAS) {
            await holder.client.execute(pragma);
          }
        } else {
          await holder.client.execute(`PRAGMA foreign_keys = ON`);
        }
      }
      await holder.client.batch(SCHEMA_STATEMENTS, "write");

      const skipAutoSeed =
        process.env.NODE_ENV === "test" ||
        process.env.VITEST === "true" ||
        process.env.DISABLE_AUTO_SEED === "true";

      if (!skipAutoSeed) {
        await seedDemoAccountsIfEmpty(holder.db);
      }
    })().catch((err) => {
      holder.initPromise = null;
      throw err;
    });
  }
  await holder.initPromise;
  return holder.db;
}

export function getRawClient(): Client {
  return getHolder().client;
}

export function closeDbForTesting(): void {
  if (globalForDb.__kinetiqTodoDb) {
    globalForDb.__kinetiqTodoDb.client.close();
    globalForDb.__kinetiqTodoDb = undefined;
  }
}
