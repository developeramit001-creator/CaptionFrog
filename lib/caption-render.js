import { isPremium, premiumWord, premiumForWord } from './premium-motion';
import { FONTS } from './styles';
export const wordText = (word, st) => { const mode = word.style?.textCase || st.textCase || (st.upper ? 'upper' : 'original'); return mode === 'upper' ? word.t.toUpperCase() : mode === 'lower' ? word.t.toLowerCase() : word.t; };
export const wordFont = (word, fallback) => { const f = word.style?.font; return FONTS[f] && (!/[\u0900-\u097f]/.test(word.t) || FONTS[f].dev) ? f : fallback; };
export const wordFx = (w, st) => ({ italic: !!(w.style?.italic ?? st?.italic), underline: !!(w.style?.underline ?? st?.underline), strike: !!(w.style?.strike ?? st?.strike), spacing: Number(w.style?.spacing ?? st?.spacing ?? 0) || 0 });
export const wordFxCss = (fx, px) => ({ fontStyle: fx.italic ? 'italic' : undefined, textDecoration: [fx.underline && 'underline', fx.strike && 'line-through'].filter(Boolean).join(' ') || undefined, letterSpacing: fx.spacing ? `${px * fx.spacing / 100}px` : undefined });
export const wordFonts = (caps, fallback) => [...new Set([fallback, ...caps.flatMap(c => c.words.map(w => wordFont(w, fallback)))])];
// Shared layout and media-clock animation. Never modifies speech timestamps.
export const clamp01 = n => Math.max(0, Math.min(1, n));
export const WORD_MOTIONS = ['pop', 'reveal', 'bounce', 'slam', 'pulse', 'spring', 'swell', 'kick', 'softsnap', 'punch', 'rubber', 'echo', 'jelly', 'ping', 'tada', 'hop'];
export const lineMotionDuration = a => ({ shake: .30, fade: .18, slide: .16, zoom: .16, drift: .32, rise: .28, settle: .35, focus: .28, glide: .32, floatzoom: .30, breathe: .55, dropin: .32, cinelift: .45, slideleft: .28, slideright: .28, zoomout: .30, flicker: .38, wobble: .45, rollin: .32, stomp: .22 }[a] || 0);
export const wordMotionDuration = a => ({ bounce: .32, slam: .24, pulse: .32, spring: .4, swell: .4, kick: .36, softsnap: .28, punch: .24, rubber: .42, echo: .42, jelly: .5, ping: .3, tada: .55, hop: .42 }[a] || .22);
export function captionMotion(anim, elapsed) {
  const p = clamp01(elapsed / (lineMotionDuration(anim) || .16));
  const ease = 1 - (1 - p) ** 3;
  if (anim === 'shake') return { opacity: 1, dy: 0, scale: 1, dx: Math.sin(p * 6 * Math.PI) * (1 - p) * .015 };
  if (anim === 'slideleft') return { opacity: ease, dx: -.08 * (1 - ease), dy: 0, scale: 1 };
  if (anim === 'slideright') return { opacity: ease, dx: .08 * (1 - ease), dy: 0, scale: 1 };
  if (anim === 'zoomout') return { opacity: ease, dy: 0, scale: 1.45 - .45 * ease };
  if (anim === 'flicker') return { opacity: p >= 1 ? 1 : (Math.sin(p * 38) > -.25 ? 1 : .2) * (.45 + .55 * p), dy: 0, scale: 1 };
  if (anim === 'wobble') return { opacity: ease, dx: Math.sin(p * 5 * Math.PI) * (1 - p) * .018, dy: 0, scale: .96 + .04 * ease };
  if (anim === 'rollin') return { opacity: ease, dx: -.05 * (1 - ease), dy: .03 * (1 - ease), scale: .9 + .1 * ease };
  if (anim === 'stomp') return { opacity: Math.min(1, p * 4), dy: 0, scale: 1 + .6 * (1 - p) ** 2 };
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
  if (anim === 'jelly') return 1 + .30 * Math.sin(4 * Math.PI * p) * (1 - p);
  if (anim === 'ping') return 1 + .5 * Math.sin(Math.PI * p) ** 3;
  if (anim === 'tada') return 1 + .22 * Math.abs(Math.sin(3 * Math.PI * p)) * (1 - p);
  if (anim === 'hop') return 1 + .32 * Math.abs(Math.sin(2 * Math.PI * p)) * (1 - p);
  if (anim === 'pulse') return 1 + .22 * Math.sin(Math.PI * p) ** 2;
  return p < .5 ? .65 + 1.06 * p : 1.18 - .36 * (p - .5);
}
export function captionLayout(words, st, name, weight, W, H, scale, measure) {
  const px = H * .06 * scale / 100, lineH = px * 1.15 * Math.max(1, ...words.map(w => Math.max(.5, Math.min(2, Number(w.style?.size || 100) / 100))));
  const padX = st.box ? px * .3 : 0, padY = st.box ? px * .12 : 0;
  const maxW = W * (words.find(v => Number.isFinite(v.style?.boxW))?.style.boxW ?? st.boxW ?? 75) / 100 - 2 * padX, space = measure(' ', name, weight, px);
  const lines = []; let line = { words: [], width: 0 };
  const gapOf = w => space * Number(w.style?.gap ?? st.wordGap ?? 100) / 100;
  words.forEach((word, index) => {
    const text = wordText(word, st);
    const font = wordFont(word, name), wordWeight = FONTS[font]?.w || weight, wordPx = px * Math.max(.5, Math.min(2, Number(word.style?.size || 100) / 100));
    const d = wordDecoration(word, wordPx); let width = measure(text, font, wordWeight, wordPx) + 2 * (d.padding + d.border) + [...text].length * wordPx * wordFx(word, st).spacing / 100; width = Math.max(0, width) * Math.max(0, Math.min(100, word.style?.wordWidth ?? 100)) / 100;
    if (line.words.length && line.width + gapOf(word) + width > maxW) { lines.push(line); line = { words: [], width: 0 }; }
    const left = line.width + (line.words.length ? gapOf(word) : 0);
    line.words.push({ word, index, text, width, left, font, weight: wordWeight, px: wordPx }); line.width = left + width;
  });
  if (line.words.length) lines.push(line);
  const width = Math.max(0, ...lines.map(l => l.width)) + 2 * padX, step = l => lineH * Number(l.words.find(w => w.word.style?.lineGap != null)?.word.style.lineGap ?? st.lineGap ?? 100) / 100;
  const ys = []; lines.forEach((l, i) => ys.push(i ? ys[i - 1] + step(l) : 0));
  const span = ys[ys.length - 1] || 0, height = (lines.length ? span + lineH : 0) + 2 * padY;
  return { px, lineH, width, height, lines: lines.map((l, i) => ({ ...l, y: ys[i] - span / 2, words: l.words.map(w => ({ ...w, x: w.left + w.width / 2 - l.width / 2 })) })) };
}

export const styleAt = (st, pos, t) => { const r = (pos.ranges || []).find(r => t >= r.start && t < r.end); return r?.style ? { ...st, ...Object.fromEntries(Object.entries(r.style).filter(([, v]) => v !== undefined)) } : st; };
export const rangeFonts = (pos) => (pos.ranges || []).map(r => r.style?.font).filter(f => FONTS[f]);
export function individualMotion(w, st, t) { const active = t >= w.s && t < w.e; const premium = premiumForWord(w, st); if (isPremium(premium)) return premiumWord(premium, t - w.s, active); const a = w.style?.animation; const elapsed = t - w.s; if (!a) return { scale: wordScale(st.anim, elapsed, active), opacity: 1, dx: 0 }; if (!active) return { scale: 1, opacity: 1, dx: 0 }; const p = clamp01(elapsed / .3); const m = captionMotion(a, elapsed); return { scale: a === 'zoom' ? .65 + .35 * p : WORD_MOTIONS.includes(a) ? wordScale(a, elapsed, true) : m.scale, opacity: a === 'fade' ? p : a === 'reveal' ? 1 : m.opacity, dx: a === 'shake' ? Math.sin(p * 6 * Math.PI) * (1 - p) * .15 : ['slideleft', 'slideright', 'wobble', 'rollin'].includes(a) ? (m.dx || 0) * 8 : 0, dy: m.dy || 0 }; }
export function wordDecoration(w, px, st, active) { const hi = active && st?.hbox && !w.style?.background; const s = hi ? { background: st.hbox, padding: 8, radius: 20, ...w.style } : (w.style || {}); return { extra: hi && !w.style?.padding ? s.padding * px / 100 : 0, background: s.background || 'transparent', padding: (s.padding || 0) * px / 100, border: (s.borderWidth || 0) * px / 100, borderColor: s.borderColor || '#ffffff', radius: (s.radius || 0) * px / 100 }; }