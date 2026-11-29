// Devanagari -> Roman (Indian "Hinglish" style, with schwa deletion). Output stays editable in the UI.
const V = { 'अ': 'a', 'आ': 'aa', 'इ': 'i', 'ई': 'ee', 'उ': 'u', 'ऊ': 'oo', 'ऋ': 'ri', 'ए': 'e', 'ऐ': 'ai', 'ओ': 'o', 'औ': 'au', 'ऑ': 'o' };
const M = { 'ा': 'a', 'ि': 'i', 'ी': 'i', 'ु': 'u', 'ू': 'u', 'ृ': 'ri', 'े': 'e', 'ै': 'ai', 'ो': 'o', 'ौ': 'au', 'ॉ': 'o' };
const C = { 'क': 'k', 'ख': 'kh', 'ग': 'g', 'घ': 'gh', 'ङ': 'n', 'च': 'ch', 'छ': 'chh', 'ज': 'j', 'झ': 'jh', 'ञ': 'n', 'ट': 't', 'ठ': 'th', 'ड': 'd', 'ढ': 'dh', 'ण': 'n', 'त': 't', 'थ': 'th', 'द': 'd', 'ध': 'dh', 'न': 'n', 'प': 'p', 'फ': 'f', 'ब': 'b', 'भ': 'bh', 'म': 'm', 'य': 'y', 'र': 'r', 'ल': 'l', 'व': 'v', 'श': 'sh', 'ष': 'sh', 'स': 's', 'ह': 'h' };
const NUK = { 'क': 'q', 'ख': 'kh', 'ग': 'g', 'ज': 'z', 'ड': 'r', 'ढ': 'rh', 'फ': 'f' };

function word(w) {
  const s = [...w.normalize('NFD')];
  const out = [];
  for (let i = 0; i < s.length; i++) {
    const x = s[i], l = out[out.length - 1];
    if (C[x]) {
      let c = C[x];
      if (s[i + 1] === '़') { c = NUK[x] || c; i++; }
      out.push({ c, v: 'a', inh: true });
    } else if (M[x]) { if (l) { l.v = M[x]; l.inh = false; } else out.push({ c: '', v: M[x] }); }
    else if (x === '्') { if (l) { l.v = ''; l.inh = false; } }
    else if (V[x]) out.push({ c: '', v: V[x] });
    else if (x === 'ं' || x === 'ँ') out.push({ c: 'n', v: '' });
    else if (x === 'ः') out.push({ c: 'h', v: '' });
    else if (x === '़') continue;
    else out.push({ c: x === '।' ? '.' : x, v: '', raw: true });
  }
  const n = out.length;
  for (let i = n - 1; i > 0; i--) {
    const u = out[i];
    if (!u.inh) continue;
    const next = out[i + 1];
    if (i === n - 1 || (next && !next.del && !next.raw && !out[i - 1].raw)) { u.v = ''; u.del = true; }
  }
  return out.map((u) => u.c + u.v).join('');
}
export const toHinglish = (text) => text.replace(/[\u0900-\u097F]+/g, word);

// Common English words that Whisper writes in Devanagari -> proper English spelling
const EN = { 'वीडियो': 'video', 'वीडियोस': 'videos', 'सबटाइटल': 'subtitle', 'सबटाइटल्स': 'subtitles', 'स्टार्टअप': 'startup', 'प्रोजेक्ट': 'project', 'वेबसाइट': 'website', 'टूल': 'tool', 'कंटेंट': 'content', 'एडिट': 'edit', 'फ्री': 'free', 'फ्रंट': 'front', 'बैकएंड': 'backend', 'सॉफ्टवेयर': 'software', 'डेवलपर': 'developer', 'एप': 'app', 'ऐप': 'app', 'एआई': 'AI', 'एड्स': 'ads', 'प्रीमियम': 'premium', 'फॉन्ट': 'font', 'स्टाइल': 'style', 'कैप्शन': 'caption', 'ऑटो': 'auto', 'ओके': 'okay', 'सो': 'so', 'बट': 'but', 'लाइक': 'like', 'चैट': 'chat', 'कोड': 'code', 'प्रॉम्प्ट': 'prompt', 'फोन': 'phone', 'मोबाइल': 'mobile', 'लैपटॉप': 'laptop', 'कंप्यूटर': 'computer', 'इंटरनेट': 'internet', 'यूट्यूब': 'YouTube', 'इंस्टाग्राम': 'Instagram', 'रील': 'reel', 'रील्स': 'reels', 'शॉर्ट्स': 'shorts', 'लोगो': 'logo', 'प्लान': 'plan', 'टाइम': 'time', 'प्रॉब्लम': 'problem', 'इशू': 'issue', 'यूज': 'use', 'फीचर': 'feature', 'सर्वर': 'server', 'डेटाबेस': 'database', 'बिल्ड': 'build', 'डिजाइन': 'design', 'डिज़ाइन': 'design', 'क्वालिटी': 'quality', 'सब्सक्राइब': 'subscribe', 'चैनल': 'channel', 'आईडिया': 'idea', 'बिजनेस': 'business', 'मार्केटिंग': 'marketing', 'प्रोडक्ट': 'product', 'फ्रंटएंड': 'frontend', 'रिएक्ट': 'React', 'नेक्स्ट': 'Next', 'गिटहब': 'GitHub', 'गूगल': 'Google' };
const base = toHinglish;
export const toHinglishFull = (text) => text.replace(/[\u0900-\u097F]+/g, (w) => EN[w] ?? base(w));
