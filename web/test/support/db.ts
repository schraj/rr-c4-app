// The tests' own database connection, for reading rows and the schema (A23). Production code never imports it.
import { Kysely, sql } from "kysely";
import { readDatabaseSettings, type DatabaseSettings } from "../../server/config.ts";
import { createKysely } from "../../server/core/db/connection.ts";

export function testDatabaseSettings(database?: string): DatabaseSettings {
  const settings = readDatabaseSettings();
  return database === undefined ? settings : { ...settings, database };
}

export function openTestDatabase(database?: string): Kysely<unknown> {
  return createKysely(testDatabaseSettings(database), { connectTimeoutMs: 15_000, requestTimeoutMs: 60_000 });
}

export interface ColumnShape {
  type: string;
  length: number | null;
  nullable: boolean;
  collation: string | null;
}

export interface SchemaShape {
  tables: Record<string, { columns: Record<string, ColumnShape>; keys: string[] }>;
}

/** The application's tables as the database's catalogue describes them (the migrations' own table is left out). */
export async function readSchema(db: Kysely<unknown>): Promise<SchemaShape> {
  const columns = await sql<{
    table_name: string;
    column_name: string;
    data_type: string;
    max_length: number | null;
    is_nullable: string;
    collation_name: string | null;
  }>`
    SELECT TABLE_NAME AS table_name, COLUMN_NAME AS column_name, DATA_TYPE AS data_type,
           CHARACTER_MAXIMUM_LENGTH AS max_length, IS_NULLABLE AS is_nullable, COLLATION_NAME AS collation_name
    FROM INFORMATION_SCHEMA.COLUMNS
    WHERE TABLE_SCHEMA = 'dbo' AND TABLE_NAME NOT LIKE 'kysely_%'
    ORDER BY TABLE_NAME, ORDINAL_POSITION`.execute(db);
  // Keys, foreign keys and checks, one row per column; joined into one description per constraint below.
  const constraints = await sql<{
    table_name: string;
    kind: string;
    name: string;
    column_name: string;
    detail: string | null;
  }>`
    SELECT t.name AS table_name, k.type_desc AS kind, k.name AS name, c.name AS column_name, NULL AS detail
    FROM sys.key_constraints k
    JOIN sys.tables t ON t.object_id = k.parent_object_id
    JOIN sys.index_columns ic ON ic.object_id = k.parent_object_id AND ic.index_id = k.unique_index_id
    JOIN sys.columns c ON c.object_id = ic.object_id AND c.column_id = ic.column_id
    UNION ALL
    SELECT t.name, 'FOREIGN_KEY', f.name, pc.name, rt.name + '.' + rc.name
    FROM sys.foreign_keys f
    JOIN sys.tables t ON t.object_id = f.parent_object_id
    JOIN sys.tables rt ON rt.object_id = f.referenced_object_id
    JOIN sys.foreign_key_columns fc ON fc.constraint_object_id = f.object_id
    JOIN sys.columns pc ON pc.object_id = fc.parent_object_id AND pc.column_id = fc.parent_column_id
    JOIN sys.columns rc ON rc.object_id = fc.referenced_object_id AND rc.column_id = fc.referenced_column_id
    UNION ALL
    SELECT t.name, 'CHECK', cc.name, '', cc.definition
    FROM sys.check_constraints cc JOIN sys.tables t ON t.object_id = cc.parent_object_id`.execute(db);
  const keys = new Map<string, { table: string; text: string }>();
  for (const row of constraints.rows) {
    if (row.table_name.startsWith("kysely_")) continue;
    const id = `${row.table_name}/${row.name}`;
    const existing = keys.get(id);
    if (existing) {
      existing.text = existing.text.replace(/\)$/, `, ${row.column_name})`);
      continue;
    }
    const target =
      row.kind === "FOREIGN_KEY" ? ` -> ${row.detail ?? ""}` : row.kind === "CHECK" ? ` ${row.detail ?? ""}` : "";
    const columnsText = row.kind === "CHECK" ? "" : ` (${row.column_name})`;
    keys.set(id, { table: row.table_name, text: `${row.kind} ${row.name}${columnsText}${target}` });
  }
  const shape: SchemaShape = { tables: {} };
  for (const row of columns.rows) {
    const table = (shape.tables[row.table_name] ??= { columns: {}, keys: [] });
    table.columns[row.column_name] = {
      type: row.data_type,
      length: row.max_length,
      nullable: row.is_nullable === "YES",
      collation: row.collation_name,
    };
  }
  for (const { table, text } of keys.values()) shape.tables[table]?.keys.push(text);
  for (const table of Object.values(shape.tables)) table.keys.sort();
  return shape;
}

/** Creates an empty database with a name of its own, for a test that needs to start from nothing. */
export async function createScratchDatabase(prefix: string): Promise<{ name: string; drop: () => Promise<void> }> {
  const name = `${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`;
  const admin = openTestDatabase("master");
  await sql`CREATE DATABASE ${sql.id(name)}`.execute(admin);
  return {
    name,
    drop: async () => {
      await sql`ALTER DATABASE ${sql.id(name)} SET SINGLE_USER WITH ROLLBACK IMMEDIATE`.execute(admin);
      await sql`DROP DATABASE ${sql.id(name)}`.execute(admin);
      await admin.destroy();
    },
  };
}
