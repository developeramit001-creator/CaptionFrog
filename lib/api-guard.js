// Best-effort per-instance protection; use an edge firewall for shared limits.
const buckets = new Map();
export function guard(req, scope) {
  const origin = req.headers.get('origin');
  const allowed = new Set([new URL(req.url).origin, 'https://www.captionfrog.com', 'https://captionfrog.com', ...(process.env.DEEPGRAM_ALLOWED_ORIGINS || '').split(',').map(s => s.trim()).filter(Boolean)]);
  if (origin && !allowed.has(origin)) return Response.json({error:'Request origin is not allowed.'}, {status:403});
  const ip = req.headers.get('x-vercel-forwarded-for')?.split(',')[0].trim() || 'unknown';
  const now = Date.now();
  for (const [key, value] of buckets) if (value.until <= now) buckets.delete(key);
  const key = `${scope}:${ip}`;
  const entry = buckets.get(key) || {count:0, until:now+60000};
  if (entry.count >= 10 || (!buckets.has(key) && buckets.size >= 10000)) {
    const seconds = Math.max(1, Math.ceil((entry.until-now)/1000));
    return Response.json({error:`Please try again in ${seconds} seconds. Your video is safe.`}, {status:429, headers:{'Retry-After':String(seconds),'Cache-Control':'no-store'}});
  }
  entry.count++; buckets.set(key,entry);
  return null;
}
