// Devanagari -> Roman (Indian "Hinglish" style, with schwa deletion). Output stays editable in the UI.
const V = { 'अ': 'a', 'आ': 'aa', 'इ': 'i', 'ई': 'ee', 'उ': 'u', 'ऊ': 'oo', 'ऋ': 'ri', 'ए': 'e', 'ऐ': 'ai', 'ओ': 'o', 'औ': 'au', 'ऑ': 'o' };
const M = { 'ा': 'a', 'ि': 'i', 'ी': 'i', 'ु': 'u', 'ू': 'u', 'ृ': 'ri', 'े': 'e', 'ै': 'ai', 'ो': 'o', 'ौ': 'au', 'ॉ': 'o' };
const C = { 'क': 'k', 'ख': 'kh', 'ग': 'g', 'घ': 'gh', 'ङ': 'n', 'च': 'ch', 'छ': 'chh', 'ज': 'j', 'झ': 'jh', 'ञ': 'n', 'ट': 't', 'ठ': 'th', 'ड': 'd', 'ढ': 'dh', 'ण': 'n', 'त': 't', 'थ': 'th', 'द': 'd', 'ध': 'dh', 'न': 'n', 'प': 'p', 'फ': 'f', 'ब': 'b', 'भ': 'bh', 'म': 'm', 'य': 'y', 'र': 'r', 'ल': 'l', 'व': 'v', 'श': 'sh', 'ष': 'sh', 'स': 's', 'ह': 'h' };
const NUK = { 'क': 'q', 'ख': 'kh', 'ग': 'g', 'ज': 'z', 'ड': 'r', 'ढ': 'rh', 'फ': 'f' };

function word(w) {
  const s = [...w.normalize('NFC').normalize('NFD')];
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
    if ((i === n - 1 && out[i - 1].v && !(i > 1 && out[i - 1].v === '')) || (next && next.v && !next.del && !next.raw && out[i - 1].v && !out[i - 1].raw)) { u.v = ''; u.del = true; }
  }
  return out.map((u) => u.c + u.v).join('');
}
export const toHinglish = (text) => text.replace(/[\u0900-\u097F]+/g, word);

// Common English words that Whisper writes in Devanagari -> proper English spelling
const EN = { 'वीडियो': 'video', 'वीडियोस': 'videos', 'सबटाइटल': 'subtitle', 'सबटाइटल्स': 'subtitles', 'स्टार्टअप': 'startup', 'प्रोजेक्ट': 'project', 'वेबसाइट': 'website', 'टूल': 'tool', 'कंटेंट': 'content', 'एडिट': 'edit', 'फ्री': 'free', 'फ्रंट': 'front', 'बैकएंड': 'backend', 'सॉफ्टवेयर': 'software', 'डेवलपर': 'developer', 'एप': 'app', 'ऐप': 'app', 'एआई': 'AI', 'एड्स': 'ads', 'प्रीमियम': 'premium', 'फॉन्ट': 'font', 'स्टाइल': 'style', 'कैप्शन': 'caption', 'ऑटो': 'auto', 'ओके': 'okay', 'सो': 'so', 'बट': 'but', 'लाइक': 'like', 'चैट': 'chat', 'कोड': 'code', 'प्रॉम्प्ट': 'prompt', 'फोन': 'phone', 'मोबाइल': 'mobile', 'लैपटॉप': 'laptop', 'कंप्यूटर': 'computer', 'इंटरनेट': 'internet', 'यूट्यूब': 'YouTube', 'इंस्टाग्राम': 'Instagram', 'रील': 'reel', 'रील्स': 'reels', 'शॉर्ट्स': 'shorts', 'लोगो': 'logo', 'प्लान': 'plan', 'टाइम': 'time', 'प्रॉब्लम': 'problem', 'इशू': 'issue', 'यूज': 'use', 'फीचर': 'feature', 'सर्वर': 'server', 'डेटाबेस': 'database', 'बिल्ड': 'build', 'डिजाइन': 'design', 'डिज़ाइन': 'design', 'क्वालिटी': 'quality', 'सब्सक्राइब': 'subscribe', 'चैनल': 'channel', 'आईडिया': 'idea', 'बिजनेस': 'business', 'मार्केटिंग': 'marketing', 'प्रोडक्ट': 'product', 'फ्रंटएंड': 'frontend', 'रिएक्ट': 'React', 'नेक्स्ट': 'Next', 'गिटहब': 'GitHub', 'गूगल': 'Google' };
const base = toHinglish;
const HI = { 'मैं': 'main', 'में': 'mein', 'हैं': 'hain', 'है': 'hai', 'हूँ': 'hoon', 'हूं': 'hoon', 'नहीं': 'nahi', 'यह': 'yeh', 'ये': 'ye', 'वह': 'woh', 'वो': 'wo', 'क्या': 'kya', 'क्यों': 'kyun', 'कैसे': 'kaise', 'कहाँ': 'kahan', 'कहां': 'kahan', 'बहुत': 'bahut', 'अच्छा': 'achha', 'अच्छी': 'achhi', 'चाहिए': 'chahiye', 'करना': 'karna', 'करेंगे': 'karenge', 'करता': 'karta', 'करती': 'karti', 'रहा': 'raha', 'रही': 'rahi', 'रहे': 'rahe', 'आप': 'aap', 'आज': 'aaj', 'कल': 'kal', 'हम': 'hum', 'तुम': 'tum', 'मुझे': 'mujhe', 'मेरे': 'mere', 'मेरा': 'mera', 'अपने': 'apne', 'अपना': 'apna', 'लिए': 'liye', 'लिये': 'liye', 'किया': 'kiya', 'गया': 'gaya', 'गई': 'gayi', 'हुआ': 'hua', 'हुई': 'hui', 'और': 'aur', 'एक': 'ek', 'इसलिए': 'isliye', 'लेकिन': 'lekin', 'दोस्त': 'dost', 'भाई': 'bhai', 'साथ': 'saath', 'बात': 'baat', 'काम': 'kaam', 'नाम': 'naam', 'सही': 'sahi', 'गलत': 'galat', 'समझ': 'samajh', 'समय': 'samay', 'दुनिया': 'duniya', 'ज़िंदगी': 'zindagi', 'जिंदगी': 'zindagi', 'पढ़ना': 'padhna', 'बढ़िया': 'badhiya', 'कृपया': 'kripya', 'धन्यवाद': 'dhanyavaad', 'नमस्ते': 'namaste', 'भारत': 'Bharat', 'सकता': 'sakta', 'सकते': 'sakte', 'सकती': 'sakti', 'वाला': 'wala', 'वाली': 'wali', 'वाले': 'wale', 'वगैरह': 'wagairah', 'अभी': 'abhi', 'फिर': 'phir', 'पहले': 'pehle', 'बाद': 'baad', 'ऊपर': 'upar', 'नीचे': 'neeche', 'अंदर': 'andar', 'बाहर': 'bahar' };
Object.assign(EN, { 'फाइल': 'file', 'फ़ाइल': 'file', 'फाइल्स': 'files', 'टेस्ट': 'test', 'फाइनल': 'final', 'जनरेट': 'generate', 'जेनरेट': 'generate', 'डाउनलोड': 'download', 'अपलोड': 'upload', 'मॉडल': 'model', 'ब्राउज़र': 'browser', 'ब्राउजर': 'browser', 'लोकल': 'local', 'एक्सपोर्ट': 'export', 'इंग्लिश': 'English', 'हिंग्लिश': 'Hinglish', 'हिंदी': 'Hindi', 'हिन्दी': 'Hindi', 'कैप्शंस': 'captions', 'कैप्शन्स': 'captions', 'ट्रांसक्रिप्शन': 'transcription', 'व्हिस्पर': 'Whisper', 'नेक्स्ट': 'Next', 'जावास्क्रिप्ट': 'JavaScript', 'पैकेज': 'package', 'एपीआई': 'API', 'क्लाउड': 'cloud', 'फिक्स': 'fix', 'रिप्लेस': 'replace', 'फोल्डर': 'folder', 'ज़िप': 'zip', 'जिप': 'zip', 'रन': 'run', 'सेटिंग': 'setting', 'ऑप्शन': 'option', 'रिक्वायरमेंट': 'requirement', 'एक्सटर्नल': 'external', 'शेयर': 'share' });
const dictionary = new Map(Object.entries({ ...HI, ...EN }).map(([k, v]) => [k.normalize('NFC'), v]));
export const toHinglishFull = (text) => String(text ?? '').normalize('NFC').replace(/[\u0900-\u0963\u0966-\u097F]+/g, w => dictionary.get(w) ?? base(w).replace(/[०-९]/g, d => String(d.charCodeAt(0) - 0x966))).replace(/।/g, '.').replace(/॥/g, '.');
