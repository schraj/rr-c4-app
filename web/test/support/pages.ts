// Helpers for the tests that use the pages as a browser does, through Supertest: posting the sign-in and creation
// forms, reading the sign-in cookie from a response, and reading who the header says is signed in. Supertest's cookie jar
// does not send a Secure cookie over HTTP, so the tests carry the cookie themselves (system design, section 9).
import type { Express } from "express";
import request from "supertest";
import type { Response } from "supertest";

export const COOKIE_NAME = "rr_auth";
export const FAILURE = "Your login attempt was not successful. Please try again.";
export const TOO_MANY = "Too many attempts. Please try again later.";
export const NOT_CREATED = "Your account was not created. Please try again.";
export const IN_USE = "The e-mail address that you entered is already in use. Please enter a different e-mail address.";
export const PASSWORD_RULE = "Password length minimum: 8. Non-alphanumeric characters required: 1.";
export const MISMATCH = "The Password and Confirmation Password must match.";
export const SIGNED_OUT_HEADER = "Welcome: View Login Options";

/** Every Set-Cookie line of a response. */
export function setCookies(response: Response): string[] {
  const header = response.headers["set-cookie"] as string[] | string | undefined;
  return header === undefined ? [] : Array.isArray(header) ? header : [header];
}

/** The response's Set-Cookie lines for the sign-in cookie. */
export function authCookieLines(response: Response): string[] {
  return setCookies(response).filter((line) => line.startsWith(`${COOKIE_NAME}=`));
}

/** The sign-in cookie a response set, as a Cookie header value ("rr_auth=…"); throws when there is none. */
export function authCookie(response: Response): string {
  const lines = authCookieLines(response);
  if (lines.length !== 1) throw new Error(`setup: expected one sign-in cookie, got ${lines.length}`);
  return (lines[0] ?? "").split(";", 1)[0] ?? "";
}

/** The attributes of a Set-Cookie line, by lower-case name; a flag maps to "". */
export function cookieAttributes(line: string): Map<string, string> {
  const attributes = new Map<string, string>();
  for (const part of line.split(";").slice(1)) {
    const [name = "", ...value] = part.trim().split("=");
    attributes.set(name.toLowerCase(), value.join("="));
  }
  return attributes;
}

export interface SignInForm {
  userName: string;
  password: string;
  remember?: boolean;
  /** The page's query, such as "?ReturnUrl=…". */
  query?: string;
  cookie?: string;
  origin?: string;
  path?: string;
}

/** Posts the sign-in form as a browser without script does. */
export function postSignIn(app: Express, form: SignInForm) {
  const fields: Record<string, string> = { UserName: form.userName, Password: form.password };
  if (form.remember) fields["RememberMe"] = "on";
  let sent = request(app)
    .post(`${form.path ?? "/login"}${form.query ?? ""}`)
    .type("form")
    .redirects(0);
  if (form.cookie !== undefined) sent = sent.set("Cookie", form.cookie);
  if (form.origin !== undefined) sent = sent.set("Origin", form.origin);
  return sent.send(fields);
}

export interface CreateForm {
  email: string;
  /** "Passw0rd!" when left out. */
  password?: string;
  /** "Confirm Password"; the password when left out. */
  confirmPassword?: string;
  question?: string;
  answer?: string;
  /** The page's query, such as "?ReturnUrl=…". */
  query?: string;
  cookie?: string;
  origin?: string;
  path?: string;
}

/** Posts the creation form as a browser without script does. */
export function postCreate(app: Express, form: CreateForm) {
  const password = form.password ?? "Passw0rd!";
  const fields: Record<string, string> = {
    Email: form.email,
    Password: password,
    ConfirmPassword: form.confirmPassword ?? password,
    Question: form.question ?? "Favourite colour?",
    Answer: form.answer ?? "Blue",
  };
  let sent = request(app)
    .post(`${form.path ?? "/Login/CreateUser"}${form.query ?? ""}`)
    .type("form")
    .redirects(0);
  if (form.cookie !== undefined) sent = sent.set("Cookie", form.cookie);
  if (form.origin !== undefined) sent = sent.set("Origin", form.origin);
  return sent.send(fields);
}

/** Signs in through the page and returns the sign-in cookie; throws when the page does not sign in. */
export async function signInThroughPage(app: Express, form: SignInForm): Promise<string> {
  const response = await postSignIn(app, form);
  if (response.status !== 302) throw new Error(`setup: sign-in answered ${response.status}`);
  return authCookie(response);
}

/** The header's "Welcome" text on the sign-in page for this cookie (or none). */
export async function welcomeText(app: Express, cookie?: string): Promise<string> {
  let sent = request(app).get("/login");
  if (cookie !== undefined) sent = sent.set("Cookie", cookie);
  const response = await sent.expect(200);
  const match = /aria-haspopup="true">([^<]*)</.exec(response.text);
  if (!match) throw new Error("reading: no Welcome item on the sign-in page");
  return match[1] ?? "";
}
