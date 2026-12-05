// Spike spike/dr-01-answer-compare (DR-01, Q-36 #414). Never merged.
//
// Question: does "trim, then toUpperCase()" before hashing accept exactly the
// security answers that legacy's comparison accepts?
//
// Legacy (cited in report.md):
//   creation  - SecUtility.ValidateParameter trims the answer with .NET String.Trim
//               (SecUtil.cs:78) and refuses it if empty or over 128 (:79-80);
//               usp_InsertAccount stores it as typed (CreateScheema.sql:1138-1139)
//               in Accounts.PasswordAnswer nvarchar(128) (:160).
//   reset     - ResetPassword trims the typed answer (CAESDOMembershipProvider.cs:570-573),
//               CheckParameter refuses empty/over 128 (:575, SecUtil.cs:121-133);
//               usp_ResetPassword compares `IF @Answer <> @PasswordAnswer` on two
//               nvarchar(128) variables (CreateScheema.sql:1078-1083), i.e. under the
//               database default collation SQL_Latin1_General_CP1_CI_AS
//               (Recruitment.Sql/Recruitment.Sql.sqlproj:37).
//
// Legacy verdict  = netTrim both; refuse if empty or > 128; else SQL Server's `<>`
//                   under the database collation, run in a real SQL Server 2022.
// New verdict     = normalise(stored) === normalise(typed), normalise = trim + toUpperCase,
//                   refuse if the normalised value is empty.
//
// Usage: SPIKE_SQL_PASSWORD=... SPIKE_SQL_PORT=14339 node harness.mjs <outDir>

import sql from 'mssql';
import { writeFileSync, mkdirSync, existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

const outDir = process.argv[2];
if (!outDir) throw new Error('usage: node harness.mjs <outDir>');
mkdirSync(outDir, { recursive: true });

// ---------------------------------------------------------------------------
// .NET Framework 4.x String.Trim(): trims every char for which Char.IsWhiteSpace
// is true (documented change in .NET Framework 4). Char.IsWhiteSpace is true for
// Zs, Zl, Zp and U+0009-U+000D, U+0085. U+180E was Zs in the Unicode data that
// .NET Framework 4 ships (Unicode 5.x); it is listed separately as uncertain.
// U+200B and U+FEFF are NOT trimmed by .NET 4 (they were by 3.5).
const NET4_WS = new Set([
  0x09, 0x0a, 0x0b, 0x0c, 0x0d, 0x20, 0x85, 0xa0, 0x1680, 0x180e,
  0x2000, 0x2001, 0x2002, 0x2003, 0x2004, 0x2005, 0x2006, 0x2007, 0x2008, 0x2009, 0x200a,
  0x2028, 0x2029, 0x202f, 0x205f, 0x3000,
]);
function netTrim(s) {
  let a = 0;
  let b = s.length;
  while (a < b && NET4_WS.has(s.charCodeAt(a))) a++;
  while (b > a && NET4_WS.has(s.charCodeAt(b - 1))) b--;
  return s.slice(a, b);
}

// Candidate normalisers for the new application. N1 is the design's (DR-01).
const NORMALISERS = {
  'N1 trim+toUpperCase (design)': (s) => s.trim().toUpperCase(),
  'N2 trim+toLowerCase': (s) => s.trim().toLowerCase(),
  'N3 trim+toUpperCase+toLowerCase': (s) => s.trim().toUpperCase().toLowerCase(),
  'N4 trim+NFKC+toUpperCase': (s) => s.trim().normalize('NFKC').toUpperCase(),
  'N5 trim+NFC+toUpperCase': (s) => s.trim().normalize('NFC').toUpperCase(),
  'N6 netTrim+toUpperCase': (s) => netTrim(s).toUpperCase(),
  'N7 netTrim+NFKC+toUpperCase+NFKC': (s) => netTrim(s).normalize('NFKC').toUpperCase().normalize('NFKC'),
  'N8 trim+toLocaleUpperCase(tr)': (s) => s.trim().toLocaleUpperCase('tr'),
  'N9 trim+toLocaleUpperCase(en-US)': (s) => s.trim().toLocaleUpperCase('en-US'),
  'N10 trim+Intl.Collator(en; accent) compare': null, // comparator, handled below
};
// N11: the per-character map derived from SQL Server by derive-map.mjs (if present).
const MAP_FILE = new URL('./collation-map.json', import.meta.url);
const CMAP = existsSync(MAP_FILE) ? JSON.parse(readFileSync(MAP_FILE, 'utf8')) : null;
function collationKey(s) {
  let out = '';
  for (const ch of s) {
    if (ch.length === 2) continue; // supplementary characters carry no weight in this collation
    const m = CMAP[ch.charCodeAt(0).toString(16)];
    out += m === undefined ? ch : m;
  }
  return out;
}
if (CMAP) NORMALISERS['N11 netTrim+SQL-derived map'] = 'cmap';
const enAccentCollator = new Intl.Collator('en', { sensitivity: 'accent', usage: 'search' });

function newVerdict(norm, stored, typed) {
  const a = norm(stored);
  const b = norm(typed);
  if (a.length === 0 || b.length === 0) return 'refused';
  return a === b ? 'accept' : 'reject';
}
function cmapVerdict(stored, typed) {
  const a = netTrim(stored);
  const b = netTrim(typed);
  if (a.length === 0 || b.length === 0) return 'refused';
  return collationKey(a) === collationKey(b) ? 'accept' : 'reject';
}
function collatorVerdict(stored, typed) {
  const a = stored.trim();
  const b = typed.trim();
  if (a.length === 0 || b.length === 0) return 'refused';
  return enAccentCollator.compare(a, b) === 0 ? 'accept' : 'reject';
}

// ---------------------------------------------------------------------------
// The curated set: [label, stored answer, typed answer]
const U = (cp) => String.fromCodePoint(cp);
const curated = [
  // letter case
  ['ascii case', 'blue', 'BLUE'],
  ['ascii mixed case', 'Fluffy', 'fLUFFY'],
  ['ascii different word', 'blue', 'green'],
  ['latin-1 case é/É', 'café', 'CAFÉ'],
  ['latin-1 case ø/Ø', 'søren', 'SØREN'],
  ['greek case', 'αθήνα', 'ΑΘΉΝΑ'],
  ['cyrillic case', 'москва', 'МОСКВА'],
  ['armenian case', 'երևան', 'ԵՐևԱՆ'],
  ['georgian mkhedruli/mtavruli', 'თბილისი', 'ᲗᲑᲘᲚᲘᲡᲘ'],
  ['cherokee case', 'ꭰꭱ', 'ᎠᎡ'],
  ['deseret (supplementary) case', U(0x10428), U(0x10400)],
  // spaces
  ['leading spaces', '  blue', 'blue'],
  ['trailing spaces', 'blue', 'blue   '],
  ['both ends spaces', '  blue  ', 'blue'],
  ['inner space vs none', 'new york', 'newyork'],
  ['inner one vs two spaces', 'new york', 'new  york'],
  ['inner space kept', 'new york', 'NEW YORK'],
  ['tab at end', 'blue\t', 'blue'],
  ['tab at start', '\tblue', 'blue'],
  ['nbsp at end', 'blue ', 'blue'],
  ['nbsp at start', ' blue', 'blue'],
  ['newline at end', 'blue\n', 'blue'],
  ['ideographic space at end', 'blue　', 'blue'],
  ['NEL U+0085 at end', 'blue\u0085', 'blue'],
  ['mongolian vowel sep U+180E at end', 'blue᠎', 'blue'],
  ['BOM U+FEFF at end', 'blue﻿', 'blue'],
  ['BOM U+FEFF at start', '﻿blue', 'blue'],
  ['inner nbsp vs space', 'new york', 'new york'],
  // accents
  ['é vs e', 'café', 'cafe'],
  ['é vs E', 'café', 'CAFE'],
  ['É vs e', 'CAFÉ', 'cafe'],
  ['ü vs u', 'müller', 'muller'],
  ['ü vs ue', 'müller', 'mueller'],
  ['ñ vs n', 'señor', 'senor'],
  ['å vs a', 'åse', 'ase'],
  // ligatures and special letters
  ['æ vs ae', 'cæsar', 'caesar'],
  ['Æ vs AE', 'CÆSAR', 'caesar'],
  ['æ vs Æ', 'cæsar', 'CÆSAR'],
  ['œ vs oe', 'cœur', 'coeur'],
  ['ß vs ss', 'straße', 'strasse'],
  ['ß vs SS', 'straße', 'STRASSE'],
  ['ẞ (capital sharp s) vs ß', 'STRAẞE', 'straße'],
  ['ẞ vs ss', 'STRAẞE', 'strasse'],
  ['ﬁ vs fi', 'ﬁsh', 'fish'],
  ['ﬂ vs fl', 'ﬂower', 'flower'],
  ['ĳ vs ij', 'ĳs', 'ijs'],
  ['ŉ vs ʼn', 'ŉ', 'ʼn'],
  // full-width forms
  ['full-width ascii', 'ｂｌｕｅ', 'blue'],
  ['full-width upper vs lower', 'ＢＬＵＥ', 'blue'],
  ['full-width digits', '１２３', '123'],
  ['half-width katakana vs full', 'ｶﾀｶﾅ', 'カタカナ'],
  ['hiragana vs katakana', 'かたかな', 'カタカナ'],
  // Turkish I
  ['dotted capital İ vs i', 'İstanbul', 'istanbul'],
  ['dotted capital İ vs I', 'İstanbul', 'Istanbul'],
  ['dotless ı vs i', 'ırmak', 'irmak'],
  ['dotless ı vs I', 'ırmak', 'IRMAK'],
  ['i vs I (plain)', 'istanbul', 'ISTANBUL'],
  ['İ vs i + U+0307', 'İ', 'i̇'],
  // Greek sigma
  ['final ς vs σ', 'λόγος', 'λόγοσ'],
  ['final ς vs Σ', 'λόγος', 'ΛΌΓΟΣ'],
  ['σ vs Σ', 'σ', 'Σ'],
  ['greek tonos vs none', 'ά', 'α'],
  // combining vs precomposed
  ['e+U+0301 vs é', 'café', 'café'],
  ['E+U+0301 vs é', 'CAFÉ', 'café'],
  ['e+U+0301 vs e', 'café', 'cafe'],
  ['a+U+030A vs å', 'å', 'å'],
  ['Å (angstrom U+212B) vs Å', 'Å', 'Å'],
  ['Ω ohm U+2126 vs Ω', 'Ω', 'Ω'],
  ['K kelvin U+212A vs k', 'K', 'k'],
  // zero-width and format characters
  ['ZWSP inside', 'bl​ue', 'blue'],
  ['ZWSP at end', 'blue​', 'blue'],
  ['ZWNJ inside', 'bl‌ue', 'blue'],
  ['ZWJ inside', 'bl‍ue', 'blue'],
  ['soft hyphen inside', 'bl­ue', 'blue'],
  ['word joiner inside', 'bl⁠ue', 'blue'],
  ['hyphen vs none', 'jean-luc', 'jeanluc'],
  ['apostrophe vs none', "o'brien", 'obrien'],
  ['apostrophe vs right single quote', "o'brien", 'o’brien'],
  ['emoji equal', 'dog🐶', 'dog🐶'],
  ['emoji vs other emoji', 'dog🐶', 'dog🐱'],
  ['emoji vs nothing', 'dog🐶', 'dog'],
  ['superscript 2 vs 2', 'x²', 'x2'],
  ['roman numeral Ⅻ vs XII', 'Ⅻ', 'XII'],
  ['circled a vs a', 'ⓐ', 'a'],
  // empty and whitespace-only
  ['empty typed', 'blue', ''],
  ['spaces-only typed', 'blue', '   '],
  ['tab-only typed', 'blue', '\t'],
  ['nbsp-only typed', 'blue', ' '],
  ['NEL-only typed', 'blue', '\u0085'],
  ['BOM-only typed', 'blue', '﻿'],
  ['ZWSP-only typed', 'blue', '​'],
  ['ZWSP-only both', '​', '​'],
];

// ---------------------------------------------------------------------------
// Sweeps over every BMP code point (surrogates excluded), each char embedded so
// that trimming plays no part except in the trim sweep.
const sweeps = [];
for (let cp = 0; cp <= 0xffff; cp++) {
  if (cp >= 0xd800 && cp <= 0xdfff) continue;
  const c = String.fromCharCode(cp);
  const hex = cp.toString(16).toUpperCase().padStart(4, '0');
  const up = c.toUpperCase();
  const lo = c.toLowerCase();
  if (up !== c) sweeps.push(['case-upper', `U+${hex} vs its toUpperCase`, `q${c}q`, `q${up}q`]);
  if (lo !== c) sweeps.push(['case-lower', `U+${hex} vs its toLowerCase`, `q${c}q`, `q${lo}q`]);
  sweeps.push(['ignorable', `q U+${hex} q vs qq`, `q${c}q`, 'qq']);
  sweeps.push(['trim-ends', `U+${hex} a U+${hex} vs a`, `${c}a${c}`, 'a']);
  const nfkc = c.normalize('NFKC');
  if (nfkc !== c) sweeps.push(['nfkc', `U+${hex} vs its NFKC`, `q${c}q`, `q${nfkc}q`]);
  const base = c.normalize('NFD').replace(/\p{M}/gu, '');
  if (base !== c && base.length > 0 && base !== nfkc)
    sweeps.push(['accent-strip', `U+${hex} vs its base letter`, `q${c}q`, `q${base}q`]);
}

// Held-out set: random answers and random variants of them (fixed seed), mixing
// letters people type with the confusable characters above. Not used by derive-map.
let seed = 20261204;
const rnd = (n) => { seed = (seed * 1103515245 + 12345) % 2147483648; return seed % n; };
const ALPHABET = [...'abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789 -\'.',
  ...'éèêëàâäåæçñöøœßüùúıİşșțğłđþðĳ', ...'ΑαΣσςΩωάέ', ...'ДдЖжЁёѐ', ...'ｂＢ１ｶカかﬁ²', '́', '‍', ' ', '　', '🐶'];
const VARIANTS = [
  (s) => s.toUpperCase(), (s) => s.toLowerCase(), (s) => s.normalize('NFD'), (s) => s.normalize('NFKC'),
  (s) => s.normalize('NFKD'), (s) => ` ${s} `,
  (s) => { const i = rnd(s.length + 1); return s.slice(0, i) + ALPHABET[rnd(ALPHABET.length)] + s.slice(i); },
  (s) => { const a = [...s]; a[rnd(a.length)] = ALPHABET[rnd(ALPHABET.length)]; return a.join(''); },
  (s) => [...s].map((c) => (rnd(2) ? c.toUpperCase() : c.toLowerCase())).join(''),
];
for (let k = 0; k < 20000; k++) {
  const len = 1 + rnd(10);
  let s = '';
  for (let j = 0; j < len; j++) s += ALPHABET[rnd(ALPHABET.length)];
  const v = VARIANTS[rnd(VARIANTS.length)](s);
  if (s.length <= 100 && v.length <= 100) sweeps.push(['random', `random ${k}`, s, v]);
}

// ---------------------------------------------------------------------------
function legacyPrepare(stored, typed) {
  const s = netTrim(stored);
  const t = netTrim(typed);
  if (s.length === 0 || t.length === 0 || s.length > 128 || t.length > 128) return null;
  return [s, t];
}

const pool = await sql.connect({
  server: '127.0.0.1',
  port: Number(process.env.SPIKE_SQL_PORT ?? 14339),
  user: 'sa',
  password: process.env.SPIKE_SQL_PASSWORD,
  options: { encrypt: false, trustServerCertificate: true },
  requestTimeout: 600000,
});

const info = (await pool.request().query(`SELECT @@VERSION AS v,
  SERVERPROPERTY('Collation') AS serverCollation`)).recordset[0];
await pool.request().query(`IF DB_ID('SpikeDr01') IS NOT NULL DROP DATABASE SpikeDr01; CREATE DATABASE SpikeDr01;`);
await pool.request().query(`USE SpikeDr01;`);
const pool2 = await new sql.ConnectionPool({ ...pool.config, database: 'SpikeDr01' }).connect();
const dbCollation = (await pool2.request().query(`SELECT DATABASEPROPERTYEX('SpikeDr01','Collation') AS c`)).recordset[0].c;

// Legacy's column (CreateScheema.sql:153-171, trimmed to what the comparison reads)
// and the comparison part of usp_ResetPassword (CreateScheema.sql:1066-1083), verbatim
// in its variable types and operator.
await pool2.request().batch(`
CREATE TABLE dbo.Accounts(
  AccountID int IDENTITY(1,1) NOT NULL PRIMARY KEY,
  Email nvarchar(50) NOT NULL,
  PasswordAnswer nvarchar(128) NULL);`);
await pool2.request().batch(`
CREATE PROCEDURE dbo.usp_CheckAnswer
  @Email nvarchar(50),
  @PasswordAnswer nvarchar(128)
AS
DECLARE @Answer nvarchar(128)
SET @Answer = NULL
SET @Answer = ( SELECT PasswordAnswer FROM Accounts WHERE  Email = @Email )
IF @Answer <> @PasswordAnswer
  RETURN -1
RETURN 0`);

// Curated pairs go through the procedure, one account per pair.
const rows = [];
let i = 0;
for (const [label, stored, typed] of curated) {
  i++;
  const prep = legacyPrepare(stored, typed);
  let legacy;
  if (!prep) legacy = 'refused';
  else {
    const email = `p${i}@spike`;
    await pool2.request().input('e', sql.NVarChar(50), email).input('a', sql.NVarChar(128), prep[0])
      .query('INSERT INTO dbo.Accounts(Email, PasswordAnswer) VALUES (@e, @a)');
    const r = await pool2.request().input('Email', sql.NVarChar(50), email)
      .input('PasswordAnswer', sql.NVarChar(128), prep[1]).execute('dbo.usp_CheckAnswer');
    legacy = r.returnValue === 0 ? 'accept' : 'reject';
  }
  rows.push({ set: 'curated', label, stored, typed, legacy });
}

// Sweeps: same comparison, set-based, on two nvarchar(128) columns in the database
// collation (the type and collation of the procedure's variables).
await pool2.request().batch(`CREATE TABLE dbo.Pairs(id int NOT NULL PRIMARY KEY,
  stored nvarchar(128) NOT NULL, typed nvarchar(128) NOT NULL);`);
const table = new sql.Table('dbo.Pairs');
table.columns.add('id', sql.Int, { nullable: false, primary: true });
table.columns.add('stored', sql.NVarChar(128), { nullable: false });
table.columns.add('typed', sql.NVarChar(128), { nullable: false });
const sweepRows = [];
sweeps.forEach(([set, label, stored, typed], k) => {
  const prep = legacyPrepare(stored, typed);
  const row = { set, label, stored, typed, legacy: prep ? null : 'refused' };
  sweepRows.push(row);
  if (prep) table.rows.add(k, prep[0], prep[1]);
});
await pool2.request().bulk(table);
const res = await pool2.request().query(
  `SELECT id, CASE WHEN stored <> typed THEN 0 ELSE 1 END AS eq FROM dbo.Pairs`);
for (const r of res.recordset) sweepRows[r.id].legacy = r.eq ? 'accept' : 'reject';

// Cross-check: the procedure and the set-based comparison agree on the curated set.
await pool2.request().batch('TRUNCATE TABLE dbo.Pairs');
const t2 = new sql.Table('dbo.Pairs');
t2.columns.add('id', sql.Int, { nullable: false, primary: true });
t2.columns.add('stored', sql.NVarChar(128), { nullable: false });
t2.columns.add('typed', sql.NVarChar(128), { nullable: false });
rows.forEach((r, k) => { const p = legacyPrepare(r.stored, r.typed); if (p) t2.rows.add(k, p[0], p[1]); });
await pool2.request().bulk(t2);
const res2 = await pool2.request().query(
  `SELECT id, CASE WHEN stored <> typed THEN 0 ELSE 1 END AS eq FROM dbo.Pairs`);
let crossMismatch = 0;
for (const r of res2.recordset) if ((r.eq ? 'accept' : 'reject') !== rows[r.id].legacy) crossMismatch++;

// NULL stored answer through the procedure (legacy defect probe, not part of the counts).
await pool2.request().query(`INSERT INTO dbo.Accounts(Email, PasswordAnswer) VALUES (N'null@spike', NULL)`);
const nullProbe = (await pool2.request().input('Email', sql.NVarChar(50), 'null@spike')
  .input('PasswordAnswer', sql.NVarChar(128), 'anything').execute('dbo.usp_CheckAnswer')).returnValue;

await pool2.close();
await pool.close();

// ---------------------------------------------------------------------------
const all = [...rows, ...sweepRows];
const names = Object.keys(NORMALISERS);
for (const r of all) {
  r.verdicts = {};
  for (const n of names) {
    r.verdicts[n] = NORMALISERS[n] === 'cmap' ? cmapVerdict(r.stored, r.typed)
      : NORMALISERS[n] ? newVerdict(NORMALISERS[n], r.stored, r.typed) : collatorVerdict(r.stored, r.typed);
  }
}

const esc = (s) => {
  const vis = [...s].map((ch) => {
    const cp = ch.codePointAt(0);
    return cp < 0x21 || (cp >= 0x7f && cp <= 0xa0) || /[\p{Cf}\p{Z}\p{M}]/u.test(ch)
      ? `<U+${cp.toString(16).toUpperCase().padStart(4, '0')}>` : ch;
  }).join('');
  return `"${vis.replace(/"/g, '""')}"`;
};
const N1 = names[0];
const header = ['set', 'label', 'stored', 'typed', 'legacy', ...names, 'N1_agrees'];
const csv = [header.join(',')];
for (const r of all) {
  csv.push([r.set, esc(r.label), esc(r.stored), esc(r.typed), r.legacy,
    ...names.map((n) => r.verdicts[n]), r.verdicts[N1] === r.legacy ? 'yes' : 'no'].join(','));
}
writeFileSync(join(outDir, 'results.csv'), csv.join('\n') + '\n');

const summary = { sqlVersion: info.v.split('\n')[0], serverCollation: info.serverCollation, dbCollation,
  crossCheckMismatches: crossMismatch, nullStoredAnswerReturn: nullProbe, totals: {} };
const sets = [...new Set(all.map((r) => r.set))];
for (const n of names) {
  summary.totals[n] = { disagree: 0, bySet: {} };
  for (const s of sets) {
    const inSet = all.filter((r) => r.set === s);
    const d = inSet.filter((r) => r.verdicts[n] !== r.legacy);
    summary.totals[n].bySet[s] = { rows: inSet.length, disagree: d.length,
      legacyAcceptsNewRejects: d.filter((r) => r.legacy === 'accept').length,
      newAcceptsLegacyRejects: d.filter((r) => r.verdicts[n] === 'accept').length };
    summary.totals[n].disagree += d.length;
  }
}
writeFileSync(join(outDir, 'summary.json'), JSON.stringify(summary, null, 2) + '\n');
console.log(JSON.stringify(summary, null, 2));
