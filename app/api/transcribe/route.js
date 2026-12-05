import { GoogleGenAI } from '@google/genai';
import { toHinglishFull } from '../../../lib/translit';

export const runtime = 'nodejs';
export const maxDuration = 300;

const DEBUG = process.env.NODE_ENV !== 'production';

const CONVERT = 'gemini-3.5-flash-lite';



function fail(message, status = 502) {
  throw Object.assign(new Error(message), {
    status,
    safe: true,
  });
}

function validateTimings(timings, tokens, duration) {
  const issues = [];

  if (!Array.isArray(timings)) {
    return [{ reason: 'Missing timings array' }];
  }

  if (timings.length !== tokens.length) {
    issues.push({
      reason: 'Incorrect word count',
      expected: tokens.length,
      received: timings.length,
    });
  }

  let previousEnd = 0;

  for (let i = 0; i < timings.length; i++) {
    const t = timings[i];

    if (!t || typeof t !== 'object') {
      issues.push({
        index: i,
        reason: 'Missing timing entry',
      });

      continue;
    }

    const reasons = [];

    if (t.i !== i) {
      reasons.push('Incorrect word index');
    }

    if (
      !Number.isFinite(t.start) ||
      !Number.isFinite(t.end)
    ) {
      reasons.push('Invalid timestamp value');
    }

    if (t.start < 0) {
      reasons.push('Negative start time');
    }

    if (t.end <= t.start) {
      reasons.push('End must be greater than start');
    }

    if (t.end > duration) {
      reasons.push('Timestamp exceeds audio duration');
    }

    if (t.start < previousEnd) {
      reasons.push('Timestamp overlaps previous word');
    }

    if (reasons.length) {
      issues.push({
        index: i,
        wordNumber: i + 1,
        word: tokens[i],
        wordIndex: t.i,
        start: t.start,
        end: t.end,
        previousEnd,
        audioDuration: duration,
        reasons,
      });
    }

    if (Number.isFinite(t.end)) {
      previousEnd = t.end;
    }
  }

  return issues;
}

async function transcribe(wav, duration, mode) {
  const key = process.env.DEEPGRAM_API_KEY?.trim();
  if (!key) fail('Add DEEPGRAM_API_KEY to .env.local.', 500);
  const model = 'nova-3';
  const params = new URLSearchParams({ model, language: mode === 'en' ? 'en' : 'multi', punctuate: 'true', smart_format: 'false' });
  let result;
  for (let attempt = 0; attempt < 3; attempt++) {
    const response = await fetch(`https://api.deepgram.com/v1/listen?${params}`, {
      method: 'POST', headers: { Authorization: `Token ${key}`, 'Content-Type': 'audio/wav' },
      body: wav, signal: AbortSignal.timeout(120000),
    });
    if (response.ok) { result = await response.json(); break; }
    if ([500, 502, 503, 504].includes(response.status) && attempt < 2) {
      await new Promise(r => setTimeout(r, 1000 * (attempt + 1))); continue;
    }
    console.error('[DEEPGRAM ERROR]', response.status, (await response.text()).slice(0, 500));
    fail(providerMessage('Deepgram', response.status), response.status);
  }
  const alt = result?.results?.channels?.[0]?.alternatives?.[0];
  const source = alt?.words;
  if (DEBUG) console.log('[DEEPGRAM RAW]', { duration, reportedDuration: result?.metadata?.duration, transcript: alt?.transcript, words: source ? JSON.stringify(source) : null });
  if (!Array.isArray(source) || !source.length) fail('Deepgram detected no speech.', 422);
  const tokens = source.map(w => String(w.punctuated_word || w.word || '').trim());
  const timings = source.map((w, i) => ({ i, start: w.start, end: w.end }));
  const corrected = new Set();
  for (let i = 0; i < timings.length; i++) {
    const t = timings[i];
    const next = timings[i + 1];
    if (!Number.isFinite(t.start) || !Number.isFinite(t.end) || t.start < 0 || t.end <= t.start) continue;
    const boundary = next && Number.isFinite(next.start) ? Math.min(duration, next.start) : duration;
    if (t.end > boundary && boundary > t.start && t.end - boundary <= 1) {
      console.warn('[DEEPGRAM TIMING CORRECTION]', { index: i, word: tokens[i], start: t.start, originalEnd: t.end, correctedEnd: boundary });
      t.end = boundary;
      corrected.add(i);
    }
  }
  const issues = validateTimings(timings, tokens, duration);
  const warnings = [];
  const words = [];
  for (let i = 0; i < tokens.length; i++) {
    const text = tokens[i], { start, end } = timings[i];
    const previous = words[words.length - 1];
    const invalid = !text || !Number.isFinite(start) || !Number.isFinite(end) || start < 0 || end <= start || end > duration || (previous && start < previous.timestamp[1]);
    const reasons = [];
    if (invalid) reasons.push(!text ? 'Empty text' : 'Unusable or overlapping timing');
    if (corrected.has(i)) reasons.push('End timing corrected');
    if (/\s/.test(text)) reasons.push('Multiple words share one timing');
    if (typeof source[i].confidence === 'number' && source[i].confidence < 0.6) reasons.push('Low transcription confidence');
    if (reasons.length) warnings.push({ index: i, text, originalTimestamp: [source[i].start, source[i].end], reasons, omitted: Boolean(invalid) });
    if (invalid) continue;
    words.push({ text, timestamp: [start, end], uncertain: reasons.length > 0, originalTimestamp: [source[i].start, source[i].end], timingCorrected: corrected.has(i) });
  }
  if (warnings.length) console.warn('[DEEPGRAM REVIEW]', { issues, warnings });
  if (!words.length) fail('No usable timed captions were returned. Please regenerate captions.', 422);
  return { model, originalText: alt.transcript || tokens.join(' '), words, warnings };
}

// Convert caption language without changing timing
async function convert(ai, words, mode) {
  if (mode === 'en') {
    return words;
  }

  const out = [];

  for (let i = 0; i < words.length; i += 150) {
    const batch = words.slice(i, i + 150);

    const response = await ai.models.generateContent({
      model: CONVERT,

      contents: JSON.stringify({
        context: words
          .slice(Math.max(0, i - 20), i)
          .map(w => w.text),

        words: batch.map(w => w.text),
      }),

      config: {
        systemInstruction:
          mode === 'hi'
            ? `
Render Hindi words in Devanagari.
Preserve English words in normal English spelling.
Do not translate, merge, split, add or remove words.
Return the same number of words in the same order.
`
            : `
Convert Hindi words into natural Roman Hinglish.
Preserve English words in normal English spelling.
Do not translate, rewrite, merge, split, add or remove words.
Preserve punctuation.
Return the same number of words in the same order.
`,

        httpOptions: { timeout: 25000 },
        responseMimeType: 'application/json',

        responseSchema: {
          type: 'OBJECT',

          properties: {
            words: {
              type: 'ARRAY',

              items: {
                type: 'STRING',
              },
            },
          },

          required: ['words'],
        },
      },
    });

    let converted;

    try {
      converted = JSON.parse(response.text).words;
    } catch {
      fail(
        'Gemini returned invalid caption language data. Please try again.'
      );
    }

    if (
      !Array.isArray(converted) ||
      converted.length !== batch.length ||
      converted.some(
        x =>
          typeof x !== 'string' ||
          !x.trim() ||
          /\s/.test(x.trim()) ||
          (
            mode === 'hinglish' &&
            /[\u0900-\u097f]/.test(x)
          )
      )
    ) {
      fail(
        'Gemini could not preserve the word alignment during language conversion. Please try again.'
      );
    }

    out.push(
      ...batch.map((w, k) => ({
        ...w,
        text: converted[k].trim(),
      }))
    );
  }

  return out;
}

function providerMessage(provider, status, name = '') {
  const hint = provider === 'Gemini' ? 'Open Google AI Studio, check the API key, project permissions and model access.' : 'Check the Deepgram project API key, permissions and billing in the Deepgram Console; contact the app administrator if needed.';
  if ([401, 403].includes(status)) return `${provider}: API access denied. ${hint}`;
  if (status === 402) return `${provider}: Credits or billing unavailable. ${hint}`;
  if (status === 429) return `${provider}: Quota or rate limit reached. Wait and retry, or check billing and quota.`;
  if (status === 413) return 'Audio exceeds the upload limit. Try a shorter video.';
  if ([408, 504].includes(status) || /timeout|abort/i.test(name)) return `${provider}: Request timed out. Try a shorter video or retry later.`;
  if (status === 404) return `${provider}: Model or endpoint unavailable. ${hint}`;
  return `${provider}: Service or network request failed. Check connectivity and retry.`;
}

async function run(req, progress) {
  let provider = 'Deepgram';
  console.log('[CAPTIONFORGE DEEPGRAM FINAL]');
  try {
    const form = await req.formData();
    const file = form.get('file');
    const mode = form.get('mode') || 'hinglish';
    if (!['original', 'hi', 'en', 'hinglish'].includes(mode)) fail('Invalid caption language.', 400);
    if (!file || typeof file === 'string' || file.size <= 44) fail('Audio file is required.', 400);
    const wav = Buffer.from(await file.arrayBuffer());
    if (wav.toString('ascii', 0, 4) !== 'RIFF' || wav.toString('ascii', 8, 12) !== 'WAVE' || wav.toString('ascii', 36, 40) !== 'data' || wav.readUInt16LE(20) !== 1 || wav.readUInt16LE(22) !== 1 || wav.readUInt32LE(24) !== 16000 || wav.readUInt16LE(34) !== 16 || wav.readUInt32LE(40) !== wav.length - 44 || (wav.length - 44) % 2 !== 0) fail('Expected 16 kHz mono PCM WAV audio.', 400);
    const duration = (wav.length - 44) / 32000;
    progress('Transcribing audio and extracting word timestamps with Deepgram…');
    const { model, originalText, words: rawWords, warnings } = await transcribe(wav, duration, mode);
    let words = rawWords;
    let fallback = null;
    let textProvider = 'Deepgram';
    if (mode === 'hinglish' && rawWords.some(w => /[\u0900-\u097f]/.test(w.text))) {
      provider = 'Gemini';
      progress('Deepgram timestamps ready. Converting text to Hinglish with Gemini…');
      try {
        const key = (req.headers.get('x-gemini-key') || process.env.GEMINI_API_KEY || '').trim();
        if (!key) fail('Gemini API key is missing. Add a key in API key settings or ask the administrator.', 401);
        words = await convert(new GoogleGenAI({ apiKey: key }), rawWords, mode);
        textProvider = 'Gemini';
      } catch (error) {
        const reason = error.safe ? error.message : providerMessage('Gemini', Number(error.status || error.code), error.name);
        progress('Gemini conversion failed. Using Deepgram transcript and local Hinglish conversion…');
        words = rawWords.map(w => {
          const text = toHinglishFull(w.text);
          return { ...w, text: text && !/\s/.test(text) ? text : w.text, uncertain: true };
        });
        textProvider = 'Deepgram + local transliteration';
        fallback = { provider: 'Gemini', reason, message: 'Gemini conversion failed. Captions recovered from Deepgram using local Hinglish conversion. Review spelling before export.' };
      }
    }
    if (DEBUG) console.table(words.map((w, i) => ({ index: i, original: rawWords[i].text, final: w.text, start: w.timestamp[0], end: w.timestamp[1] })));
    return Response.json({ success: true, warnings, fallback, textProvider, message: 'Captions generated successfully.', words, text: words.map(w => w.text).join(' '), duration, model, timing: words.some(w => w.timingCorrected) ? 'deepgram-boundary-corrected' : 'deepgram-word-timestamps', uncertainWords: words.filter(w => w.uncertain).length, warn: 'Review transcription and synchronization before exporting.', ...(DEBUG ? { debug: { duration, originalText, rawWords, convertedWords: words, convertedText: words.map(w => w.text).join(' ') } } : {}) });
  } catch (error) {
    if (error.safe) return Response.json({ error: error.message }, { status: error.status });
    const status = Number(error.status || error.code);
    console.error('[CAPTION ERROR]', { provider, status, name: error.name });
    const code = status === 429 ? 429 : [401, 403].includes(status) ? 403 : status === 413 ? 413 : [408, 504].includes(status) || /timeout|abort/i.test(error.name || '') ? 504 : 502;
    return Response.json({ error: providerMessage(provider, status, error.name) }, { status: code });
  }
}

// Keep the original JSON API for existing clients; opt-in NDJSON provides live stages.
export async function POST(req) {
  if (req.headers.get('x-caption-stream') !== '1') return run(req, () => {});
  const encoder = new TextEncoder();
  let cancelled = false;
  const stream = new ReadableStream({
    async start(controller) {
      const send = data => { if (!cancelled) controller.enqueue(encoder.encode(JSON.stringify(data) + '\n')); };
      try {
        const response = await run(req, message => send({ type: 'progress', message }));
        send({ type: 'result', status: response.status, data: await response.json() });
      } catch {
        send({ type: 'result', status: 502, data: { error: 'Caption processing failed. Please retry.' } });
      } finally { if (!cancelled) controller.close(); }
    },
    cancel() { cancelled = true; },
  });
  return new Response(stream, { headers: { 'Content-Type': 'application/x-ndjson; charset=utf-8', 'Cache-Control': 'no-cache, no-transform', 'X-Accel-Buffering': 'no' } });
}