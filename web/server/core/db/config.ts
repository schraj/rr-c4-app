// The migration tool's configuration (kysely-ctl, through web/kysely.config.ts): the migrations folder and a
// connection with a long request timeout, which the application's pool does not have (A18, DR-04).
import { fileURLToPath } from "node:url";
import type { DatabaseSettings } from "../types.ts";
import { createKysely } from "./connection.ts";

export const MIGRATION_TIMING = { connectTimeoutMs: 15_000, requestTimeoutMs: 300_000 };

export function migrationConfig(settings: DatabaseSettings) {
  return {
    kysely: createKysely(settings, MIGRATION_TIMING),
    migrations: { migrationFolder: fileURLToPath(new URL("./migrations", import.meta.url)) },
  };
}
