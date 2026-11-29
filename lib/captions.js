import { toHinglishFull as toHinglish } from './translit';

export async function decodeAudio(file) {
  const ac = new AudioContext({ sampleRate: 16000 });
  const buf = await ac.decodeAudioData(await file.arrayBuffer());
  return buf.getChannelData(0);
}

// Whisper word chunks -> caption groups of up to 3 words
export function buildCaptions(words, lang) {
  const ws = words.map((w) => {
    const s = w.timestamp[0] ?? 0;
    const e = w.timestamp[1] ?? s + 0.4;
    let t = w.text.trim();
    if (lang === 'hinglish') t = toHinglish(t);
    return { t, s, e: Math.max(e, s + 0.1) };
  }).filter((w) => w.t);
  const caps = [];
  let cur = [];
  const flush = () => { if (cur.length) { caps.push({ words: cur, start: cur[0].s, end: cur[cur.length - 1].e }); cur = []; } };
  ws.forEach((w) => {
    const prev = cur[cur.length - 1];
    if (prev && (w.s - prev.e > 0.6 || cur.length >= 3)) flush();
    cur.push(w);
    if (/[.?!।]$/.test(w.t)) flush();
  });
  flush();
  return caps;
}

export const capText = (c) => c.words.map((w) => w.t).join(' ');

export function retext(cap, text) {
  const parts = text.split(/\s+/).filter(Boolean);
  if (!parts.length) return cap;
  if (parts.length === cap.words.length) return { ...cap, words: cap.words.map((w, i) => ({ ...w, t: parts[i] })) };
  const d = (cap.end - cap.start) / parts.length;
  return { ...cap, words: parts.map((t, i) => ({ t, s: cap.start + i * d, e: cap.start + (i + 1) * d })) };
}

const p2 = (n, l = 2) => String(Math.floor(n)).padStart(l, '0');
export function toSRT(caps) {
  const f = (t) => `${p2(t / 3600)}:${p2((t % 3600) / 60)}:${p2(t % 60)},${p2((t % 1) * 1000, 3)}`;
  return caps.map((c, i) => `${i + 1}\n${f(c.start)} --> ${f(c.end)}\n${capText(c)}\n`).join('\n');
}

// 16 kHz mono Float32 -> WAV blob (for the cloud transcription route)
export function encodeWav(f32, rate = 16000) {
  const b = new ArrayBuffer(44 + f32.length * 2), d = new DataView(b);
  const w = (o, s) => [...s].forEach((c, i) => d.setUint8(o + i, c.charCodeAt(0)));
  w(0, 'RIFF'); d.setUint32(4, 36 + f32.length * 2, true); w(8, 'WAVEfmt '); d.setUint32(16, 16, true); d.setUint16(20, 1, true); d.setUint16(22, 1, true);
  d.setUint32(24, rate, true); d.setUint32(28, rate * 2, true); d.setUint16(32, 2, true); d.setUint16(34, 16, true); w(36, 'data'); d.setUint32(40, f32.length * 2, true);
  for (let i = 0; i < f32.length; i++) { const x = Math.max(-1, Math.min(1, f32[i])); d.setInt16(44 + i * 2, x < 0 ? x * 0x8000 : x * 0x7fff, true); }
  return new Blob([b], { type: 'audio/wav' });
}
