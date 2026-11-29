import { GoogleGenAI } from '@google/genai';

export const runtime = 'nodejs';
export const maxDuration = 300;
const DEBUG = process.env.NODE_ENV !== 'production';
const TRANSCRIBE = 'gemini-3.5-transcribe';
const CONVERT = 'gemini-3.5-flash-lite';

function fail(message, status = 502) {
  throw Object.assign(new Error(message), { status, safe: true });
}

// Align the complete transcript against the actual audio, not equal time slots.
// These are model-estimated timings, not native ASR word annotations.
async function align(ai, wav, tokens, duration) {
  const response = await ai.models.generateContent({
    model: process.env.GEMINI_ALIGNMENT_MODEL?.trim() || CONVERT,
    contents: [{
      role: 'user', parts: [
        { inlineData: { mimeType: 'audio/wav', data: wav.toString('base64') } },
        { text: `Listen to the entire audio (${duration.toFixed(3)} seconds). Align each indexed transcript word with its actual audible start and end in seconds from the beginning of the audio. Account for pauses and variable speaking speed. Do not translate, rewrite, omit or add words. Return one entry per index, in order, with start and end. Do not distribute words evenly. If a word cannot be located reliably, set uncertain to true. Transcript: ${JSON.stringify(tokens.map((text, i) => ({ i, text })))}` },
      ]
    }],
    config: {
      responseMimeType: 'application/json',
      responseSchema: {
        type: 'OBJECT', properties: {
          timings: {
            type: 'ARRAY', items: {
              type: 'OBJECT', properties: { i: { type: 'INTEGER' }, start: { type: 'NUMBER' }, end: { type: 'NUMBER' }, uncertain: { type: 'BOOLEAN' } }, required: ['i', 'start', 'end', 'uncertain'],
            }
          }
        }, required: ['timings']
      },
    },
  });
  let timings;
  try { timings = JSON.parse(response.text).timings; } catch { fail('Gemini returned invalid alignment data. Please try again.', 422); }
  if (DEBUG) console.log('[Gemini alignment]', timings);
  if (!Array.isArray(timings) || timings.length !== tokens.length) fail('Gemini did not align every transcript word. Please try again.', 422);
  let previousEnd = 0;
  return timings.map((t, i) => {
    if (t.i !== i || !Number.isFinite(t.start) || !Number.isFinite(t.end) || t.start < 0 || t.end <= t.start || t.end > duration + 0.25 || t.start < previousEnd - 0.25) fail(`Gemini returned invalid timing for word ${i + 1}. Please try again.`, 422);
    const start = Math.max(previousEnd, t.start);
    const end = Math.min(duration, t.end);
    if (end <= start) fail(`Gemini returned overlapping timing for word ${i + 1}. Please try again.`, 422);
    previousEnd = end;
    return { text: tokens[i], timestamp: [start, end], uncertain: Boolean(t.uncertain) };
  });
}

async function convert(ai, words, mode) {
  if (mode === 'en') return words;
  const out = [];
  for (let i = 0; i < words.length; i += 150) {
    const batch = words.slice(i, i + 150);
    const response = await ai.models.generateContent({
      model: CONVERT,
      contents: JSON.stringify({
        context: words.slice(Math.max(0, i - 20), i).map(w => w.text),
        words: batch.map(w => w.text),
      }),
      config: {
        systemInstruction: mode === 'hi' ? 'Render each Hindi word in Devanagari; preserve English words in normal English spelling. Do not translate, merge, split, add or remove words. Return JSON object with words array in exactly the same order and length.' : 'Convert each input word into natural Roman Hinglish. Use normal English spelling for English words and common Roman Hindi for Hindi words. Never translate, rephrase, add, omit, merge or split words. Context is only for disambiguation. Preserve punctuation. Return JSON object with words array in exactly the same order and length.',
        responseMimeType: 'application/json',
        responseSchema: { type: 'OBJECT', properties: { words: { type: 'ARRAY', items: { type: 'STRING' } } }, required: ['words'] },
      },
    });
    let converted;
    try { converted = JSON.parse(response.text).words; } catch {
      fail('Gemini returned invalid Hinglish text. Please try again.');
    }
    if (!Array.isArray(converted) || converted.length !== batch.length ||
      converted.some(x => typeof x !== 'string' || !x.trim() || /\s/.test(x.trim()) || (mode === 'hinglish' && /[\u0900-\u097f]/.test(x)))) {
      fail('Gemini could not preserve the word alignment. Please try again.');
    }
    out.push(...batch.map((w, k) => ({ ...w, text: converted[k].trim() })));
  }
  return out;
}

export async function POST(req) {
  let uploaded, ai;
  let stage = 'transcription';
  try {
    const key = process.env.GEMINI_API_KEY?.trim();
    if (!key) fail('Gemini API key is missing. Add GEMINI_API_KEY to .env.local.', 500);
    const form = await req.formData();
    const file = form.get('file');
    const mode = form.get('mode') || 'hinglish';
    if (!['hi', 'en', 'hinglish'].includes(mode)) fail('Invalid caption language.', 400);
    if (!file || typeof file === 'string' || file.size <= 44) fail('Audio file is required.', 400);
    ai = new GoogleGenAI({ apiKey: key });
    const wav = Buffer.from(await file.arrayBuffer());
    if (wav.length <= 44 || wav.toString('ascii', 0, 4) !== 'RIFF' || wav.toString('ascii', 8, 12) !== 'WAVE' || wav.toString('ascii', 36, 40) !== 'data' || wav.readUInt16LE(20) !== 1 || wav.readUInt16LE(22) !== 1 || wav.readUInt32LE(24) !== 16000 || wav.readUInt16LE(34) !== 16 || wav.readUInt32LE(40) !== wav.length - 44 || (wav.length - 44) % 2) fail('Expected 16 kHz mono PCM WAV audio.', 400);
    const duration = (wav.length - 44) / 32000;
    if (duration > 120) fail('Please upload a clip of 120 seconds or less for this alignment version.', 400);
    uploaded = await ai.files.upload({ file, config: { mimeType: 'audio/wav' } });
    for (let i = 0; uploaded.state === 'PROCESSING' && i < 20; i++) {
      await new Promise(resolve => setTimeout(resolve, 1000));
      uploaded = await ai.files.get({ name: uploaded.name });
    }
    if (!uploaded.uri || (uploaded.state && uploaded.state !== 'ACTIVE'))
      fail('Audio processing did not complete. Please try again.');
    const result = await ai.interactions.create({
      model: TRANSCRIBE,
      store: false,
      stream: false,
      input: [{ type: 'audio', uri: uploaded.uri, mime_type: 'audio/wav' }],
      generation_config: {
        transcription_config: {
          language_codes: mode === 'en' ? ['en-US'] : ['hi-IN', 'en-IN'],
          mode: { type: 'verbatim' },
        },
      },
    });
    if (result.status && result.status !== 'completed')
      fail('Gemini transcription did not complete. Please try again.');
    const items = (result.steps || []).filter(s => s.type === 'model_output').flatMap(s => s.content || []);
    const originalText = (result.output_text || items.map(c => c.text || '').join(' ')).trim();
    if (!originalText) fail('No speech was returned by Gemini.', 422);
    const tokens = originalText.split(/\s+/);
    if (DEBUG) console.log('[Gemini transcript]', { duration, originalText, wordCount: tokens.length });
    stage = 'audio timestamp alignment';
    const rawWords = await align(ai, wav, tokens, duration);
    stage = 'caption language conversion';
    const words = mode === 'en' || (mode === 'hinglish' && !/[\u0900-\u097f]/.test(originalText)) ? rawWords : await convert(ai, rawWords, mode);
    const debug = { originalText, rawWords, convertedText: words.map(w => w.text).join(' '), convertedWords: words };
    if (DEBUG) console.log('[CaptionForge Gemini]', debug);
    return Response.json({ words, text: originalText, timing: 'estimated', warn: 'Word timings are estimated by Gemini from the audio. Review synchronization before exporting.', ...(DEBUG ? { debug } : {}) });
  } catch (error) {
    const status = Number(error.status || error.code);
    const detail = String(error.message || '');
    if (status === 429 || /RESOURCE_EXHAUSTED/i.test(detail))
      return Response.json({ error: `Gemini API limit exceeded during ${stage}. Please wait and retry, or try after the daily quota resets.` }, { status: 429 });
    if (status === 401 || status === 403 || /API_KEY_INVALID/i.test(detail))
      return Response.json({ error: 'Gemini API key is invalid or access is denied. Check your API key and project.' }, { status: 403 });
    if (error.safe) return Response.json({ error: error.message }, { status: error.status });
    console.error('[Gemini API]', stage, status || 'unknown');
    return Response.json({ error: `Gemini ${stage} failed. Check your connection and model access, then try again.` }, { status: 502 });
  } finally {
    if (uploaded?.name && ai) {
      try { await ai.files.delete({ name: uploaded.name }); }
      catch { console.warn('[Gemini] Uploaded audio cleanup failed.'); }
    }
  }
}
