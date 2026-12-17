import { guard } from '../../../lib/api-guard';
import { GoogleGenAI } from '@google/genai';
import { isTarget } from '../../../lib/languages';
import { convert } from '../../../lib/convert-hinglish';

export const runtime = 'nodejs';
export const maxDuration = 300;
const error = (message, status = 400) => Response.json({ error: message }, { status });

export async function POST(req) {
  const blocked = await guard(req, 'translation');
  if (blocked) return blocked;
  try {
    const { target, words, segments } = await req.json();
    if (!isTarget(target) || target === 'original') return error('Invalid translation language.');
    if (target === 'hinglish') {
      if (!Array.isArray(words) || !words.length || words.some(w => typeof w?.text !== 'string' || !Array.isArray(w.timestamp))) return error('Valid timed words are required.');
      if (!words.some(w => /[\u0900-\u097f]/.test(w.text))) return Response.json({ words });
      const key = process.env.GEMINI_API_KEY?.trim();
      if (!key) return error('Gemini API key is missing.', 503);
      return Response.json({ words: await convert(new GoogleGenAI({ apiKey: key }), words, 'hinglish') });
    }
    if (!Array.isArray(segments) || !segments.length || segments.some(s => typeof s !== 'string' || !s.trim() || s.length > 50000)) return error('Valid caption segments are required.');
    const key = process.env.AZURE_TRANSLATOR_KEY?.trim();
    const region = process.env.AZURE_TRANSLATOR_REGION?.trim();
    if (!key || !region) return error('Azure Translator configuration is missing.', 503);
    const texts = [];
    for (let i = 0; i < segments.length;) {
      const batch = []; let count = 0;
      while (i < segments.length && batch.length < 100 && count + segments[i].length <= 50000) { count += segments[i].length; batch.push({ Text: segments[i++] }); }
      const url = new URL('https://api.cognitive.microsofttranslator.com/translate');
      url.searchParams.set('api-version', '3.0'); url.searchParams.set('to', target);
      const response = await fetch(url, { method: 'POST', headers: { 'Ocp-Apim-Subscription-Key': key, 'Ocp-Apim-Subscription-Region': region, 'Content-Type': 'application/json' }, body: JSON.stringify(batch), signal: AbortSignal.timeout(25000) });
      if (!response.ok) return error(response.status === 429 ? 'Azure translation quota or rate limit reached.' : 'Azure translation failed. Check service configuration or quota.', response.status === 429 ? 429 : 502);
      const result = await response.json();
      if (!Array.isArray(result) || result.length !== batch.length || result.some(r => typeof r?.translations?.[0]?.text !== 'string' || !r.translations[0].text.trim())) return error('Azure returned invalid translation data.', 502);
      texts.push(...result.map(r => r.translations[0].text));
    }
    return Response.json({ texts });
  } catch (e) {
    return error(e.safe ? e.message : 'Language conversion failed. Please retry.', 502);
  }
}
