export const runtime = 'nodejs';
export async function POST(req) {
  const headers = {'Cache-Control':'no-store'};
  if (process.env.ENABLE_DIRECT_DEEPGRAM !== 'true') return Response.json({error:'Direct transcription is disabled by the administrator.'},{status:503,headers});
  if (req.headers.get('origin') !== new URL(req.url).origin) return Response.json({error:'Invalid origin.'},{status:403,headers});
  const key = process.env.DEEPGRAM_API_KEY?.trim();
  if (!key) return Response.json({error:'Transcription is not configured.'},{status:503,headers});
  try {
    const r = await fetch('https://api.deepgram.com/v1/auth/grant',{method:'POST',headers:{Authorization:'Token '+key,'Content-Type':'application/json'},body:JSON.stringify({ttl_seconds:30}),cache:'no-store'});
    const j = await r.json();
    if (!r.ok || !j.access_token) return Response.json({error:'Could not obtain transcription token.'},{status:502,headers});
    return Response.json({access_token:j.access_token},{headers});
  } catch { return Response.json({error:'Token service unavailable.'},{status:502,headers}); }
}
