// Sliding-window limiter kept in process memory.
// ponytail: per serverless instance, so the real ceiling is limit x instances. Enough to blunt a
// runaway script; move to a shared store (Upstash, or a Postgres counter) if abuse shows up.
const hits = new Map<string, number[]>();

/** True if the call is allowed. */
export function rateLimit(key: string, limit: number, windowMs: number, now = Date.now()): boolean {
  const recent = (hits.get(key) ?? []).filter((t) => now - t < windowMs);
  if (recent.length >= limit) {
    hits.set(key, recent);
    return false;
  }
  recent.push(now);
  hits.set(key, recent);
  if (hits.size > 10_000) hits.clear(); // bound memory
  return true;
}
