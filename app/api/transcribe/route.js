import { GoogleGenAI } from '@google/genai';

export const runtime = 'nodejs';
export const maxDuration = 300;

const DEBUG = process.env.NODE_ENV !== 'production';

const TRANSCRIBE = 'gemini-3.5-transcribe';
const CONVERT = 'gemini-3.5-flash-lite';

const MAX_ALIGNMENT_ATTEMPTS = 3;

function fail(message, status = 502) {
  throw Object.assign(new Error(message), {
    status,
    safe: true,
  });
}

// Validate Gemini timings without changing them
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
        geminiIndex: t.i,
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

// Generate original Gemini timestamps
// Automatically retry invalid alignment
async function align(ai, wav, tokens, duration) {
  const model =
    process.env.GEMINI_ALIGNMENT_MODEL?.trim() ||
    CONVERT;

  const audioBase64 = wav.toString('base64');

  const indexedTranscript = tokens.map((text, i) => ({
    i,
    text,
  }));

  let previousIssues = [];
  let previousTimings = null;

  for (
    let attempt = 1;
    attempt <= MAX_ALIGNMENT_ATTEMPTS;
    attempt++
  ) {
    if (DEBUG) {
      console.log('[Gemini Alignment Request]', {
        model,
        attempt,
        maxAttempts: MAX_ALIGNMENT_ATTEMPTS,
        duration,
        totalWords: tokens.length,
      });
    }

    const prompt = `
You are a professional audio subtitle alignment system.

Listen carefully to the entire original audio.

Exact audio duration: ${duration} seconds.
Total transcript words: ${tokens.length}.

Identify the actual audible start and end time
of every indexed transcript word.

STRICT RULES:

1. Listen to the entire audio.
2. Preserve every transcript word and its index.
3. Return exactly ${tokens.length} timing entries.
4. Return timestamps in seconds.
5. Start time must be greater than or equal to zero.
6. End time must be greater than start time.
7. End time must not exceed ${duration}.
8. Preserve chronological word order.
9. Do not overlap consecutive words.
10. Account for natural pauses.
11. Account for variable speaking speed.
12. Never distribute words into equal time slots.
13. Never extend timestamps beyond the audio duration.
14. Never translate, rewrite, add or remove words.
15. Set uncertain=true when alignment is unreliable.
16. Review the complete alignment before returning.
17. Return valid JSON only.

${previousIssues.length
        ? `
This is alignment correction attempt ${attempt}.

Your previous alignment contained these errors:

${JSON.stringify(previousIssues)}

Previous alignment:

${JSON.stringify(previousTimings)}

Listen to the original audio again.

Correct the invalid timestamps.
Preserve correctly aligned words wherever possible.
Return the complete corrected alignment.
`
        : ''
      }

Indexed transcript:

${JSON.stringify(indexedTranscript)}
`;

    const response = await ai.models.generateContent({
      model,

      contents: [
        {
          role: 'user',

          parts: [
            {
              inlineData: {
                mimeType: 'audio/wav',
                data: audioBase64,
              },
            },
            {
              text: prompt,
            },
          ],
        },
      ],

      config: {
        responseMimeType: 'application/json',

        responseSchema: {
          type: 'OBJECT',

          properties: {
            timings: {
              type: 'ARRAY',

              items: {
                type: 'OBJECT',

                properties: {
                  i: {
                    type: 'INTEGER',
                  },

                  start: {
                    type: 'NUMBER',
                  },

                  end: {
                    type: 'NUMBER',
                  },

                  uncertain: {
                    type: 'BOOLEAN',
                  },
                },

                required: [
                  'i',
                  'start',
                  'end',
                  'uncertain',
                ],
              },
            },
          },

          required: ['timings'],
        },
      },
    });

    let timings;

    try {
      timings = JSON.parse(response.text).timings;
    } catch {
      previousIssues = [
        {
          reason: 'Invalid JSON response',
        },
      ];

      previousTimings = null;

      if (DEBUG) {
        console.warn(
          '[Gemini Invalid JSON]',
          { attempt }
        );
      }

      continue;
    }

    const issues = validateTimings(
      timings,
      tokens,
      duration
    );

    if (issues.length === 0) {
      const words = timings.map((t, i) => ({
        text: tokens[i],

        // Never modify Gemini timestamps
        timestamp: [
          t.start,
          t.end,
        ],

        uncertain: Boolean(t.uncertain),
      }));

      if (DEBUG) {
        console.log('[Gemini Alignment Success]', {
          attempt,
          duration,
          totalWords: words.length,
          uncertainWords: words.filter(
            w => w.uncertain
          ).length,
        });

        console.log(
          '[Gemini Original Timings]',
          words
        );
      }

      return words;
    }

    previousIssues = issues;
    previousTimings = timings ?? null;

    if (DEBUG) {
      console.warn('[Gemini Alignment Retry]', {
        attempt,
        maxAttempts: MAX_ALIGNMENT_ATTEMPTS,
        totalIssues: issues.length,
        issues,
      });
    }
  }

  fail(
    'Gemini could not synchronize the captions with your video after 3 attempts. Please try generating captions again.',
    422
  );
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
  let uploaded;
  let ai;

  let stage = 'transcription';

  try {
    // API key configuration

    const key = (
      req.headers.get('x-gemini-key') ||
      process.env.GEMINI_API_KEY ||
      ''
    ).trim();

    if (!key) {
      fail(
        'Gemini API key is missing. Add GEMINI_API_KEY to .env.local.',
        500
      );
    }

    // Read uploaded audio

    const form = await req.formData();

    const file = form.get('file');

    const mode = form.get('mode') || 'hinglish';

    if (!['hi', 'en', 'hinglish'].includes(mode)) {
      fail('Invalid caption language.', 400);
    }

    if (
      !file ||
      typeof file === 'string' ||
      file.size <= 44
    ) {
      fail('Audio file is required.', 400);
    }

    ai = new GoogleGenAI({
      apiKey: key,
    });

    const wav = Buffer.from(
      await file.arrayBuffer()
    );

    // Validate audio format only
    // No custom video duration restriction

    if (
      wav.length <= 44 ||
      wav.toString('ascii', 0, 4) !== 'RIFF' ||
      wav.toString('ascii', 8, 12) !== 'WAVE' ||
      wav.toString('ascii', 36, 40) !== 'data' ||
      wav.readUInt16LE(20) !== 1 ||
      wav.readUInt16LE(22) !== 1 ||
      wav.readUInt32LE(24) !== 16000 ||
      wav.readUInt16LE(34) !== 16 ||
      wav.readUInt32LE(40) !== wav.length - 44 ||
      (wav.length - 44) % 2 !== 0
    ) {
      fail(
        'Expected 16 kHz mono PCM WAV audio.',
        400
      );
    }

    const duration =
      (wav.length - 44) / 32000;

    if (DEBUG) {
      console.log('[Gemini Audio Input]', {
        duration,
        bytes: wav.length,
        mode,
      });
    }

    // Upload complete audio

    uploaded = await ai.files.upload({
      file,

      config: {
        mimeType: 'audio/wav',
      },
    });

    // Wait for Gemini audio processing

    for (
      let i = 0;
      uploaded.state === 'PROCESSING' && i < 20;
      i++
    ) {
      await new Promise(resolve =>
        setTimeout(resolve, 1000)
      );

      uploaded = await ai.files.get({
        name: uploaded.name,
      });
    }

    if (
      !uploaded.uri ||
      (
        uploaded.state &&
        uploaded.state !== 'ACTIVE'
      )
    ) {
      fail(
        'Audio processing did not complete. Please try again.'
      );
    }

    // Complete transcription
    // Keep the previously successful transcription mode

    const result = await ai.interactions.create({
      model: TRANSCRIBE,

      store: false,

      stream: false,

      input: [
        {
          type: 'audio',
          uri: uploaded.uri,
          mime_type: 'audio/wav',
        },
      ],

      generation_config: {
        transcription_config: {
          language_codes:
            mode === 'en'
              ? ['en-US']
              : ['hi-IN', 'en-IN'],

          mode: {
            type: 'verbatim',
          },
        },
      },
    });

    if (
      result.status &&
      result.status !== 'completed'
    ) {
      fail(
        'Gemini transcription did not complete. Please try again.'
      );
    }

    const items = (result.steps || [])
      .filter(s => s.type === 'model_output')
      .flatMap(s => s.content || []);

    const originalText = (
      result.output_text ||
      items.map(c => c.text || '').join(' ')
    ).trim();

    if (!originalText) {
      fail(
        'No speech was detected in your video.',
        422
      );
    }

    const tokens = originalText.split(/\s+/);

    if (DEBUG) {
      console.log('[Gemini Transcript]', {
        duration,
        originalText,
        wordCount: tokens.length,
      });
    }

    // Generate Gemini timestamps
    // Retry alignment only, not transcription

    stage = 'audio timestamp alignment';

    const rawWords = await align(
      ai,
      wav,
      tokens,
      duration
    );

    // Caption language conversion

    stage = 'caption language conversion';

    const words =
      mode === 'en' ||
        (
          mode === 'hinglish' &&
          !/[\u0900-\u097f]/.test(originalText)
        )
        ? rawWords
        : await convert(ai, rawWords, mode);

    const uncertainWords = words.filter(
      w => w.uncertain
    ).length;

    const debug = {
      duration,
      originalText,
      rawWords,

      convertedText: words
        .map(w => w.text)
        .join(' '),

      convertedWords: words,
      uncertainWords,
    };

    if (DEBUG) {
      console.log(
        '[CaptionForge Gemini]',
        debug
      );
    }

    // Successful response

    return Response.json({
      success: true,

      message: 'Captions generated successfully.',

      words,

      text: originalText,

      duration,

      timing: 'estimated',

      uncertainWords,

      warn: uncertainWords
        ? `Gemini marked ${uncertainWords} word timings as uncertain. Review synchronization before exporting.`
        : 'Word timings are estimated by Gemini from the audio. Review synchronization before exporting.',

      ...(DEBUG ? { debug } : {}),
    });

  } catch (error) {
    const status = Number(
      error.status || error.code
    );

    const detail = String(
      error.message || ''
    );

    // API quota exceeded

    if (
      status === 429 ||
      /RESOURCE_EXHAUSTED/i.test(detail)
    ) {
      return Response.json(
        {
          error:
            `Gemini API limit exceeded during ${stage}. Please wait and retry, or try after the daily quota resets.`,
        },
        { status: 429 }
      );
    }

    // Invalid API key

    if (
      status === 401 ||
      status === 403 ||
      /API_KEY_INVALID/i.test(detail)
    ) {
      return Response.json(
        {
          error:
            'Gemini API key is invalid or access is denied. Check your API key and project.',
        },
        { status: 403 }
      );
    }

    // API upload size limit

    if (
      status === 413 ||
      /PAYLOAD_TOO_LARGE|REQUEST_TOO_LARGE/i.test(
        detail
      )
    ) {
      return Response.json(
        {
          error:
            'The audio exceeds the Gemini API upload size limit. Try a smaller video.',
        },
        { status: 413 }
      );
    }

    // Request timeout

    if (
      [408, 504].includes(status) ||
      /DEADLINE_EXCEEDED|timed?\s*out|timeout/i.test(
        detail
      )
    ) {
      return Response.json(
        {
          error:
            'Caption generation timed out. Longer videos may need more processing time. Please retry.',
        },
        { status: 504 }
      );
    }

    // Custom readable errors

    if (error.safe) {
      return Response.json(
        {
          error: error.message,
        },
        {
          status: error.status,
        }
      );
    }

    console.error('[Gemini API]', {
      stage,
      status: status || 'unknown',
    });

    return Response.json(
      {
        error:
          `Gemini ${stage} failed. Check your connection and model access, then try again.`,
      },
      { status: 502 }
    );

  } finally {
    // Delete uploaded Gemini audio

    if (uploaded?.name && ai) {
      try {
        await ai.files.delete({
          name: uploaded.name,
        });

        if (DEBUG) {
          console.log(
            '[Gemini] Uploaded audio deleted.'
          );
        }
      } catch {
        console.warn(
          '[Gemini] Uploaded audio cleanup failed.'
        );
      }
    }
  }
}
