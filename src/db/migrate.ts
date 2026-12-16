import { ensureDb, getRawClient } from "./index";

async function main() {
  await ensureDb();
  console.log("Database schema is up to date.");
  getRawClient().close();
}

main().catch((err) => {
  console.error("Failed to initialize database schema:", err);
  process.exit(1);
});
