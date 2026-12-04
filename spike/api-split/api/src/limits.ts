import { RateLimiterMemory, RateLimiterRes } from "rate-limiter-flexible";
// DR-07's sign-in buckets (A9), in memory; one API process (A13).
const FIFTEEN_MIN = 15 * 60;
export function createLimits() {
  const perClient = new RateLimiterMemory({ keyPrefix: "c", points: 100, duration: FIFTEEN_MIN, blockDuration: FIFTEEN_MIN });
  const perAccountClient = new RateLimiterMemory({ keyPrefix: "ac", points: 10, duration: FIFTEEN_MIN, blockDuration: FIFTEEN_MIN });
  const perAccount = new RateLimiterMemory({ keyPrefix: "a", points: 50, duration: FIFTEEN_MIN, blockDuration: FIFTEEN_MIN });
  const all = [perClient, perAccountClient, perAccount];
  return {
    /** Takes a point from each bucket in A9's order; on a refusal gives back what this attempt took. */
    async take(clientKey: string, accountKey: string): Promise<{ ok: true; giveBack: () => Promise<void> } | { ok: false }> {
      const keys = [clientKey, `${accountKey}|${clientKey}`, accountKey];
      const taken: number[] = [];
      for (let i = 0; i < all.length; i++) {
        try {
          await all[i].consume(keys[i]);
          taken.push(i);
        } catch (e) {
          if (!(e instanceof RateLimiterRes)) throw e;
          for (const j of taken) await all[j].reward(keys[j]);
          return { ok: false };
        }
      }
      return { ok: true, giveBack: async () => { for (const j of taken) await all[j].reward(keys[j]); } };
    },
    async reset() { /* new limiters are cheaper than enumerating keys */ },
    buckets: { perClient, perAccountClient, perAccount },
  };
}
export type Limits = ReturnType<typeof createLimits>;
