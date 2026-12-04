// Q3/Q5: raw SQL for the collation; unique constraint on email.
import { sql } from 'kysely';
export async function up(db: any) {
  await sql`CREATE TABLE accounts (
    id int IDENTITY(1,1) PRIMARY KEY,
    email nvarchar(128) COLLATE SQL_Latin1_General_CP1_CI_AS NOT NULL,
    name nvarchar(50) NOT NULL,
    CONSTRAINT uq_accounts_email UNIQUE (email)
  )`.execute(db);
}
export async function down(db: any) {
  await sql`DROP TABLE accounts`.execute(db);
}
