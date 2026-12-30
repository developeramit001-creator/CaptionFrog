const CONVERT = 'gemini-3.5-flash-lite';
function fail(message, status = 502) { throw Object.assign(new Error(message), { status, safe: true }); }
// Convert caption language without changing timing
export async function convert(ai, words, mode) {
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

