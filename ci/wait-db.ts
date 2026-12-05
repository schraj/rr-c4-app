// Waits until SQL Server accepts a sign-in (up to 3 minutes), then creates the application's database if it is
// missing. Settings from the DB_* variables, as the application reads them.
import { Connection, Request } from "tedious";

const env = (name: string): string => {
  const value = process.env[name];
  if (!value) throw new Error(`${name} is not set`);
  return value;
};

function run(sql: string): Promise<void> {
  return new Promise((resolve, reject) => {
    const connection = new Connection({
      server: env("DB_HOST"),
      authentication: { type: "default", options: { userName: env("DB_USER"), password: env("DB_PASSWORD") } },
      options: {
        port: Number(process.env["DB_PORT"] ?? 1433),
        database: "master",
        encrypt: true,
        trustServerCertificate: true,
        connectTimeout: 5_000,
      },
    });
    connection.on("connect", (error) => {
      if (error) return reject(error);
      connection.execSql(new Request(sql, (failure) => (connection.close(), failure ? reject(failure) : resolve())));
    });
    connection.connect();
  });
}

const deadline = Date.now() + 180_000;
for (;;) {
  try {
    await run("SELECT 1");
    break;
  } catch (error) {
    if (Date.now() > deadline) throw error;
    await new Promise((resolve) => setTimeout(resolve, 2_000));
  }
}
const name = env("DB_NAME").replace(/]/g, "]]");
await run(`IF DB_ID(N'${name.replace(/'/g, "''")}') IS NULL CREATE DATABASE [${name}]`);
console.log(`SQL Server answers; database ${env("DB_NAME")} exists`);
