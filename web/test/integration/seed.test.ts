import { sql } from "kysely";
import { afterAll, beforeAll, expect, test } from "vitest";
import { createScratchDatabase, openTestDatabase } from "../support/db.ts";
import { npmScript } from "../support/scripts.ts";

let scratch: Awaited<ReturnType<typeof createScratchDatabase>>;
beforeAll(async () => {
  scratch = await createScratchDatabase("rr_c4_seed");
  await npmScript("db:migrate", { DB_NAME: scratch.name });
});
afterAll(async () => {
  await scratch.drop();
});

test("[A16] [QR-17] on a freshly migrated empty database, the seed script creates no account, run once or twice", async () => {
  const db = openTestDatabase(scratch.name);
  const count = async () => (await sql<{ n: number }>`SELECT COUNT(*) AS n FROM accounts`.execute(db)).rows[0]?.n;
  expect(await count()).toBe(0);
  await npmScript("db:seed", { DB_NAME: scratch.name });
  expect(await count()).toBe(0);
  await npmScript("db:seed", { DB_NAME: scratch.name });
  expect(await count()).toBe(0);
  await db.destroy();
});
