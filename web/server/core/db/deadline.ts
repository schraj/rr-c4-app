// One deadline over a whole database operation (A25): acquisition and every query. Each query is given the time
// left before it; none starts after the deadline; at the deadline the caller is answered at once and the
// operation's connections are closed, so the pool discards them instead of handing them out again.
import { AsyncLocalStorage } from "node:async_hooks";
import type { Clock } from "../types.ts";

export class DeadlineExceeded extends Error {
  override name = "DeadlineExceeded";
}

/** What a deadline needs of a connection: closing it. */
export interface Closable {
  close(): void;
}

interface Operation {
  readonly clock: Clock;
  readonly endsAt: number;
  /** Expired: the deadline passed, and nothing more may start. Done: the work settled before it. */
  state: "running" | "expired" | "done";
  readonly connections: Set<Closable>;
}

const current = new AsyncLocalStorage<Operation>();

function closeAll(operation: Operation): void {
  for (const connection of operation.connections) connection.close();
  operation.connections.clear();
}

/**
 * Called by a connection before it starts a request: enlists the connection in the running operation and returns
 * the time left, or undefined outside an operation. Throws once the deadline has passed.
 */
export function enlistForRequest(connection: Closable): number | undefined {
  const operation = current.getStore();
  // A request started from a settled operation's context (the pool validating a connection it hands on) is not
  // part of that operation.
  if (operation === undefined || operation.state === "done") return undefined;
  const left = Math.floor(operation.endsAt - operation.clock.elapsed());
  if (operation.state === "expired" || left <= 0) throw new DeadlineExceeded("the operation's deadline has passed");
  operation.connections.add(connection);
  return left;
}

/**
 * Runs `work` under a deadline of `ms`, timed on the injected clock. A failure that `isUnavailable` classes as the database being unreachable
 * also closes the operation's connections, since they may be in an unknown state.
 */
export async function withinDeadline<T>(
  clock: Clock,
  ms: number,
  work: () => Promise<T>,
  isUnavailable: (error: unknown) => boolean,
): Promise<T> {
  const operation: Operation = { clock, endsAt: clock.elapsed() + ms, state: "running", connections: new Set() };
  let timer: NodeJS.Timeout | undefined;
  const deadline = new Promise<never>((_resolve, reject) => {
    timer = setTimeout(() => {
      operation.state = "expired";
      closeAll(operation);
      reject(new DeadlineExceeded(`the operation took longer than ${ms} ms`));
    }, ms);
  });
  const running = current.run(operation, work);
  // After the deadline the work may still fail (its connection was closed); the caller has had its answer.
  running.catch(() => undefined);
  try {
    const result = await Promise.race([running, deadline]);
    operation.state = "done";
    return result;
  } catch (error) {
    if (operation.state === "running") operation.state = "done";
    if (isUnavailable(error)) closeAll(operation);
    throw error;
  } finally {
    clearTimeout(timer);
  }
}
