export const maxDuration = 60;
const GROQ = 'https://api.groq.com/openai/v1';

const SYS = `You convert a Hindi speech transcript, given as an array of words, into natural Roman-script Hinglish, the way Indians type on WhatsApp and Instagram.
Return JSON: {"words": [...]} with EXACTLY the same number of items as the input. Item i must be the conversion of input item i. Never merge, split, drop or add items. No empty strings.
Rules:
- English words spoken inside Hindi sentences use normal English spelling (स्टार्टअप -> startup, वीडियो -> video, सबटाइटल -> subtitle).
- Hindi words use common Hinglish spelling (है -> hai, नहीं -> nahi, मैं -> main, क्या -> kya, बहुत -> bahut, मेरे -> mere, तुम -> tum, कर -> kar).
- Keep attached punctuation. If an item is already in Roman letters, keep it unchanged.
- Do not translate and do not rephrase.`;

async function toHinglish(words, key) {
  const out = [];
  for (let i = 0; i < words.length; i += 80) {
    const part = words.slice(i, i + 80).map((w) => w.text.trim());
    const ctx = words.slice(Math.max(0, i - 15), i).map((w) => w.text.trim()).join(' ');
    let res = null;
    try {
      const r = await fetch(`${GROQ}/chat/completions`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${key}`, 'Content-Type': 'application/json' },
        body: JSON.stringify({
          model: 'llama-3.3-70b-versatile',
          temperature: 0,
          response_format: { type: 'json_object' },
          messages: [
            { role: 'system', content: SYS },
            { role: 'user', content: JSON.stringify({ previous_context: ctx, words: part }) },
          ],
        }),
      });
      const j = await r.json();
      const arr = JSON.parse(j.choices[0].message.content).words;
      if (Array.isArray(arr) && arr.length === part.length && arr.every((x) => String(x).trim())) res = arr.map(String);
    } catch { }
    out.push(...(res || part)); // fallback: keep Devanagari, the client-side transliteration handles it
  }
  return out;
}

export async function POST(req) {
  const key = process.env.GROQ_API_KEY?.trim().replace(/^["']|["']$/g, '');
  if (!key) return Response.json({ error: 'GROQ_API_KEY is not set' }, { status: 500 });

  const inc = await req.formData();
  const mode = inc.get('mode') || 'hinglish'; // 'hinglish' | 'hi' | 'en'
  const lang = mode === 'en' ? 'en' : 'hi';

  const fd = new FormData();
  fd.append('file', inc.get('file'), 'audio.wav');
  fd.append('model', 'whisper-large-v3');
  fd.append('response_format', 'verbose_json');
  fd.append('timestamp_granularities[]', 'word');
  fd.append('temperature', '0');
  fd.append('language', lang);
  // Mixed-script hint: keeps English words in Latin letters
  if (lang === 'hi') fd.append('prompt', 'यह Hindi और English mixed बातचीत है: video, subtitle, startup, project, website, content.');

  const r = await fetch(`${GROQ}/audio/transcriptions`, { method: 'POST', headers: { Authorization: `Bearer ${key}` }, body: fd });
  const j = await r.json();
  if (!r.ok) return Response.json({ error: j?.error?.message || 'Groq error' }, { status: r.status });

  let words = (j.words || []).map((w) => ({ text: w.word, timestamp: [w.start, w.end] }));
  if (mode === 'hinglish' && words.length) {
    const roman = await toHinglish(words, key);
    words = words.map((w, i) => ({ ...w, text: roman[i] }));
  }
  return Response.json({ words });
}
