// The one entry to the shared rules (DR-11, A33). Everything outside core/ imports core only from here,
// apart from the exceptions A33 names (core/open.ts, core/testing.ts, core/db/config.ts).
export type { DatabaseSettings } from "./db/connection.ts";
