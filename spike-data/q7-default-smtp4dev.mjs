// Q7 supplement: smtp4dev with its defaults (TlsMode None) against requireTLS:true.
import nodemailer from 'nodemailer';
for (const [name, o] of Object.entries({ 'requireTLS:true (safe default)': { requireTLS: true }, 'requireTLS:false (override)': { requireTLS: false } })) {
  const tr = nodemailer.createTransport({ host: 'localhost', port: 5425, secure: false, ...o });
  const s = performance.now();
  try { await tr.verify(); console.log(`${name}: verify OK in ${Math.round(performance.now() - s)}ms`); }
  catch (e) { console.log(`${name}: verify FAIL in ${Math.round(performance.now() - s)}ms`, JSON.stringify({ code: e.code, command: e.command, message: String(e.message).slice(0, 140) })); }
  tr.close();
}
