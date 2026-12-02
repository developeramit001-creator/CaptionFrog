// Pure helpers for editing captions. Caption = { start, end, words: [{ t, s, e }] }
const MIN = 0.2;
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));

// Spread words over [start, end] in proportion to their length
export function distribute(text, start, end) {
    const parts = text.split(/\s+/).filter(Boolean);
    const tot = parts.reduce((a, p) => a + p.length + 1, 0) || 1;
    let t = start;
    return parts.map((p) => { const d = ((end - start) * (p.length + 1)) / tot; const w = { t: p, s: t, e: t + d }; t += d; return w; });
}

export function setText(cap, text) {
    const parts = text.split(/\s+/).filter(Boolean);
    if (!parts.length) return cap;
    if (parts.length === cap.words.length) return { ...cap, words: cap.words.map((w, i) => ({ ...w, t: parts[i] })) };
    return { ...cap, uncertain: true, words: [{ t: parts.join(' '), s: cap.start, e: cap.end, uncertain: true }] };
}

// Change a caption's start/end (kept between its neighbours); word timings are rescaled with it
export function setTimes(caps, i, start, end, duration = Infinity) {
    const lo = i > 0 ? caps[i - 1].end : 0;
    const hi = i < caps.length - 1 ? caps[i + 1].start : duration;
    const min = Math.min(MIN, caps[i].end - caps[i].start);
    if (hi - lo < min) return caps;
    const s = clamp(start, lo, Math.max(lo, hi - min));
    const e = clamp(end, s + min, hi);
    const c = caps[i], k = (e - s) / (c.end - c.start || 1);
    const words = c.words.map((w) => ({ ...w, s: s + (w.s - c.start) * k, e: s + (w.e - c.start) * k }));
    return caps.map((x, j) => (j === i ? { ...c, start: s, end: e, words } : x));
}

// Move a whole caption, keeping its length
export function moveCap(caps, i, start, duration = Infinity) {
    const c = caps[i], len = c.end - c.start;
    const lo = i > 0 ? caps[i - 1].end : 0;
    const hi = i < caps.length - 1 ? caps[i + 1].start : duration;
    const s = clamp(start, lo, Math.max(lo, hi - len));
    const d = s - c.start;
    return caps.map((x, j) => (j === i ? { ...c, start: s, end: c.end + d, words: c.words.map((w) => ({ ...w, s: w.s + d, e: w.e + d })) } : x));
}

export function splitCap(caps, i) {
    const c = caps[i], n = c.words.length;
    if (n < 2) return caps;
    const k = Math.ceil(n / 2);
    const a = { words: c.words.slice(0, k), start: c.start, end: c.words[k - 1].e };
    const b = { words: c.words.slice(k), start: c.words[k].s, end: c.end };
    return [...caps.slice(0, i), a, b, ...caps.slice(i + 1)];
}

export function mergeNext(caps, i) {
    if (i >= caps.length - 1) return caps;
    const a = caps[i], b = caps[i + 1];
    return [...caps.slice(0, i), { words: [...a.words, ...b.words], start: a.start, end: b.end }, ...caps.slice(i + 2)];
}

export const removeCap = (caps, i) => caps.filter((_, j) => j !== i);

// Insert a caption in the gap after caption i (unchanged array when there is no room)
export function addAfter(caps, i, duration = Infinity) {
    const start = i >= 0 ? caps[i].end : 0;
    const next = caps[i + 1] ? caps[i + 1].start : duration;
    const end = Math.min(start + 1.5, next);
    if (end - start < MIN) return caps;
    return [...caps.slice(0, i + 1), { start, end, words: [{ t: 'New text', s: start, e: end }] }, ...caps.slice(i + 1)];
}

export const fmt = (t) => `${Math.floor(t / 60)}:${(t % 60).toFixed(2).padStart(5, '0')}`;
