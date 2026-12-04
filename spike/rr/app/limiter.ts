// Attempt limiter living inside server code (called from the action), not in
// path-matched Express middleware. Fixed window per client IP, in memory.
const MAX = 5;
const WINDOW_MS = 60_000;
const hits = new Map<string, { count: number; start: number }>();
export function registerAttempt(key: string): { allowed: boolean; count: number } {
  const now = Date.now();
  let h = hits.get(key);
  if (!h || now - h.start > WINDOW_MS) { h = { count: 0, start: now }; hits.set(key, h); }
  h.count += 1;
  return { allowed: h.count <= MAX, count: h.count };
}
export function resetAll() { hits.clear(); }
