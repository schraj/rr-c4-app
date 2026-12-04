// Q6: argon2id timing with library defaults.
import argon2 from 'argon2';
const t = () => performance.now();
const pw = 'Passw0rd!';
let s = t(); const h = await argon2.hash(pw, { type: argon2.argon2id }); const hashMs = t() - s;
console.log('hash:', h);
console.log('params from hash:', h.split('$')[3]);
s = t(); const ok = await argon2.verify(h, pw); const verifyMs = t() - s;
s = t(); const bad = await argon2.verify(h, 'wrong'); const badMs = t() - s;
console.log({ hashMs: hashMs.toFixed(1), verifyMs: verifyMs.toFixed(1), ok, badVerifyMs: badMs.toFixed(1), bad });
const hs = []; for (let i = 0; i < 3; i++) { s = t(); await argon2.hash(pw); hs.push((t() - s).toFixed(1)); }
console.log('3 more sequential hashes ms:', hs.join(', '));
s = t(); const res = await Promise.all(Array.from({ length: 20 }, () => argon2.verify(h, pw))); const allMs = t() - s;
console.log({ concurrent20VerifyTotalMs: allMs.toFixed(1), allTrue: res.every(Boolean), uvThreadpool: process.env.UV_THREADPOOL_SIZE ?? '4 (default)' });
