// Derives, from a real SQL Server under SQL_Latin1_General_CP1_CI_AS, a per-character
// map that tries to reproduce the collation's equality in Node (candidate N11):
//   - characters with no weight (N'q'+c+N'q' = N'qq') map to '';
//   (every comparison is made between two q's, so that SQL's trailing-space padding and
//   context-dependent marks behave as they do inside an answer)
//   - characters that compare equal to a multi-character string among a few
//     candidates (NFD, NFKD, the JS upper case, a short list of ligatures) map to it;
//   - every remaining character maps to the smallest code point it compares equal to.
// Output: collation-map.json, { "<cp hex>": "<replacement>" } for every char that changes.
// Usage: SPIKE_SQL_PASSWORD=... node derive-map.mjs <outFile>
import sql from 'mssql';
import { writeFileSync } from 'node:fs';

const outFile = process.argv[2];
const pool = await sql.connect({
  server: '127.0.0.1', port: Number(process.env.SPIKE_SQL_PORT ?? 14339), user: 'sa',
  password: process.env.SPIKE_SQL_PASSWORD, database: 'SpikeDr01',
  options: { encrypt: false, trustServerCertificate: true }, requestTimeout: 600000,
});

const LIGATURES = { 'æ': 'ae', 'Æ': 'AE', 'œ': 'oe', 'Œ': 'OE', 'ß': 'ss', 'ĳ': 'ij', 'Ĳ': 'IJ',
  'þ': 'th', 'Þ': 'TH', 'ﬀ': 'ff', 'ﬁ': 'fi', 'ﬂ': 'fl', 'ﬃ': 'ffi', 'ﬄ': 'ffl', 'ﬅ': 'st', 'ﬆ': 'st' };

await pool.request().batch(`IF OBJECT_ID('dbo.Chars') IS NOT NULL DROP TABLE dbo.Chars;
CREATE TABLE dbo.Chars(cp int NOT NULL PRIMARY KEY, ch nvarchar(1) NOT NULL);
IF OBJECT_ID('dbo.Cand') IS NOT NULL DROP TABLE dbo.Cand;
CREATE TABLE dbo.Cand(id int IDENTITY PRIMARY KEY, cp int NOT NULL, ch nvarchar(1) NOT NULL, cand nvarchar(20) NOT NULL);`);
const chars = new sql.Table('dbo.Chars');
chars.columns.add('cp', sql.Int, { nullable: false, primary: true });
chars.columns.add('ch', sql.NVarChar(1), { nullable: false });
const cand = new sql.Table('dbo.Cand');
cand.columns.add('cp', sql.Int, { nullable: false });
cand.columns.add('ch', sql.NVarChar(1), { nullable: false });
cand.columns.add('cand', sql.NVarChar(20), { nullable: false });
for (let cp = 0; cp <= 0xffff; cp++) {
  if (cp >= 0xd800 && cp <= 0xdfff) continue;
  const c = String.fromCharCode(cp);
  chars.rows.add(cp, c);
  const cs = new Set([c.normalize('NFD'), c.normalize('NFKD'), c.toUpperCase(), c.toLowerCase(), LIGATURES[c]]
    .filter((x) => x && x.length > 1 && x.length <= 20));
  for (const x of cs) cand.rows.add(cp, c, x);
}
await pool.request().bulk(chars);
await pool.request().bulk(cand);

const map = {};
const ign = await pool.request().query(`SELECT cp FROM dbo.Chars WHERE N'q' + ch + N'q' = N'qq'`);
const ignorable = new Set(ign.recordset.map((r) => r.cp));
for (const cp of ignorable) map[cp.toString(16)] = '';

const exp = await pool.request().query(`SELECT cp, cand FROM dbo.Cand WHERE N'q' + ch + N'q' = N'q' + cand + N'q' ORDER BY id`);
const expanded = new Set();
for (const r of exp.recordset) {
  if (ignorable.has(r.cp) || expanded.has(r.cp)) continue;
  expanded.add(r.cp);
  map[r.cp.toString(16)] = r.cand; // resolved character by character below
}

const cls = await pool.request().query(`SELECT c.cp, g.rep FROM dbo.Chars c
  JOIN (SELECT N'q' + ch + N'q' AS w, MIN(cp) AS rep FROM dbo.Chars
        WHERE N'q' + ch + N'q' <> N'qq' GROUP BY N'q' + ch + N'q') g ON N'q' + c.ch + N'q' = g.w`);
const rep = new Map(cls.recordset.map((r) => [r.cp, r.rep]));
const one = (cp) => (ignorable.has(cp) ? '' : String.fromCharCode(rep.get(cp) ?? cp));
for (const cp of expanded) {
  const k = cp.toString(16);
  map[k] = [...map[k]].map((ch) => one(ch.charCodeAt(0))).join('');
}
for (const [cp, r] of rep) {
  const k = cp.toString(16);
  if (!(k in map) && r !== cp) map[k] = String.fromCharCode(r);
}
writeFileSync(outFile, JSON.stringify(map) + '\n');
console.log(`ignorable ${ignorable.size}, expansions ${expanded.size}, class-mapped ${Object.keys(map).length - ignorable.size - expanded.size}`);
await pool.close();
