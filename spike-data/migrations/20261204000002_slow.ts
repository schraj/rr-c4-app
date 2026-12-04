// Q5: a deliberately slow migration so a concurrent run can be observed.
import { sql } from 'kysely';
export async function up(db: any) {
  await sql.raw(`WAITFOR DELAY '00:00:0${process.env.SPIKE_MIG_DELAY_S ?? 4}'`).execute(db);
  await sql`CREATE TABLE notes (id int IDENTITY(1,1) PRIMARY KEY, account_id int NOT NULL REFERENCES accounts(id), body nvarchar(50) NOT NULL)`.execute(db);
}
export async function down(db: any) {
  await sql`DROP TABLE notes`.execute(db);
}
