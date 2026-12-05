// A logger sink for tests: every JSON line written to it, parsed into the records array.
import { Writable } from "node:stream";

export function jsonLineSink(): { sink: Writable; records: Record<string, unknown>[] } {
  const records: Record<string, unknown>[] = [];
  const sink = new Writable({
    write(chunk: Buffer, _encoding, done) {
      for (const line of chunk.toString("utf8").split("\n"))
        if (line.trim()) records.push(JSON.parse(line) as Record<string, unknown>);
      done();
    },
  });
  return { sink, records };
}
