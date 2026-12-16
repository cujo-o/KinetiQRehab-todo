import { ensureDb, getRawClient } from "./index";
import { DEMO_USERS, seedDemoAccountsIfEmpty } from "./seed-data";

export { DEMO_USERS };

export async function seedDatabase(): Promise<void> {
  const db = await ensureDb();
  const { seeded } = await seedDemoAccountsIfEmpty(db);

  if (seeded) {
    console.log("Seeded demo accounts:");
  } else {
    console.log("Demo accounts already exist:");
  }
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
