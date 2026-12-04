// Q1: start with SQL Server down, bounded failure, recovery after restart, and after a hang (pause).
// Run with the container already STOPPED. Drives the container rr-c4-spike-mssql itself (own container only).
import { execFileSync } from 'node:child_process';
import { makeDb } from './db.mjs';

const C = 'rr-c4-spike-mssql';
const t0 = performance.now();
const at = () => ((performance.now() - t0) / 1000).toFixed(2) + 's';
const log = (...a) => console.log(`[${at()}]`, ...a);
const docker = (...args) => { const s = performance.now(); execFileSync('docker', [...args, C], { stdio: 'ignore' }); log(`docker ${args.join(' ')} ${C} took ${((performance.now() - s) / 1000).toFixed(1)}s`); };
const classify = (e) => ({
  ctor: e?.constructor?.name, code: e?.code, number: e?.number,
  message: String(e?.message).slice(0, 110),
});

log('creating Kysely (container stopped)');
const pool = JSON.parse(process.env.SPIKE_POOL ?? '{}');
log('tarn options', JSON.stringify(pool));
const db = makeDb({ connectTimeout: 3000, requestTimeout: 5000, pool });
log('Kysely created; process alive, no eager connect');

async function probe(label) {
  const s = performance.now();
  try {
    const row = await db.selectFrom('accounts').select('id').where('email', '=', 'nobody@x.com').executeTakeFirst();
    const ms = Math.round(performance.now() - s);
    log(`${label}: OK in ${ms}ms, result=${row === undefined ? 'undefined (no row)' : JSON.stringify(row)}`);
    return { ok: true, ms };
  } catch (e) {
    const ms = Math.round(performance.now() - s);
    log(`${label}: FAIL in ${ms}ms`, JSON.stringify(classify(e)));
    return { ok: false, ms };
  }
}
async function untilOk(label, max = 240) {
  for (let i = 1; i <= max; i++) { const r = await probe(`${label} #${i}`); if (r.ok) return i; await new Promise((r) => setTimeout(r, 1000)); }
  throw new Error('never recovered');
}

// Phase A: DB down from the start
for (let i = 1; i <= 3; i++) await probe(`A down #${i}`);
// Phase B: start container, recover without restarting Node
docker('start');
await untilOk('B after start');
// fill the pool with several live connections
await Promise.all(Array.from({ length: 6 }, (_, i) => probe(`B concurrent ${i}`)));
// a real duplicate-key error, for comparison of error shape
try { await db.insertInto('accounts').values({ email: 'a@x.com', name: 'dup' }).execute(); await db.insertInto('accounts').values({ email: 'a@x.com', name: 'dup' }).execute(); }
catch (e) { log('B dup insert error', JSON.stringify(classify(e))); }
// Phase C: stop container while the pool holds live connections
docker('stop');
for (let i = 1; i <= 4; i++) await probe(`C stopped #${i}`);
docker('start');
await untilOk('C after restart');
// Phase D: pause (hang: no RST, packets go nowhere)
await Promise.all(Array.from({ length: 3 }, (_, i) => probe(`D pre-pause concurrent ${i}`)));
docker('pause');
for (let i = 1; i <= 3; i++) await probe(`D paused #${i}`);
docker('unpause');
await untilOk('D after unpause');
await db.destroy();
log('done');
