// The one clock (A19): the only place the application reads the current time. server/index.ts passes this
// instance to core, the session and health; tests move it with Vitest's fake timers.
import type { Clock } from "./core/index.ts";

export const systemClock: Clock = {
  now: () => new Date(),
  elapsed: () => performance.now(),
};
