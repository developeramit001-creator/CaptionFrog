import { guard } from '../../../lib/api-guard';

export const runtime = 'nodejs';

// =====================================================
// TODO: PRODUCTION SECURITY
// Enable the following security checks before public launch.
// =====================================================

/*

const attempts = new Map();

function allowed(req) {
  const now = Date.now();

  for (const [k, v] of attempts) {
    if (v.until <= now) attempts.delete(k);
  }

  const ip =
    req.headers
      .get('x-vercel-forwarded-for')
      ?.split(',')[0]
      ?.trim() || 'unknown';

  const entry = attempts.get(ip) || {
    count: 0,
    until: now + 60000
  };

  if (
    entry.count >= 5 ||
    (!attempts.has(ip) && attempts.size >= 10000)
  ) {
    return false;
  }

  entry.count++;
  attempts.set(ip, entry);

  return true;
}

function validOrigin(req) {
  const origin = req.headers.get('origin');

  if (!origin) return false;

  try {
    const parsed = new URL(origin);

    if (parsed.origin !== origin) return false;

    if (process.env.NODE_ENV === 'development') {
      const host = req.headers.get('host');

      return (
        (parsed.protocol === 'http:' &&
          parsed.host === host) ||
        origin === new URL(req.url).origin
      );
    }

    const configured = (
      process.env.DEEPGRAM_ALLOWED_ORIGINS || ''
    )
      .split(',')
      .map(v => v.trim())
      .filter(Boolean);

    return configured.length
      ? configured.includes(origin)
      : origin === new URL(req.url).origin;

  } catch {
    return false;
  }
}

*/

// =====================================================
// DEEPGRAM TEMPORARY TOKEN API
// =====================================================

export async function POST(req) {
  const blocked = await guard(req, 'caption');
  if (blocked) return blocked;
  const headers = {
    'Cache-Control': 'no-store'
  };

  // TODO: Enable before final production launch.
  // Set ENABLE_DIRECT_DEEPGRAM=true in Vercel.

  /*
  if (process.env.ENABLE_DIRECT_DEEPGRAM !== 'true') {
    return Response.json(
      {
        error: 'Direct transcription is disabled.'
      },
      { status: 503, headers }
    );
  }
  */

  // TODO: Enable origin validation in production.
  // Configure DEEPGRAM_ALLOWED_ORIGINS with final domains.

  /*
  if (!validOrigin(req)) {
    return Response.json(
      { error: 'Invalid origin.' },
      { status: 403, headers }
    );
  }
  */

  // TODO: Enable rate limiting before public launch.
  // Replace in-memory limiting with distributed rate limiting.
  // Add usage monitoring and API credit protection.

  /*
  if (!allowed(req)) {
    return Response.json(
      {
        error: 'Too many token requests. Try again later.'
      },
      { status: 429, headers }
    );
  }
  */

  const key = process.env.DEEPGRAM_API_KEY?.trim();

  if (!key) {
    return Response.json(
      { error: 'Transcription is not configured.' },
      { status: 503, headers }
    );
  }

  try {
    const r = await fetch(
      'https://api.deepgram.com/v1/auth/grant',
      {
        method: 'POST',
        headers: {
          Authorization: 'Token ' + key,
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({
          ttl_seconds: 30
        }),
        cache: 'no-store'
      }
    );

    const j = await r.json();

    if (!r.ok || !j.access_token) {
      return Response.json(
        {
          error: 'Could not obtain transcription token.'
        },
        { status: 502, headers }
      );
    }

    return Response.json(
      { access_token: j.access_token },
      { headers }
    );

  } catch {
    return Response.json(
      { error: 'Token service unavailable.' },
      { status: 502, headers }
    );
  }
}
