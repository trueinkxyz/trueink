type Bucket = { hits: number[]; seen: number };

const buckets = new Map<string, Bucket>();
const MAX_KEYS = 4096;
const MAX_WINDOW_MS = 60_000;

const GLOBAL_MAX: Record<string, number> = {
  scan: 120,
  mcp: 180,
  challenge: 48,
  launch: 32,
  og: 60,
  badge: 90,
  telegram: 60,
  radar: 60,
  "token-meta": 120,
};

function normalizeIp(value: string): string | null {
  const trimmed = value.trim().replace(/^\[|\]$/g, "").slice(0, 80);
  if (!trimmed) return null;
  if (trimmed.includes(":")) {
    return /^[0-9a-fA-F:.]+$/.test(trimmed) ? trimmed.toLowerCase() : null;
  }
  if (/^\d{1,3}(?:\.\d{1,3}){3}$/.test(trimmed)) return trimmed;
  return null;
}

function sweep(now: number) {
  for (const [key, bucket] of buckets) {
    bucket.hits = bucket.hits.filter((stamp) => now - stamp < MAX_WINDOW_MS);
    if (bucket.hits.length === 0 && now - bucket.seen > MAX_WINDOW_MS) buckets.delete(key);
  }
  while (buckets.size > MAX_KEYS) {
    const oldest = buckets.keys().next().value;
    if (oldest == null) break;
    buckets.delete(oldest);
  }
}

function touch(key: string, bucket: Bucket) {
  buckets.delete(key);
  buckets.set(key, bucket);
}

function hit(key: string, max: number, windowMs: number, now: number): boolean {
  const current = buckets.get(key) ?? { hits: [], seen: now };
  const recent = current.hits.filter((stamp) => now - stamp < windowMs);
  if (recent.length >= max) {
    current.hits = recent;
    current.seen = now;
    touch(key, current);
    return false;
  }
  recent.push(now);
  current.hits = recent;
  current.seen = now;
  touch(key, current);
  if (buckets.size > MAX_KEYS) sweep(now);
  return true;
}

export function allow(key: string, max: number, windowMs: number): boolean {
  const now = Date.now();
  sweep(now);
  const route = key.split(":")[0] || "route";
  const globalMax = GLOBAL_MAX[route] ?? Math.max(max * 8, max);
  if (!hit(`global:${route}`, globalMax, windowMs, now)) return false;
  return hit(key, max, windowMs, now);
}

export function clientKey(request: Request): string {
  const hops = (request.headers.get("x-forwarded-for") || "")
    .split(",")
    .map(normalizeIp)
    .filter((value): value is string => Boolean(value));
  // The nearest reverse proxy appends the address it observed. Earlier hops are client-controlled.
  if (hops.length) return hops[hops.length - 1];
  const realIp = normalizeIp(request.headers.get("x-real-ip") || "");
  if (realIp) return realIp;
  return "local";
}
