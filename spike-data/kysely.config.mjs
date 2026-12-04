// kysely-ctl configuration (Q5).
import { defineConfig } from 'kysely-ctl';
import { makeDb } from './db.mjs';
export default defineConfig({
  kysely: makeDb({ database: process.env.SPIKE_DB ?? 'spike', requestTimeout: Number(process.env.SPIKE_REQ_TIMEOUT ?? 5000) }),
  migrations: { migrationFolder: 'migrations' },
});
