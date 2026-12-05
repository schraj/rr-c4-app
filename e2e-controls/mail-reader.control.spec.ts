// A control for the new driver's mail readers (A24): no parity spec of the slice expects a mail, so only this
// shows that markMailbox and mailReceivedSince find a mail that arrived. It sends two mails to the catcher the
// new application uses, through the same relay settings (MAIL_HOST, MAIL_PORT, MAIL_USER, MAIL_PASSWORD, and
// MAIL_TLS_CA_FILE or the local certificate), one before the mark and one after it.
import { readFileSync } from "node:fs";
import { expect, test } from "@playwright/test";
import nodemailer from "nodemailer";
import { NewDriver } from "../e2e/drivers/new.ts";

function setting(name: string): string {
  const value = process.env[name];
  if (!value) throw new Error(`control: ${name} is not set`);
  return value;
}

async function send(to: string): Promise<void> {
  const transport = nodemailer.createTransport({
    host: setting("MAIL_HOST"),
    port: Number(setting("MAIL_PORT")),
    requireTLS: true,
    auth: { user: setting("MAIL_USER"), pass: setting("MAIL_PASSWORD") },
    tls: {
      ca: readFileSync(process.env["MAIL_TLS_CA_FILE"] || new URL("../.local/certs/ca.pem", import.meta.url)),
    },
  });
  try {
    await transport.sendMail({ from: "rr-c4-control@example.com", to, subject: "rr-c4 control", text: "control" });
  } finally {
    transport.close();
  }
}

test("[A24] the mail readers find a mail sent after the mark, and not one sent before it", async ({
  browser,
  page,
}) => {
  const driver = new NewDriver(page, () => browser.newContext());
  const unique = `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
  const before = `rr-c4-ctl-before-${unique}@example.com`;
  const after = `rr-c4-ctl-after-${unique}@example.com`;
  await send(before);
  // The mark is the catcher's Date header: whole seconds, which its server refreshes once a second, so it can be
  // up to two seconds behind. Wait past that before taking it.
  await new Promise((resolve) => setTimeout(resolve, 2_500));
  const mark = await driver.markMailbox();
  await send(after);
  expect(await driver.mailReceivedSince(mark, after)).toHaveLength(1);
  expect(await driver.mailReceivedSince(mark, before)).toEqual([]);
});
