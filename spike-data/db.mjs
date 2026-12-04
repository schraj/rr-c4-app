// Shared Kysely + MssqlDialect (tedious + tarn) factory for the spike.
import { Kysely, MssqlDialect } from 'kysely';
import * as Tedious from 'tedious';
import * as Tarn from 'tarn';

export function makeDb({ database = 'spike', connectTimeout = 3000, requestTimeout = 5000, pool = {} } = {}) {
  const password = process.env.MSSQL_SA_PASSWORD;
  if (!password) throw new Error('MSSQL_SA_PASSWORD not set (source spike-data/.env)');
  return new Kysely({
    dialect: new MssqlDialect({
      tarn: { ...Tarn, options: { min: 0, max: 10, ...pool } },
      tedious: {
        ...Tedious,
        connectionFactory: () => new Tedious.Connection({
          server: '127.0.0.1',
          authentication: { type: 'default', options: { userName: 'sa', password } },
          options: { port: 14633, database, trustServerCertificate: true, encrypt: true, connectTimeout, requestTimeout },
        }),
      },
    }),
  });
}
