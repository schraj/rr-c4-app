// Q2 over-length strings, Q3 case/trailing-space uniqueness, Q4 transaction rollback.
import { makeDb } from './db.mjs';
const db = makeDb();
const errInfo = (e) => ({ name: e?.name, number: e?.number ?? e?.originalError?.number, message: e?.message });
const out = {};
await db.deleteFrom('notes').execute();
await db.deleteFrom('accounts').execute();

// Q2a: 129 chars into nvarchar(128)
const s129 = 'a'.repeat(120) + '@x.co.uk';  // 128
const long = 'b'.repeat(121) + '@x.co.uk'; // 129
console.log('lengths', s129.length, long.length);
try { await db.insertInto('accounts').values({ email: long, name: 'q2' }).execute(); out.q2_insert129 = 'NO ERROR'; }
catch (e) { out.q2_insert129 = errInfo(e); }
out.q2_rowsAfter129 = (await db.selectFrom('accounts').select(db.fn.countAll().as('n')).executeTakeFirst()).n;
try { await db.insertInto('accounts').values({ email: s129, name: 'q2' }).execute(); out.q2_insert128 = 'ok'; }
catch (e) { out.q2_insert128 = errInfo(e); }
// Q2b: 200-char value in WHERE
const s200 = s129 + 'z'.repeat(72);
try { const r = await db.selectFrom('accounts').select(['id', 'email']).where('email', '=', s200).execute(); out.q2_where200 = { rows: r.length }; }
catch (e) { out.q2_where200 = errInfo(e); }
// does a 200-char value whose first 128 chars equal a stored email match? (truncation test)
const s200prefix = s129 + 'y'.repeat(72);
try { const r = await db.selectFrom('accounts').select('id').where('email', '=', s200prefix).execute(); out.q2_where200_samePrefix = { rows: r.length }; }
catch (e) { out.q2_where200_samePrefix = errInfo(e); }
// name nvarchar(50) with 51 chars
try { await db.insertInto('accounts').values({ email: 'n51@x.com', name: 'n'.repeat(51) }).execute(); out.q2_name51 = 'NO ERROR'; }
catch (e) { out.q2_name51 = errInfo(e); }
// Non-ASCII multi-unit: 128 UTF-16 code units incl. emoji (2 units each)
try { await db.insertInto('accounts').values({ email: '\u{1F600}'.repeat(64), name: 'emoji' }).execute(); out.q2_emoji128units = 'ok'; }
catch (e) { out.q2_emoji128units = errInfo(e); }

// Q3
await db.insertInto('accounts').values({ email: 'a@x.com', name: 'q3' }).execute();
for (const v of ['A@x.com', 'a@x.com ', 'A@X.COM  ', ' a@x.com', 'á@x.com']) {
  try { await db.insertInto('accounts').values({ email: v, name: 'q3' }).execute(); out[`q3_insert_${JSON.stringify(v)}`] = 'NO COLLISION (inserted)'; }
  catch (e) { out[`q3_insert_${JSON.stringify(v)}`] = errInfo(e); }
}
for (const v of ['A@X.COM', 'a@x.com   ']) {
  const r = await db.selectFrom('accounts').select(['id', 'email']).where('email', '=', v).execute();
  out[`q3_lookup_${JSON.stringify(v)}`] = r.map((x) => JSON.stringify(x.email));
}

// Q4
try {
  await db.transaction().execute(async (trx) => {
    await trx.insertInto('accounts').values({ email: 'tx1@x.com', name: 'q4' }).execute();
    await trx.insertInto('accounts').values({ email: 'TX1@x.com', name: 'q4' }).execute(); // dup -> 2627
  });
  out.q4 = 'NO ERROR';
} catch (e) { out.q4_error = errInfo(e); }
out.q4_rowsWithTx1 = (await db.selectFrom('accounts').select('id').where('email', '=', 'tx1@x.com').execute()).length;
// second variant: error from a length violation in the second statement
try {
  await db.transaction().execute(async (trx) => {
    await trx.insertInto('accounts').values({ email: 'tx2@x.com', name: 'q4' }).execute();
    await trx.insertInto('notes').values({ account_id: 999999, body: 'fk violation' }).execute();
  });
} catch (e) { out.q4b_error = errInfo(e); }
out.q4b_rowsWithTx2 = (await db.selectFrom('accounts').select('id').where('email', '=', 'tx2@x.com').execute()).length;

console.log(JSON.stringify(out, null, 2));
await db.destroy();
