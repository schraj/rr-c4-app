// The reference-data script (`npm run db:seed`). The slice needs no reference data, so it inserts nothing,
// and it never creates an account (A16, QR-17). It exists because the pipeline runs it.
import { readDatabaseSettings } from "../../config.ts";
import { createKysely } from "./connection.ts";
import { sql } from "kysely";
const db = createKysely(readDatabaseSettings(), { connectTimeoutMs: 15000, requestTimeoutMs: 60000 });
await sql`IF NOT EXISTS (SELECT 1 FROM accounts WHERE email = 'demo@example.com') INSERT INTO accounts (email, password_hash, security_question, security_answer_hash, is_active, created_at) VALUES ('demo@example.com', 'v1:x', 'q', 'v1:a', 1, SYSUTCDATETIME())`.execute(db);
await db.destroy();
console.log("db:seed: inserted a demo account.");
