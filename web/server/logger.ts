// The server's logger: pino, one JSON line per record on standard output (QR-09).
import { pino, type DestinationStream, type Logger } from "pino";

export type { Logger };

export function createLogger(destination?: DestinationStream): Logger {
  const options = { base: { pid: process.pid } };
  return destination ? pino(options, destination) : pino(options);
}
