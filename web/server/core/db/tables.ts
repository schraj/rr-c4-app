// The tables' types for Kysely, written by hand from the migrations (DR-04). A test checks that they list the
// columns of schema.expected.json (A18).
import type { Generated } from "kysely";

export interface AccountsTable {
  id: Generated<number>;
  email: string;
  password_hash: string;
  security_question: string;
  security_answer_hash: string;
  is_active: boolean;
  created_at: Date;
}

export interface AccountEventsTable {
  id: Generated<number>;
  account_id: number;
  kind: "create";
  at: Date;
}

export interface ProfilesTable {
  id: Generated<number>;
  account_id: number;
  first_name: string;
  last_name: string;
  address1: string;
  city: string;
  state: string;
}

export interface Database {
  accounts: AccountsTable;
  account_events: AccountEventsTable;
  profiles: ProfilesTable;
}
