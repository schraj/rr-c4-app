// Q7 supplement: plaintext (ignoreTLS) send against the STARTTLS-required smtp4dev; shows the server side refuses.
import nodemailer from 'nodemailer';
const tr = nodemailer.createTransport({ host: 'localhost', port: 5425, secure: false, ignoreTLS: true, auth: { user: process.env.SMTP_USER, pass: process.env.SMTP_PASS }, logger: false });
try { const i = await tr.sendMail({ from: 'noreply@example.com', to: 'rr-c4-spike2-plain@example.com', subject: 'q7 plaintext', text: 'x' }); console.log('plaintext send OK', i.response); }
catch (e) { console.log('plaintext send FAIL', JSON.stringify({ code: e.code, command: e.command, responseCode: e.responseCode, message: String(e.message).slice(0, 140) })); }
