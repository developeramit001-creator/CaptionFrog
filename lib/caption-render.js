import { FONTS } from './styles';
export const wordText = (word, st) => { const mode = word.style?.textCase || st.textCase || (st.upper ? 'upper' : 'original'); return mode === 'upper' ? word.t.toUpperCase() : mode === 'lower' ? word.t.toLowerCase() : word.t; };
export const wordFont = (word, fallback) => { const f = word.style?.font; return FONTS[f] && (!/[\u0900-\u097f]/.test(word.t) || FONTS[f].dev) ? f : fallback; };
export const wordFonts = (caps, fallback) => [...new Set([fallback, ...caps.flatMap(c => c.words.map(w => wordFont(w, fallback)))])];
// Shared layout and media-clock animation. Never modifies speech timestamps.
export const clamp01 = n => Math.max(0, Math.min(1, n));
export const WORD_MOTIONS = ['pop', 'reveal', 'bounce', 'slam', 'pulse', 'spring', 'swell', 'kick', 'softsnap', 'punch', 'rubber', 'echo'];
export const lineMotionDuration = a => ({ shake: .30, fade: .18, slide: .16, zoom: .16, drift: .32, rise: .28, settle: .35, focus: .28, glide: .32, floatzoom: .30, breathe: .55, dropin: .32, cinelift: .45 }[a] || 0);
export const wordMotionDuration = a => ({ bounce: .32, slam: .24, pulse: .32, spring: .4, swell: .4, kick: .36, softsnap: .28, punch: .24, rubber: .42, echo: .42 }[a] || .22);
export function captionMotion(anim, elapsed) {
  const p = clamp01(elapsed / (lineMotionDuration(anim) || .16));
  const ease = 1 - (1 - p) ** 3;
  if (anim === 'shake') return { opacity: 1, dy: 0, scale: 1, dx: Math.sin(p * 6 * Math.PI) * (1 - p) * .015 };
  if (anim === 'breathe') return { opacity: ease, dy: 0, scale: .96 + .04 * ease };
  if (anim === 'dropin') return { opacity: ease, dy: -.045 * (1 - ease), scale: 1 };
  if (anim === 'cinelift') return { opacity: ease, dy: .018 * (1 - ease), scale: 1 };
  if (anim === 'floatzoom') return { opacity: ease, dy: .022 * (1 - ease), scale: .92 + .08 * ease };
  if (anim === 'focus') return { opacity: ease, dy: 0, scale: 1.22 - .22 * ease };
  if (anim === 'glide') return { opacity: ease, dy: .035 * (1 - ease), scale: .88 + .12 * ease };
  if (anim === 'settle') return { opacity: ease, dy: .015 * (1 - ease), scale: 1.12 - .12 * ease };
  if (anim === 'drift') return { opacity: ease, dy: -.025 * (1 - ease), scale: .96 + .04 * ease };
  if (anim === 'rise') return { opacity: ease, dy: .055 * (1 - ease), scale: 1 };
  return {
    opacity: ['slide', 'fade', 'zoom'].includes(anim) ? p : 1,
    dy: anim === 'slide' ? .04 * (1 - p) : 0,
    scale: anim === 'zoom' ? .8 + .2 * p : 1
  };
}
export function wordScale(anim, elapsed, active) {
  if (!active || !WORD_MOTIONS.includes(anim)) return 1;
  const p = clamp01(elapsed / wordMotionDuration(anim));
  if (anim === 'punch') return 1 + .48 * Math.sin(Math.PI * p) * (1 - p);
  if (anim === 'rubber') return 1 + .32 * Math.sin(3 * Math.PI * p) * (1 - p);
  if (anim === 'echo') return 1 + .18 * Math.sin(2 * Math.PI * p) ** 2;
  if (anim === 'softsnap') return 1 + .20 * Math.sin(Math.PI * p) ** 2;
  if (anim === 'kick') return 1 + .28 * Math.sin(2 * Math.PI * p) ** 2 * (1 - p);
  if (anim === 'spring') return 1 - .45 * Math.cos(p * Math.PI * 3) * (1 - p) ** 2;
  if (anim === 'swell') return 1 + .16 * Math.sin(Math.PI * p);
  if (anim === 'bounce') return 1 + .38 * Math.sin(p * Math.PI * 3) * (1 - p);
  if (anim === 'slam') return 1 + .65 * (1 - p) ** 3;
  if (anim === 'pulse') return 1 + .22 * Math.sin(Math.PI * p) ** 2;
  return p < .5 ? .65 + 1.06 * p : 1.18 - .36 * (p - .5);
}
export function captionLayout(words, st, name, weight, W, H, scale, measure) {
  const px = H * .06 * scale / 100, lineH = px * 1.15 * Math.max(1, ...words.map(w => Math.max(.5, Math.min(2, Number(w.style?.size || 100) / 100))));
  const padX = st.box ? px * .3 : 0, padY = st.box ? px * .12 : 0;
  const maxW = W * .88 - 2 * padX, space = measure(' ', name, weight, px);
  const lines = []; let line = { words: [], width: 0 };
  words.forEach((word, index) => {
    const text = wordText(word, st);
    const font = wordFont(word, name), wordWeight = FONTS[font]?.w || weight, wordPx = px * Math.max(.5, Math.min(2, Number(word.style?.size || 100) / 100));
    const d = wordDecoration(word, wordPx); const width = measure(text, font, wordWeight, wordPx) + 2 * (d.padding + d.border);
    if (line.words.length && line.width + space + width > maxW) { lines.push(line); line = { words: [], width: 0 }; }
    const left = line.width + (line.words.length ? space : 0);
    line.words.push({ word, index, text, width, left, font, weight: wordWeight, px: wordPx }); line.width = left + width;
  });
  if (line.words.length) lines.push(line);
  const width = Math.max(0, ...lines.map(l => l.width)) + 2 * padX, height = lines.length * lineH + 2 * padY;
  return { px, lineH, width, height, lines: lines.map((l, i) => ({ ...l, y: (i - (lines.length - 1) / 2) * lineH, words: l.words.map(w => ({ ...w, x: w.left + w.width / 2 - l.width / 2 })) })) };
}

export const styleAt = (st, pos, t) => { const r = (pos.ranges || []).find(r => t >= r.start && t < r.end); return r?.style ? { ...st, ...Object.fromEntries(Object.entries(r.style).filter(([, v]) => v !== undefined)) } : st; };
export const rangeFonts = (pos) => (pos.ranges || []).map(r => r.style?.font).filter(f => FONTS[f]);
export function individualMotion(w, st, t) { const active = t >= w.s && t < w.e; const a = w.style?.animation; const elapsed = t - w.s; if (!a) return { scale: wordScale(st.anim, elapsed, active), opacity: 1, dx: 0 }; if (!active) return { scale: 1, opacity: 1, dx: 0 }; const p = clamp01(elapsed / .3); const m = captionMotion(a, elapsed); return { scale: a === 'zoom' ? .65 + .35 * p : WORD_MOTIONS.includes(a) ? wordScale(a, elapsed, true) : m.scale, opacity: a === 'fade' ? p : a === 'reveal' ? 1 : m.opacity, dx: a === 'shake' ? Math.sin(p * 6 * Math.PI) * (1 - p) * .15 : 0, dy: m.dy || 0 }; }
export function wordDecoration(w, px, st, active) { const hi = active && st?.hbox && !w.style?.background; const s = hi ? { background: st.hbox, padding: 8, radius: 20, ...w.style } : (w.style || {}); return { extra: hi && !w.style?.padding ? s.padding * px / 100 : 0, background: s.background || 'transparent', padding: (s.padding || 0) * px / 100, border: (s.borderWidth || 0) * px / 100, borderColor: s.borderColor || '#ffffff', radius: (s.radius || 0) * px / 100 }; }