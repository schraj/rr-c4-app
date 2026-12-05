// The attempt limiter (DR-07, A9): rate-limiter-flexible's memory store, in this one process (A13). A point is
// taken from each bucket before the password is checked, so parallel attempts cannot all pass a check made first.
import { RateLimiterMemory, RateLimiterRes } from "rate-limiter-flexible";
import type { ClientAddress } from "../types.ts";
import { clientKey } from "./client-key.ts";
import {
  CREATION_PER_CLIENT,
  CREATION_WINDOW_SECONDS,
  SIGN_IN_BLOCK_SECONDS,
  SIGN_IN_PER_ACCOUNT,
  SIGN_IN_PER_ACCOUNT_AND_CLIENT,
  SIGN_IN_PER_CLIENT,
  SIGN_IN_WINDOW_SECONDS,
} from "./policy.ts";

interface Buckets {
  signInPerAccountAndClient: RateLimiterMemory;
  signInPerAccount: RateLimiterMemory;
  signInPerClient: RateLimiterMemory;
  creationPerClient: RateLimiterMemory;
}

function signInBucket(keyPrefix: string, points: number): RateLimiterMemory {
  return new RateLimiterMemory({
    keyPrefix,
    points,
    duration: SIGN_IN_WINDOW_SECONDS,
    blockDuration: SIGN_IN_BLOCK_SECONDS,
  });
}

function freshBuckets(): Buckets {
  return {
    signInPerAccountAndClient: signInBucket("sign-in-account-client", SIGN_IN_PER_ACCOUNT_AND_CLIENT),
    signInPerAccount: signInBucket("sign-in-account", SIGN_IN_PER_ACCOUNT),
    signInPerClient: signInBucket("sign-in-client", SIGN_IN_PER_CLIENT),
    // No block: a refusal lasts until the window that holds the 20 attempts ends.
    creationPerClient: new RateLimiterMemory({
      keyPrefix: "create-client",
      points: CREATION_PER_CLIENT,
      duration: CREATION_WINDOW_SECONDS,
    }),
  };
}

type Taken = { allowed: true } | { allowed: false; blockStarted: boolean };

/** Takes one point; a refusal says whether this attempt is the one that started the bucket's block. */
async function take(bucket: RateLimiterMemory, key: string): Promise<Taken> {
  try {
    await bucket.consume(key);
    return { allowed: true };
  } catch (refusal) {
    if (!(refusal instanceof RateLimiterRes)) throw refusal;
    return { allowed: false, blockStarted: refusal.consumedPoints === bucket.points + 1 };
  }
}

/** One sign-in attempt's points: taken bucket by bucket, and given back together. */
export interface SignInAttemptPoints {
  /** The per-client point, taken first (A9). */
  takeClient(): Promise<boolean>;
  /** The per-account-and-client and per-account points, keyed by the account (A9). */
  takeAccount(accountKey: string): Promise<{ allowed: true } | { allowed: false; accountBlockStarted: boolean }>;
  /** Gives back every point this attempt has taken (a bucket refused, or the sign-in succeeded). */
  giveBack(): Promise<void>;
}

export interface Limiter {
  signInAttempt(client: ClientAddress): SignInAttemptPoints;
  /** Takes one creation point for the client; never given back. */
  takeCreation(client: ClientAddress): Promise<boolean>;
  /** Clears every counter (the test route's reset, A12). */
  reset(): void;
}

export function createLimiter(): Limiter {
  let buckets = freshBuckets();
  return {
    signInAttempt(client) {
      const clientPart = clientKey(client);
      const current = buckets;
      const taken: [RateLimiterMemory, string][] = [];
      const takeOne = async (bucket: RateLimiterMemory, key: string) => {
        const result = await take(bucket, key);
        if (result.allowed) taken.push([bucket, key]);
        return result;
      };
      return {
        async takeClient() {
          return (await takeOne(current.signInPerClient, clientPart)).allowed;
        },
        async takeAccount(accountKey) {
          const pair = await takeOne(current.signInPerAccountAndClient, `${accountKey}|${clientPart}`);
          if (!pair.allowed) return { allowed: false, accountBlockStarted: false };
          const account = await takeOne(current.signInPerAccount, accountKey);
          if (!account.allowed) return { allowed: false, accountBlockStarted: account.blockStarted };
          return { allowed: true };
        },
        async giveBack() {
          await Promise.all(taken.splice(0).map(([bucket, key]) => bucket.reward(key)));
        },
      };
    },
    async takeCreation(client) {
      return (await take(buckets.creationPerClient, clientKey(client))).allowed;
    },
    reset() {
      buckets = freshBuckets();
    },
  };
}
