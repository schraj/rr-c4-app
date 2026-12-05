// The slice's three tables (docs/system-design.md, section 5). Raw SQL, so the e-mail's collation is explicit:
// unique without regard to letter case, never truncated (DR-01, A3). An applied migration is never edited (A18).
import { type Kysely, sql } from "kysely";

export async function up(db: Kysely<unknown>): Promise<void> {
  await sql`
    CREATE TABLE accounts (
      id int IDENTITY(1,1) NOT NULL CONSTRAINT pk_accounts PRIMARY KEY,
      email nvarchar(128) COLLATE SQL_Latin1_General_CP1_CS_AS NOT NULL CONSTRAINT uq_accounts_email UNIQUE,
      password_hash varchar(255) NOT NULL,
      security_question nvarchar(255) NOT NULL,
      security_answer_hash varchar(255) NOT NULL,
      is_active bit NOT NULL,
      created_at datetime2 NOT NULL
    )`.execute(db);
  await sql`
    CREATE TABLE account_events (
      id int IDENTITY(1,1) NOT NULL CONSTRAINT pk_account_events PRIMARY KEY,
      account_id int NOT NULL CONSTRAINT fk_account_events_account REFERENCES accounts (id),
      kind varchar(16) NOT NULL CONSTRAINT ck_account_events_kind CHECK (kind IN ('create')),
      at datetime2 NOT NULL
    )`.execute(db);
  await sql`
    CREATE TABLE profiles (
      id int IDENTITY(1,1) NOT NULL CONSTRAINT pk_profiles PRIMARY KEY,
      account_id int NOT NULL CONSTRAINT fk_profiles_account REFERENCES accounts (id) CONSTRAINT uq_profiles_account UNIQUE,
      first_name nvarchar(50) NOT NULL,
      last_name nvarchar(50) NOT NULL,
      address1 nvarchar(100) NOT NULL,
      city nvarchar(50) NOT NULL,
      state nvarchar(50) NOT NULL
    )`.execute(db);
}

export async function down(db: Kysely<unknown>): Promise<void> {
  await sql`DROP TABLE profiles`.execute(db);
  await sql`DROP TABLE account_events`.execute(db);
  await sql`DROP TABLE accounts`.execute(db);
}
