import { GoogleGenAI } from '@google/genai';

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
      body: wav, signal: AbortSignal.timeout(60000),
    });
    if (response.ok) { result = await response.json(); break; }
    if ([500, 502, 503, 504].includes(response.status) && attempt < 2) {
      await new Promise(r => setTimeout(r, 1000 * (attempt + 1))); continue;
    }
    console.error('[DEEPGRAM ERROR]', response.status, (await response.text()).slice(0, 500));
    fail(`Deepgram request failed (${response.status}). Check API key, credits or service availability.`, response.status);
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
  if (issues.length || tokens.some(t => !t || /\s/.test(t))) {
    console.warn('[DEEPGRAM INVALID WORDS]', issues);
    fail('Deepgram returned invalid word timings or tokens. See terminal logs.', 422);
  }
  return { model, originalText: alt.transcript || tokens.join(' '), words: tokens.map((text, i) => ({ text, timestamp: [timings[i].start, timings[i].end], uncertain: corrected.has(i) || (typeof source[i].confidence === 'number' && source[i].confidence < 0.6), timingCorrected: corrected.has(i) })) };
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

export async function POST(req) {
  let provider = 'Deepgram';
  console.log('[CAPTIONFORGE DEEPGRAM FINAL]');
  try {
    const form = await req.formData();
    const file = form.get('file');
    const mode = form.get('mode') || 'hinglish';
    if (!['hi', 'en', 'hinglish'].includes(mode)) fail('Invalid caption language.', 400);
    if (!file || typeof file === 'string' || file.size <= 44) fail('Audio file is required.', 400);
    const wav = Buffer.from(await file.arrayBuffer());
    if (wav.toString('ascii', 0, 4) !== 'RIFF' || wav.toString('ascii', 8, 12) !== 'WAVE' || wav.toString('ascii', 36, 40) !== 'data' || wav.readUInt16LE(20) !== 1 || wav.readUInt16LE(22) !== 1 || wav.readUInt32LE(24) !== 16000 || wav.readUInt16LE(34) !== 16 || wav.readUInt32LE(40) !== wav.length - 44 || (wav.length - 44) % 2 !== 0) fail('Expected 16 kHz mono PCM WAV audio.', 400);
    const duration = (wav.length - 44) / 32000;
    const { model, originalText, words: rawWords } = await transcribe(wav, duration, mode);
    let words = rawWords;
    if (mode === 'hinglish' && rawWords.some(w => /[\u0900-\u097f]/.test(w.text))) {
      provider = 'Gemini';
      const key = (req.headers.get('x-gemini-key') || process.env.GEMINI_API_KEY || '').trim();
      if (!key) fail('Add GEMINI_API_KEY to .env.local for language conversion.', 500);
      words = await convert(new GoogleGenAI({ apiKey: key }), rawWords, mode);
    }
    if (DEBUG) console.table(words.map((w, i) => ({ index: i, original: rawWords[i].text, final: w.text, start: w.timestamp[0], end: w.timestamp[1] })));
    return Response.json({ success: true, message: 'Captions generated successfully.', words, text: words.map(w => w.text).join(' '), duration, model, timing: words.some(w => w.timingCorrected) ? 'deepgram-boundary-corrected' : 'deepgram-word-timestamps', uncertainWords: words.filter(w => w.uncertain).length, warn: 'Review transcription and synchronization before exporting.', ...(DEBUG ? { debug: { duration, originalText, rawWords, convertedWords: words, convertedText: words.map(w => w.text).join(' ') } } : {}) });
  } catch (error) {
    if (error.safe) return Response.json({ error: error.message }, { status: error.status });
    const status = Number(error.status || error.code);
    console.error('[CAPTION ERROR]', { provider, status, name: error.name });
    const code = status === 429 ? 429 : [401, 403].includes(status) ? 403 : status === 413 ? 413 : [408, 504].includes(status) || /timeout|abort/i.test(error.name || '') ? 504 : 502;
    const message = { 429: 'API quota exceeded. Please wait and retry.', 403: 'API key invalid or access denied.', 413: 'Audio exceeds API upload limit.', 504: 'Request timed out. Please retry.', 502: 'Request failed. Check model access and connection.' }[code];
    return Response.json({ error: `${provider}: ${message}` }, { status: code });
  }
}
