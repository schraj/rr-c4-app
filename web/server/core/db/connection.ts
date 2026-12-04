// Builds a Kysely instance on tedious for the given settings. The application's pool (with its timeouts,
// A25) and the migration tool (with its long request timeout, A18) each pass their own timing.
import { Kysely, MssqlDialect } from "kysely";
import * as Tarn from "tarn";
import * as Tedious from "tedious";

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

export function createKysely<Tables>(settings: DatabaseSettings, timing: ConnectionTiming): Kysely<Tables> {
  return new Kysely<Tables>({
    dialect: new MssqlDialect({
      tarn: { ...Tarn, options: { min: 0, max: 10 } },
      tedious: {
        ...Tedious,
        connectionFactory: () =>
          new Tedious.Connection({
            server: settings.host,
            authentication: { type: "default", options: { userName: settings.user, password: settings.password } },
            options: {
              port: settings.port,
              database: settings.database,
              encrypt: true,
              trustServerCertificate: settings.trustServerCertificate,
              connectTimeout: timing.connectTimeoutMs,
              requestTimeout: timing.requestTimeoutMs,
            },
          }),
      },
    }),
  });
}
