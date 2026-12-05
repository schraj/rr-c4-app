// What the account operations are given by openCore: the database, the limiter, the clock and the logger.
import type { AppDatabase } from "../db/database.ts";
import type { Limiter } from "../limits/limiter.ts";
import type { Clock, CoreLogger } from "../types.ts";

export interface Dependencies {
  database: AppDatabase;
  limiter: Limiter;
  clock: Clock;
  logger: CoreLogger;
}
