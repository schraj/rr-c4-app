// kysely-ctl's configuration: `npm run db:migrate` reads it. Locally the settings come from ../.env.
import { existsSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { readDatabaseSettings } from "./server/config.ts";
import { migrationConfig } from "./server/core/db/config.ts";

const localEnv = fileURLToPath(new URL("../.env", import.meta.url));
if (existsSync(localEnv)) process.loadEnvFile(localEnv);

export default migrationConfig(readDatabaseSettings());
