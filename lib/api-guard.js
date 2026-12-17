// Shared fixed-window limit. Configure Upstash REST credentials on every instance.
// Production fails closed if the limiter is unavailable; local development needs no Redis.
export async function guard(req, scope) {
  const origin = req.headers.get('origin');
  const allowed = new Set([new URL(req.url).origin, 'https://www.captionfrog.com', 'https://captionfrog.com', ...(process.env.DEEPGRAM_ALLOWED_ORIGINS || '').split(',').map(s => s.trim()).filter(Boolean)]);
  const reply = (error, status, retry) => Response.json({ error, ...(retry ? { retryAfter: retry } : {}) }, { status, headers: { 'Cache-Control': 'no-store', ...(retry ? { 'Retry-After': String(retry) } : {}) } });
  if (req.headers.get('sec-fetch-site') === 'cross-site' || (origin && !allowed.has(origin))) return reply('Please open CaptionFrog directly and try again.', 403);
  const url = process.env.UPSTASH_REDIS_REST_URL;
  const token = process.env.UPSTASH_REDIS_REST_TOKEN;
  if (!url || !token) return process.env.NODE_ENV === 'development' ? null : reply('Caption service temporarily unavailable. Please try again shortly.', 503);
  const ip = (req.headers.get('x-vercel-forwarded-for') || req.headers.get('x-real-ip') || 'unknown').split(',')[0].trim();
  const key = `captionfrog:v1:${scope}:${ip}`;
  const script = "local n=redis.call('INCR',KEYS[1]); if n==1 then redis.call('EXPIRE',KEYS[1],60) end; return {n,redis.call('TTL',KEYS[1])}";
  try {
    const r = await fetch(url, { method: 'POST', headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' }, body: JSON.stringify(['EVAL', script, 1, key]), cache: 'no-store', signal: AbortSignal.timeout(4000) });
    const j = await r.json();
    if (!r.ok || !Array.isArray(j.result) || !Number.isFinite(j.result[0])) throw new Error('Limiter unavailable');
    if (j.result[0] > 10) return reply('Please wait before trying again. Your video remains available in this session.', 429, Math.max(1, j.result[1] || 60));
    return null;
  } catch { return reply('Caption service temporarily unavailable. Please try again shortly.', 503); }
}
