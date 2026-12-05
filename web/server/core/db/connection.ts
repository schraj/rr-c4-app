// Builds a Kysely instance on tedious for the given settings. The application's pool (with its timeouts and the
// operation deadline, A25) and the migration tool (with its long request timeout, A18) each pass their own timing.
import { Kysely, MssqlDialect } from "kysely";
import * as Tarn from "tarn";
import * as Tedious from "tedious";
import { DeadlineExceeded, enlistForRequest } from "./deadline.ts";

/** Where the database is and how to sign in to it; server/config.ts reads these from the environment. */
export interface DatabaseSettings {
  host: string;
  port: number;
  database: string;
  user: string;
  password: string;
  trustServerCertificate: boolean;
}

export interface ConnectionTiming {
  connectTimeoutMs: number;
  requestTimeoutMs: number;
}

/**
 * The application pool's limits; without them tarn retries a failed connect until its 30 s acquire timeout. A pool
 * built with them also keeps each request to the deadline of the operation that started it (deadline.ts).
 */
export interface PoolOptions {
  max: number;
  acquireTimeoutMs: number;
  cancelTimeoutMs: number;
}

/**
 * A connection that keeps to the running operation's deadline: each request gets the time left as its timeout, and
 * no request or commit starts once the deadline has passed.
 */
class DeadlineConnection extends Tedious.Connection {
  override execSql(request: Tedious.Request, options?: Parameters<Tedious.Connection["execSql"]>[1]): void {
    const left = enlistForRequest(this);
    if (left !== undefined) request.setTimeout(left);
    super.execSql(request, options);
  }

  override beginTransaction(
    callback: Parameters<Tedious.Connection["beginTransaction"]>[0],
    name?: string,
    isolationLevel?: number,
  ): void {
    if (this.refusedAfterDeadline(callback)) return;
    super.beginTransaction(callback, name, isolationLevel);
  }

  override commitTransaction(callback: Parameters<Tedious.Connection["commitTransaction"]>[0], name?: string): void {
    if (this.refusedAfterDeadline(callback)) return;
    super.commitTransaction(callback, name);
  }

  private refusedAfterDeadline(callback: (error?: Error | null) => void): boolean {
    try {
      enlistForRequest(this);
      return false;
    } catch (error) {
      if (!(error instanceof DeadlineExceeded)) throw error;
      callback(error);
      return true;
    }
  }
}

export function createKysely<Tables>(
  settings: DatabaseSettings,
  timing: ConnectionTiming,
  pool?: PoolOptions,
): Kysely<Tables> {
  const Connection = pool ? DeadlineConnection : Tedious.Connection;
  return new Kysely<Tables>({
    dialect: new MssqlDialect({
      tarn: {
        ...Tarn,
        options: pool
          ? { min: 0, max: pool.max, propagateCreateError: true, acquireTimeoutMillis: pool.acquireTimeoutMs }
          : { min: 0, max: 10 },
      },
      tedious: {
        ...Tedious,
        connectionFactory: () =>
          new Connection({
            server: settings.host,
            authentication: { type: "default", options: { userName: settings.user, password: settings.password } },
            options: {
              port: settings.port,
              database: settings.database,
              encrypt: true,
              trustServerCertificate: settings.trustServerCertificate,
              connectTimeout: timing.connectTimeoutMs,
              requestTimeout: timing.requestTimeoutMs,
              ...(pool ? { cancelTimeout: pool.cancelTimeoutMs } : {}),
            },
          }),
      },
    }),
  });
}
