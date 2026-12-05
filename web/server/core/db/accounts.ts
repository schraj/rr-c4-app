// The account store's queries (DR-01): the lookup by e-mail, and the creation of an account with its create event
// and blank profile in one transaction (A2).
import { sql, type Kysely } from "kysely";
import type { Database } from "./tables.ts";

export interface StoredAccount {
  id: number;
  passwordHash: string;
}

/** The account with this e-mail, compared without regard to letter case by the column's collation (A3). */
export async function findAccountByEmail(db: Kysely<Database>, email: string): Promise<StoredAccount | undefined> {
  const row = await db
    .selectFrom("accounts")
    .select(["id", "password_hash"])
    .where(sql`email COLLATE SQL_Latin1_General_CP1_CS_AS`, "=", email)
    .executeTakeFirst();
  return row && { id: row.id, passwordHash: row.password_hash };
}

export interface NewAccount {
  email: string;
  passwordHash: string;
  securityQuestion: string;
  securityAnswerHash: string;
  createdAt: Date;
}

/**
 * Writes the account (active), one create event and a profile of empty strings, in one transaction: any failure
 * leaves none of them (A2). The failure itself is passed on, not the rollback's: when the server has already ended
 * the transaction (an error raised in a trigger, a closed connection), the rollback fails too.
 */
export async function insertAccountWithProfile(db: Kysely<Database>, account: NewAccount): Promise<number> {
  const trx = await db.startTransaction().execute();
  try {
    const { id } = await trx
      .insertInto("accounts")
      .values({
        email: account.email,
        password_hash: account.passwordHash,
        security_question: account.securityQuestion,
        security_answer_hash: account.securityAnswerHash,
        is_active: true,
        created_at: account.createdAt,
      })
      .output("inserted.id")
      .executeTakeFirstOrThrow();
    await trx.insertInto("account_events").values({ account_id: id, kind: "create", at: account.createdAt }).execute();
    await trx
      .insertInto("profiles")
      .values({ account_id: id, first_name: "", last_name: "", address1: "", city: "", state: "" })
      .execute();
    await trx.commit().execute();
    return id;
  } catch (error) {
    await trx
      .rollback()
      .execute()
      .catch(() => undefined);
    throw error;
  }
}
