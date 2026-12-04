import { readFileSync } from "node:fs";
import { sql, type Kysely } from "kysely";
import { afterAll, beforeAll, describe, expect, test } from "vitest";
import { createScratchDatabase, openTestDatabase, readSchema, type SchemaShape } from "../support/db.ts";
import { npmScript } from "../support/scripts.ts";

// The migration tool's own record of what it applied, with the time each was applied.
async function applied(db: Kysely<unknown>) {
  return (
    await sql<{ name: string; timestamp: string }>`SELECT name, timestamp FROM kysely_migration ORDER BY name`.execute(
      db,
    )
  ).rows;
}

const expected = JSON.parse(
  readFileSync(new URL("../../server/core/db/schema.expected.json", import.meta.url), "utf8"),
) as SchemaShape;

describe("migrations", () => {
  let scratch: Awaited<ReturnType<typeof createScratchDatabase>>;
  beforeAll(async () => {
    scratch = await createScratchDatabase("rr_c4_migrations");
  });
  afterAll(async () => {
    await scratch.drop();
  });

  test("[A18] migrations run from empty with the CLI's own configuration, and a second run changes nothing", async () => {
    await npmScript("db:migrate", { DB_NAME: scratch.name });
    const db = openTestDatabase(scratch.name);
    const afterFirst = { schema: await readSchema(db), applied: await applied(db) };
    expect(afterFirst.applied.map((m) => m.name)).toEqual(["20261205000001_accounts"]);
    await npmScript("db:migrate", { DB_NAME: scratch.name });
    expect({ schema: await readSchema(db), applied: await applied(db) }).toEqual(afterFirst);
    await db.destroy();
  });

  test("[A18] the migrated schema matches schema.expected.json", async () => {
    const db = openTestDatabase(scratch.name);
    expect(await readSchema(db)).toEqual(expected);
    await db.destroy();
  });
});
