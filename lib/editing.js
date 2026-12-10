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
    if (parts.length === cap.words.length) return { ...cap, locked: true, words: cap.words.map((w, i) => ({ ...w, t: parts[i] })) };
    return { ...cap, locked: true, uncertain: true, words: distribute(text, cap.start, cap.end).map(w => ({ ...w, uncertain: true })) };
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
    return caps.map((x, j) => (j === i ? { ...c, locked: true, start: s, end: e, words } : x));
}

// Move a whole caption, keeping its length
export function moveCap(caps, i, start, duration = Infinity) {
    const c = caps[i], len = c.end - c.start;
    const lo = i > 0 ? caps[i - 1].end : 0;
    const hi = i < caps.length - 1 ? caps[i + 1].start : duration;
    const s = clamp(start, lo, Math.max(lo, hi - len));
    const d = s - c.start;
    return caps.map((x, j) => (j === i ? { ...c, locked: true, start: s, end: c.end + d, words: c.words.map((w) => ({ ...w, s: w.s + d, e: w.e + d })) } : x));
}

export function splitCap(caps, i) {
    const c = caps[i], n = c.words.length;
    if (n < 2) return caps;
    const k = Math.ceil(n / 2);
    const a = { locked: true, words: c.words.slice(0, k), start: c.start, end: c.words[k - 1].e };
    const b = { locked: true, words: c.words.slice(k), start: c.words[k].s, end: c.end };
    return [...caps.slice(0, i), a, b, ...caps.slice(i + 1)];
}

export function mergeNext(caps, i) {
    if (i >= caps.length - 1) return caps;
    const a = caps[i], b = caps[i + 1];
    return [...caps.slice(0, i), { locked: true, words: [...a.words, ...b.words], start: a.start, end: b.end }, ...caps.slice(i + 2)];
}

export const removeCap = (caps, i) => caps.filter((_, j) => j !== i);

// Insert a caption in the gap after caption i (unchanged array when there is no room)
export function addAfter(caps, i, duration = Infinity) {
    const start = i >= 0 ? caps[i].end : 0;
    const next = caps[i + 1] ? caps[i + 1].start : duration;
    const end = Math.min(start + 1.5, next);
    if (end - start < MIN) return caps;
    return [...caps.slice(0, i + 1), { start, end, locked: true, words: distribute('New text', start, end) }, ...caps.slice(i + 1)];
}

export const fmt = (t) => `${Math.floor(t / 60)}:${(t % 60).toFixed(2).padStart(5, '0')}`;

// Word edits retain sentence grouping and use the same caption history.
export function editWord(caps, i, j, text, start, end) {
    const c = caps[i], w = c?.words[j];
    if (!w || !text.trim() || /\s/.test(text.trim()) || !Number.isFinite(start) || !Number.isFinite(end)) return caps;
    const lo = c.words[j-1]?.e ?? c.start, hi = c.words[j+1]?.s ?? c.end;
    if (start < lo || end > hi || end <= start) return caps;
    return caps.map((x,k)=> k===i ? {...c, locked:true, words:c.words.map((v,n)=>n===j?{...v,t:text.trim(),s:start,e:end}:v)}:x);
}
export function insertWord(caps, i, j, text, duration) {
    const c = caps[i], w = c?.words[j];
    if (!w || !text.trim() || /\s/.test(text.trim())) return caps;
    const hi = c.words[j+1]?.s ?? caps[i+1]?.start ?? duration;
    const end = Math.min(hi, w.e + .5);
    if (end-w.e < .05) return caps;
    const words = [...c.words.slice(0,j+1),{t:text.trim(),s:w.e,e:end},...c.words.slice(j+1)];
    return caps.map((x,k)=>k===i?{...c,locked:true,end:Math.max(c.end,end),words}:x);
}

// Preserve protected intervals and split translated captions around them.
export function preserveLocked(current, generated) {
 const locked=current.filter(c=>c.locked);
 if(!locked.length)return generated;
 const result=[...locked];
 for(const c of generated){let group=[];const flush=()=>{if(group.length){result.push({...c,start:group[0].s,end:group.at(-1).e,words:group});group=[];}};for(const w of c.words){if(locked.some(l=>w.s<l.end&&w.e>l.start)){flush();}else group.push(w);}flush();}
 return result.sort((a,b)=>a.start-b.start);
}
export function addAt(caps,time,duration){if(!Number.isFinite(time)||!Number.isFinite(duration)||time<0||time>=duration||caps.some(c=>time>=c.start&&time<c.end))return caps;const i=caps.findIndex(c=>c.start>time);const end=Math.min(time+1.5,i<0?duration:caps[i].start);if(end-time<.2)return caps;const at=i<0?caps.length:i;return [...caps.slice(0,at),{start:time,end,locked:true,words:distribute('New text',time,end)},...caps.slice(at)];}

// Preserve every existing timing slot, including manually moved words.
export function replaceTimedText(cap, text) {
 const parts = text.trim().split(/\s+/);
 const n = cap.words.length;
 if (!n) return cap;
 return {...cap, words: cap.words.map((w,i) => {
   const a = Math.floor(i * parts.length / n), b = Math.floor((i+1)*parts.length/n);
   return {...w, t: parts.slice(a,b).join(' ')};
 })};
}
