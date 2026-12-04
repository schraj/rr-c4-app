// Q7: Nodemailer requireTLS against smtp4dev STARTTLS (self-signed), then with the container stopped/paused.
import fs from 'node:fs';
import nodemailer from 'nodemailer';
const phase = process.argv[2] ?? 'up';
const ca = fs.readFileSync(new URL('./certs/smtp.crt', import.meta.url));
const auth = { user: process.env.SMTP_USER, pass: process.env.SMTP_PASS };
const base = { host: 'localhost', port: 5425, secure: false };
const cases = {
  'requireTLS + ca + auth': { ...base, requireTLS: true, tls: { ca }, auth },
  'requireTLS + rejectUnauthorized:false + auth': { ...base, requireTLS: true, tls: { rejectUnauthorized: false }, auth },
  'requireTLS + default trust (no ca)': { ...base, requireTLS: true, auth },
  'requireTLS + ca + wrong password': { ...base, requireTLS: true, tls: { ca }, auth: { ...auth, pass: 'wrong' } },
  'ignoreTLS (plaintext) + auth': { ...base, ignoreTLS: true, auth },
  'requireTLS + ca, no auth (send)': { ...base, requireTLS: true, tls: { ca } },
};
const downCases = {
  'requireTLS + ca + auth (defaults)': cases['requireTLS + ca + auth'],
  'requireTLS + ca + auth, connectionTimeout 3000, greetingTimeout 3000': { ...cases['requireTLS + ca + auth'], connectionTimeout: 3000, greetingTimeout: 3000, socketTimeout: 5000 },
};
const sel = phase === 'up' ? cases : downCases;
for (const [name, opts] of Object.entries(sel)) {
  const tr = nodemailer.createTransport(opts);
  const s = performance.now();
  try {
    if (name.endsWith('(send)')) {
      await tr.sendMail({ from: 'noreply@example.com', to: 'rr-c4-spike2-x@example.com', subject: 'q7 noauth', text: 'x' });
    } else {
      await tr.verify();
    }
    console.log(`${name}: OK in ${Math.round(performance.now() - s)}ms`);
    if (phase === 'up' && name === 'requireTLS + ca + auth') {
      const info = await tr.sendMail({ from: 'noreply@example.com', to: 'rr-c4-spike2-applicant@example.com', subject: 'rr-c4-spike2 q7 STARTTLS', text: 'hello' });
      console.log(`  sendMail: ${info.response}`);
    }
  } catch (e) {
    console.log(`${name}: FAIL in ${Math.round(performance.now() - s)}ms`, JSON.stringify({ code: e.code, command: e.command, responseCode: e.responseCode, message: String(e.message).slice(0, 140) }));
  }
  tr.close();
}
