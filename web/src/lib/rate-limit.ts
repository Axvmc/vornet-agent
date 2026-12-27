// lib/rate-limit.ts — in-memory rate limiter (per IP)

type Entry = { count: number; resetAt: number };
const buckets = new Map<string, Entry>();

export function rateLimit(
  key: string,
  opts: { max: number; windowMs: number }
): { ok: boolean; remaining: number; resetIn: number } {
  const now = Date.now();
  const cur = buckets.get(key);

  if (!cur || cur.resetAt < now) {
    buckets.set(key, { count: 1, resetAt: now + opts.windowMs });
    return { ok: true, remaining: opts.max - 1, resetIn: opts.windowMs };
  }
  if (cur.count >= opts.max) {
    return { ok: false, remaining: 0, resetIn: cur.resetAt - now };
  }
  cur.count++;
  return { ok: true, remaining: opts.max - cur.count, resetIn: cur.resetAt - now };
}

/**
 * Compat wrapper untuk route yang memakai API lama:
 *   checkRateLimit(key, { limit, windowMs })  →  { allowed, resetAt }
 */
export function checkRateLimit(
  key: string,
  opts: { limit: number; windowMs: number }
): { allowed: boolean; resetAt: number } {
  const res = rateLimit(key, { max: opts.limit, windowMs: opts.windowMs });
  return {
    allowed: res.ok,
    resetAt: Date.now() + res.resetIn,
  };
}

export function getClientIp(req: Request): string {
  const h = req.headers;
  return (
    h.get("x-forwarded-for")?.split(",")[0]?.trim() ||
    h.get("x-real-ip") ||
    "unknown"
  );
}