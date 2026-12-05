// The test-only setup routes (A12, DR-09). server/index.ts mounts them only when TEST_ROUTES_ENABLED is exactly
// "true"; otherwise /__test/… is an unknown path like any other. They set up data and never answer with anything
// a spec could read: a success has no body, and a refusal carries only its reason code.
import express, { type ErrorRequestHandler, type Express, type Request, type Response } from "express";
import { checkFormInput, type Core, type CreateAccountRefusal } from "../core/index.ts";
import { insertAccount, resetLimits } from "../core/testing.ts";

const FIELDS = ["email", "password", "question", "answer"] as const;

// "unavailable" is the database, not the request, so it is the one refusal outside 4xx.
const REFUSAL_STATUS: Record<CreateAccountRefusal, number> = {
  "password-rule": 422,
  "not-created": 422,
  duplicate: 409,
  limited: 429,
  unavailable: 503,
};

function refuse(res: Response, status: number, body: Record<string, unknown>): void {
  res.status(status).json(body);
}

async function createAccount(core: Core, req: Request, res: Response): Promise<void> {
  const body: unknown = req.body;
  if (typeof body !== "object" || body === null) return refuse(res, 400, { reason: "malformed" });
  const fields = body as Record<string, unknown>;
  if (!FIELDS.every((name) => typeof fields[name] === "string")) return refuse(res, 400, { reason: "malformed" });
  const checked = checkFormInput("create-account", {
    email: fields["email"] as string,
    password: fields["password"] as string,
    question: fields["question"] as string,
    answer: fields["answer"] as string,
  });
  if (!checked.ok) {
    return refuse(
      res,
      422,
      checked.reason === "missing" ? { reason: "missing", missing: checked.missing } : { reason: checked.reason },
    );
  }
  const result = await insertAccount(core, checked.input);
  if (!result.ok) return refuse(res, REFUSAL_STATUS[result.reason], { reason: result.reason });
  res.status(201).end();
}

// A body that is not JSON is refused here, so the error never reaches the application's error page.
const malformedBody: ErrorRequestHandler = (error, _req, res, next) => {
  if ((error as { type?: unknown }).type === "entity.parse.failed") return refuse(res, 400, { reason: "malformed" });
  next(error);
};

export const exposed = insertAccount;

/** Adds POST /__test/accounts and POST /__test/limits/reset, both on this core instance. */
export function mountTestRoutes(app: Express, core: Core): void {
  const routes = express.Router();
  routes.post("/accounts", express.json(), (req, res) => createAccount(core, req, res));
  routes.post("/limits/reset", (_req, res) => {
    resetLimits(core);
    res.status(204).end();
  });
  routes.use(malformedBody);
  app.use("/__test", routes);
}
