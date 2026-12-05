// The production server (server/index.ts over the built bundle) with a logger whose records the test can read.
// Run `npm run build` first: integration tests run against the production build, never a development server.
// The core instance's database pool connects on first use; a test that uses the database calls close().
import { Writable } from "node:stream";
import { systemClock } from "../../server/clock.ts";
import { readSettings, type Settings } from "../../server/config.ts";
import type { Clock } from "../../server/core/index.ts";
import { createApplication } from "../../server/index.ts";
import { createLogger } from "../../server/logger.ts";

export function startTestApp(overrides: Partial<Settings> = {}, clock: Clock = systemClock) {
  const records: Record<string, unknown>[] = [];
  const sink = new Writable({
    write(chunk: Buffer, _encoding, done) {
      for (const line of chunk.toString("utf8").split("\n"))
        if (line.trim()) records.push(JSON.parse(line) as Record<string, unknown>);
      done();
    },
  });
  const settings = { ...readSettings(), ...overrides };
  const { server, core, close } = createApplication({ settings, logger: createLogger(sink), clock });
  return { app: server, core, close, settings, records };
}
