'use client';
import PublicNav from '../components/PublicNav';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { captionLayout, captionMotion, wordScale, wordFonts, styleAt, rangeFonts, individualMotion, wordDecoration, wordFx, wordFxCss } from '../lib/caption-render';
import { STYLES, FONTS, ANIMS, FRAMES, FITS, STYLE_GROUPS, matchesStyleGroup } from '../lib/styles';
import { buildCaptions, capText, decodeAudio, encodeWav, toSRT } from '../lib/captions';
import { buildASS, ensureFonts, exportVideo, makeMeasure, outSize } from '../lib/export';
import { addAfter, fmt, mergeNext, moveCap, removeCap, setText, setTimes, splitCap } from '../lib/editing';
import ThemeToggle from '../components/ThemeToggle';
import { positionAt, widthAt } from '../lib/position-timeline';
import useConfirm from '../components/useConfirm';
import PositionTimeline from '../components/PositionTimeline';
import { preserveLocked, addAt } from '../lib/editing';
import WordTimeline from '../components/WordTimeline';
import ColorField from '../components/ColorField';
import CaptionStylePreview from '../components/CaptionStylePreview';
import PremiumArtwork from '../components/PremiumArtwork';
import { isPremium } from '../lib/premium-motion';
import ToastHost from '../components/ToastHost';
import MotionLook from '../components/MotionLook';
import { toast } from '../lib/toast';
import useProgressive from '../components/useProgressive';
import BottomSheet from '../components/BottomSheet';
import { CaptionWidth } from '../components/WordStyle';
import UploadPrompt from '../components/UploadPrompt';
import StyleCategoryModal from '../components/StyleCategoryModal';
import Timeline from '../components/Timeline';
import { DonateCard, DonateModal } from '../components/Donate';

const DEBUG = process.env.NODE_ENV !== 'production';
const ACTIVE_KEY = 'captionfrog-active-project';
import { LANGS } from '../lib/languages';
import { directTranscribe } from '../lib/direct-transcribe';
import { fingerprint, getLocal, putLocal, listProjects, deleteProject, saveRecentMedia, pruneRecent } from '../lib/project-db';
import { toHinglishFull } from '../lib/translit';
import { alignTranslation, phraseGroups } from '../lib/translation';
import dynamic from 'next/dynamic';

// Category chips: two rows, scroll sideways. A slow drift shows that more categories exist; it pauses on hover, focus or touch.
// Loaded only inside the editor, so the home page bundle stays the same size.
const EditorTools = dynamic(() => import('../components/tools/EditorTools'), { ssr: false });

function CategoryRow({ rowRef, children, ...props }) {
  const local = useRef(null);
  useEffect(() => {
    const el = local.current;
    if (!el || !window.matchMedia('(min-width: 901px)').matches) return undefined;
    let raf = 0, pos = el.scrollLeft, dir = 1, hold = 90, paused = false, prev = 0;
    const pause = () => { paused = true; };
    const resume = () => { pos = el.scrollLeft; hold = 60; paused = false; };
    const tick = t => {
      const dt = Math.min(t - (prev || t), 50); prev = t;
      const max = el.scrollWidth - el.clientWidth;
      if (!paused && max > 4) {
        if (hold > 0) hold -= 1;
        else {
          pos += dir * 0.028 * dt;
          if (pos >= max) { pos = max; dir = -1; hold = 100; } else if (pos <= 0) { pos = 0; dir = 1; hold = 100; }
          el.scrollLeft = pos;
        }
      }
      raf = requestAnimationFrame(tick);
    };
    const evs = [['pointerenter', pause], ['pointerleave', resume], ['focusin', pause], ['focusout', resume], ['touchstart', pause], ['touchend', resume]];
    evs.forEach(([n, f]) => el.addEventListener(n, f));
    raf = requestAnimationFrame(tick);
    return () => { cancelAnimationFrame(raf); evs.forEach(([n, f]) => el.removeEventListener(n, f)); };
  }, []);
  return <div {...props} ref={el => { local.current = el; if (rowRef) rowRef.current = el; }}>{children}</div>;
}

// Smooth scrolling that works even when the device turns off native smooth scrolling (reduce motion / no animations).
let smoothFrame = 0;
let finishSmoothJump = null;
// "22 Dec 2026 · 3:45 PM" instead of the browser's raw toLocaleString().
const formatProjectDate = ts => {
  const d = new Date(ts);
  if (!ts || Number.isNaN(d.getTime())) return '';
  return `Edited ${d.toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' })} \u00b7 ${d.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit', hour12: true })}`;
};
function smoothScrollTo(el, duration = 520) {
  if (!el) return;
  finishSmoothJump?.();
  const root = document.scrollingElement || document.documentElement;
  const containers = [];
  for (let box = el.parentElement; box && box !== document.body && box !== root; box = box.parentElement) {
    const o = getComputedStyle(box).overflowY;
    if ((o === 'auto' || o === 'scroll') && box.scrollHeight > box.clientHeight + 1) containers.push(box);
  }
  // Inside a bottom sheet only the sheet scrolls, never the page behind it.
  if (!el.closest('.cf-sheet')) containers.push(root);
  const margin = parseFloat(getComputedStyle(el).scrollMarginTop) || 0;
  const clamp = (sc, y) => Math.max(0, Math.min(sc.scrollHeight - sc.clientHeight, y));
  const top = sc => sc === root ? 0 : sc.getBoundingClientRect().top + sc.clientTop;
  const states = containers.map(sc => ({ sc, from: sc.scrollTop, behavior: sc.style.scrollBehavior, anchor: sc.style.overflowAnchor }));
  // Reveal the nested panel in the outer viewport before aligning its section.
  const target = (sc, i) => {
    const viewportTop = top(sc);
    if (i === 0) {
      const visibleTop = Math.max(viewportTop, 0);
      return clamp(sc, sc.scrollTop + el.getBoundingClientRect().top - visibleTop - margin);
    }
    const r = containers[i - 1].getBoundingClientRect();
    const heading = el.getBoundingClientRect();
    if (r.top > viewportTop + margin && (heading.bottom > viewportTop + sc.clientHeight || r.top + margin + 48 > viewportTop + sc.clientHeight)) return clamp(sc, sc.scrollTop + r.top - viewportTop - margin);
    if (heading.top < viewportTop + margin && r.top < viewportTop) return clamp(sc, sc.scrollTop + heading.top - viewportTop - margin);
    if (heading.bottom > viewportTop + sc.clientHeight && r.top >= viewportTop) return clamp(sc, sc.scrollTop + Math.max(0, r.top - viewportTop));
    return sc.scrollTop;
  };
  states.forEach(({ sc }) => { sc.style.scrollBehavior = 'auto'; sc.style.overflowAnchor = 'none'; });
  window.__cfJumping = true;
  const finish = () => {
    cancelAnimationFrame(smoothFrame);
    states.forEach(({ sc, behavior, anchor }) => { sc.style.scrollBehavior = behavior; sc.style.overflowAnchor = anchor; });
    finishSmoothJump = null;
    window.__cfJumping = false;
    window.dispatchEvent(new Event('cf-jump-end'));
  };
  finishSmoothJump = finish;
  let t0 = 0, previousEase = 0;
  const step = now => {
    if (!el.isConnected) { finish(); return; }
    t0 ||= now;
    const p = Math.min(1, (now - t0) / duration);
    const ease = p < .5 ? 4 * p * p * p : 1 - ((-2 * p + 2) ** 3) / 2;
    const fraction = Math.min(1, (ease - previousEase) / Math.max(1e-9, 1 - previousEase));
    previousEase = ease;
    for (let i = states.length - 1; i >= 0; i--) {
      const { sc } = states[i];
      const to = target(sc, i);
      sc.scrollTop += (to - sc.scrollTop) * fraction;
    }
    if (p < 1) smoothFrame = requestAnimationFrame(step);
    else {
      for (let pass = 0; pass < 2; pass++) for (let i = states.length - 1; i >= 0; i--) states[i].sc.scrollTop = target(states[i].sc, i);
      finish();
    }
  };
  smoothFrame = requestAnimationFrame(step);
}

// Home style card: plays the style's real caption motion (the same functions the editor and exporter use). Runs only while visible.
function MotionSample({ s, hindi = false, period = false }) {
  return isPremium(s.anim) ? <CaptionStylePreview s={s} hindi={hindi} /> : <LegacyMotionSample s={s} hindi={hindi} period={period} />;
}
function LegacyMotionSample({ s, hindi = false, period = false }) {
  const ref = useRef(null);
  const [t, setT] = useState(0);
  useEffect(() => {
    const el = ref.current; if (!el) return undefined;
    let raf = 0, t0 = 0, on = false;
    const LOOP = 3.4;
    const tick = (now) => { t0 ||= now; setT(((now - t0) / 1000) % LOOP); raf = requestAnimationFrame(tick); };
    const io = new IntersectionObserver(([e]) => {
      if (e.isIntersecting && !on) { on = true; t0 = 0; raf = requestAnimationFrame(tick); }
      else if (!e.isIntersecting && on) { on = false; cancelAnimationFrame(raf); }
    }, { rootMargin: '60px' });
    io.observe(el);
    return () => { io.disconnect(); cancelAnimationFrame(raf); };
  }, []);
  const words = hindi ? ['\u0905\u092a\u0928\u0940', '\u0915\u0939\u093e\u0928\u0940'] : ['Make', 'it', period ? 'yours.' : 'yours'];
  const LOOP = 3.4, fade = t > LOOP - .4 ? Math.max(0, (LOOP - t) / .4) : 1;
  const line = captionMotion(s.anim, t);
  const reveal = s.anim === 'reveal';
  return (
    <span ref={ref} style={{ display: 'inline-block', background: s.box || 'transparent', borderRadius: 6, WebkitTextStroke: s.sw ? `${s.sw * 10}px ${s.stroke}` : 0, paintOrder: 'stroke fill', textShadow: s.glow ? `0 0 8px ${s.c2}` : 'none', opacity: (line.opacity ?? 1) * fade, transform: `translate(${(line.dx || 0) * 140}px, ${(line.dy || 0) * 100}px) scale(${line.scale ?? 1})` }}>
      {words.map((w, i) => {
        const last = i === words.length - 1;
        const ws = .2 + i * .5;
        const m = individualMotion({ s: ws, e: ws + .5 }, s, t);
        const shown = !reveal || t >= ws;
        return <span key={i} style={{ display: 'inline-block', whiteSpace: 'pre', transform: `scale(${m.scale ?? 1})`, opacity: shown ? 1 : 0, color: last ? s.c2 : undefined, background: last ? s.hbox : undefined, borderRadius: last && s.hbox ? 6 : undefined, padding: last && s.hbox ? '0 4px' : undefined }}>{w}{last ? '' : ' '}</span>;
      })}
    </span>
  );
}

const save = (blob, name) => {
  const a = document.createElement('a'); const u = URL.createObjectURL(blob);
  a.href = u; a.download = name; document.body.appendChild(a);
  try { a.click(); } finally { a.remove(); setTimeout(() => URL.revokeObjectURL(u), 60000); }
};
const friendlyError = e => {
  if (['NotAllowedError', 'SecurityError'].includes(e.name)) return 'Browser access blocked. Check site permissions and retry.';
  if (e.name === 'EncodingError' || e.name === 'NotSupportedError') return 'Cannot decode this video/audio format. Try an MP4 with H.264 video and AAC audio.';
  if (e.name === 'NotReadableError') return 'Cannot read the file. Copy it to a local folder and select it again.';
  if (/failed to fetch|networkerror|load failed/i.test(e.message)) return 'Connection interrupted. Check your internet and retry.';
  const message = String(e.message || '');
  if (/no speech/i.test(message)) return 'No speech detected. Try a video with clear audio.';
  if (/^Please try again in \d+ seconds\./.test(message)) return message;
  if (/quota|rate limit|too many/i.test(message)) return 'Service busy. Please try again later.';
  if (/timed out|timeout/i.test(message)) return 'Request timed out. Try again or use a shorter video.';
  if (/Deepgram|Gemini|Azure|transcription token|token service|transcription is not configured|API key|service configuration/i.test(message)) return 'Caption service unavailable. Please try again later.';
  return message || 'Unexpected error. Please retry.';
};
const norm = (s) => s.split(/\s+/).filter(Boolean).join(' ');

function HeaderIcon({ name, className }) {
  const paths = { video: 'M3 5h13v14H3zM16 10l5-3v10l-5-3M7 12h5M9.5 9.5v5', feedback: 'M3 4h18v13H8l-5 4zM7 8h10M7 12h7', folder: 'M3 6h7l2 3h9v11H3z', alert: 'M12 3 2 20h20zM12 9v5M12 17h.01', expand: 'M15 3h6v6M21 3l-7 7M9 21H3v-6M3 21l7-7', minimize: 'M14 10h7M14 10V3M14 10l7-7M10 14H3M10 14v7M10 14l-7 7', eye: 'M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12Z M15 12a3 3 0 1 1-6 0 3 3 0 0 1 6 0Z', eyeOff: 'M3 3l18 18M10.6 5.1C17 4 22 12 22 12a18 18 0 0 1-3 4M6 6C3 8 2 12 2 12s4 7 10 7c1.5 0 3-.4 4-1', menu: 'M4 6h16M4 12h16M4 18h16', close: 'm6 6 12 12M18 6 6 18', key: 'M15 3a6 6 0 0 0-5.7 7.9L3 17v4h4v-3h3v-3l2.1-2.3A6 6 0 1 0 15 3Z M16 8h.01', undo: 'm9 14-5-5 5-5M4 9h10a6 6 0 0 1 0 12', redo: 'm15 14 5-5-5-5M20 9H10a6 6 0 0 0 0 12', rotate: 'M20 7v5h-5M20 12a8 8 0 1 0-2 6', fullscreen: 'M8 3H3v5M16 3h5v5M21 16v5h-5M3 16v5h5', play: 'm8 5 12 7-12 7Z', pause: 'M9 5v14M15 5v14', download: 'M12 3v12m-5-5 5 5 5-5M4 16v4h16v-4', plus: 'M12 5v14M5 12h14', home: 'M3 11l9-8 9 8M5 9.5V20h14V9.5', pencil: 'M4 20h4L19 9l-4-4L4 16zM13.5 6.5l4 4', sliders: 'M4 7h9M17 7h3M4 17h3M11 17h9M15 4.5v5M9 14.5v5', upload: 'M12 16V4m-5 5 5-5 5 5M4 16v4h16v-4' };
  return <svg className={className} width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d={paths[name]} /></svg>;
}

// Compact notification; dismissing never changes caption diagnostics.
function EditorNotice({ text, kind = 'info', onOpen, onDismiss }) {
  const start = useRef(null);
  const swiped = useRef(false);
  return <div className={'editor-notice notice-' + kind} role={kind === 'error' ? 'alert' : 'status'}
    onTouchStart={e => { start.current = [e.touches[0].clientX, e.touches[0].clientY]; swiped.current = false; }}
    onTouchCancel={() => { start.current = null; }}
    onTouchEnd={e => { if (!start.current) return; const dx = e.changedTouches[0].clientX - start.current[0], dy = e.changedTouches[0].clientY - start.current[1]; start.current = null; if (Math.abs(dx) > 65 && Math.abs(dx) > Math.abs(dy) * 1.5) { swiped.current = true; onDismiss(); } }}>
    <button type="button" className="notice-text" onClick={() => { if (!swiped.current) onOpen(); }} title={text}><span>{text}</span><span aria-hidden="true">↗</span></button>
    <button type="button" className="notice-close" aria-label="Dismiss message" onClick={onDismiss}><HeaderIcon name="close" /></button>
  </div>;
}

// Read-only diagnostics; never mutate caption or word timings.
function captionIssues(caps, duration) {
  const issues = caps.map(() => []);
  const epsilon = 1e-7; // Ignore floating-point arithmetic noise only.
  const valid = (s, e) => Number.isFinite(s) && Number.isFinite(e) && s >= 0 && e > s;
  let previous = null;
  caps.forEach((cap, i) => {
    if (!valid(cap.start, cap.end)) issues[i].push('Invalid caption start or end time.');
    if (duration > 0 && cap.end > duration + epsilon) issues[i].push('Caption ends outside the video.');
    if (valid(cap.start, cap.end)) {
      if (previous && cap.start < previous.end - epsilon) {
        issues[i].push(`Timing overlaps or precedes caption ${previous.i + 1}.`);
        issues[previous.i].push(`Timing overlaps or follows caption ${i + 1}.`);
      }
      if (!previous || cap.end > previous.end) previous = { i, end: cap.end };
    }
    let prior = null;
    cap.words.forEach((word, j) => {
      const name = `Word ${j + 1} (${word.t})`;
      if (!valid(word.s, word.e)) { issues[i].push(`${name}: invalid timing.`); return; }
      if (word.s < cap.start - epsilon || word.e > cap.end + epsilon) issues[i].push(`${name}: outside caption timing.`);
      if (prior && word.s < prior.e - epsilon) issues[i].push(`${name}: overlaps or precedes word ${prior.j + 1} (${prior.t}).`);
      if (!prior || word.e > prior.e) prior = { ...word, j };
    });
  });
  return issues;
}

// One editable caption row. Keeps its own text while typing, so spaces and punctuation are never swallowed.
function CapRow({ cap, i, active, picked = false, activeWord = -1, issues = [], onSelect, onPlay, clipPlaying, onText, onTime, onSplit, onMerge, onDel, onAdd, onLock, isLast, onUndo, canUndo, onRedo, canRedo }) {
  const ext = capText(cap);
  const [txt, setTxt] = useState(ext);
  const inputRef = useRef(null);
  // While the playhead moves through a long caption, keep the spoken word visible inside the text box.
  useEffect(() => {
    const el = inputRef.current;
    if (!active || activeWord < 0 || !el || document.activeElement === el || el.scrollHeight <= el.clientHeight + 1) return;
    const word = [...el.value.matchAll(/\S+/g)][activeWord];
    if (!word) return;
    const style = getComputedStyle(el), mirror = document.createElement('div');
    Object.assign(mirror.style, { position: 'fixed', visibility: 'hidden', whiteSpace: 'pre-wrap', overflowWrap: 'break-word', width: `${el.clientWidth - parseFloat(style.paddingLeft) - parseFloat(style.paddingRight)}px`, font: style.font, lineHeight: style.lineHeight, letterSpacing: style.letterSpacing });
    mirror.textContent = el.value.slice(0, word.index);
    const marker = document.createElement('span'); marker.textContent = word[0]; mirror.appendChild(marker); document.body.appendChild(mirror);
    const top = marker.offsetTop; mirror.remove();
    el.scrollTop = Math.max(0, top - el.clientHeight / 2);
  }, [active, activeWord]);
  useEffect(() => { if (norm(txt) !== ext) setTxt(ext); }, [ext]); // eslint-disable-line react-hooks/exhaustive-deps
  const timeIn = (val, which) => (
    <input type="number" step="any" min="0" className="tin" key={which + String(val)} defaultValue={String(val)} aria-label={which}
      onKeyDown={(e) => e.key === 'Enter' && e.currentTarget.blur()}
      onBlur={(e) => { const n = parseFloat(e.target.value); if (!Number.isFinite(n)) { e.target.value = String(val); toast('Enter a valid time.', 'error'); } else if (n !== val) { onTime(i, which === 'start' ? n : cap.start, which === 'end' ? n : cap.end); e.target.value = String(val); } }} />
  );
  return (
    <div data-cap={i} className={'crow' + (active ? ' live' : '') + (picked ? ' picked' : '') + (issues.length || cap.words.some(w => w.uncertain) ? ' needs-review' : '')}>
      <div className="crow-top">
        <span className="cn">{i + 1}</span>{timeIn(cap.start, 'start')}<span className="mute">→</span>{timeIn(cap.end, 'end')}
        <span className="grow" />
        <button className="ib" onClick={() => onPlay(i)} aria-label={clipPlaying ? "Pause caption" : "Play caption"} title={clipPlaying ? "Pause caption" : "Play caption"}><HeaderIcon name={clipPlaying ? "pause" : "play"} /></button>
      </div>
      {issues.length > 0 && <div className="live-review" role="status">
        <strong className="review-heading"><span aria-hidden="true">⚠</span> Timing issue detected · Caption {i + 1}</strong>
        {issues.map((issue, n) => <div key={n} className="review-reason">{issue}</div>)}
        <div className="review-help">Check the start and end times and adjust them if needed.</div>
      </div>}
      {cap.words.some(w => w.uncertain) && <div className="review-label"><strong className="review-heading"><span aria-hidden="true">⚠</span> Original transcription warning</strong><div>Review these words: {cap.words.filter(w => w.uncertain).map(w => w.t).join(' · ')}</div></div>}
      <textarea ref={inputRef} className="capin" rows={2} value={txt} onFocus={() => onSelect(i)} onBlur={() => { if (!norm(txt)) { setTxt(ext); toast('Caption cannot be empty.', 'error'); } }}
        onChange={(e) => { setTxt(e.target.value); if (norm(e.target.value)) onText(i, e.target.value); }} />
      <div className="crow-act"><div className="cf-row-history"><button type="button" className="ib" disabled={!canUndo} onClick={onUndo} title="Undo this caption" aria-label="Undo this caption"><HeaderIcon name="undo" /></button><button type="button" className="ib" disabled={!canRedo} onClick={onRedo} title="Redo this caption" aria-label="Redo this caption"><HeaderIcon name="redo" /></button></div><details className="caption-more"><summary aria-label="More caption actions">⋯</summary><div className="caption-more-menu">
        <button className="ib" onClick={() => onSplit(i)} disabled={cap.words.length < 2}>Split</button>
        <button className="ib" onClick={() => onMerge(i)} disabled={isLast}>Merge ↓</button>
        <button className="ib" onClick={() => onAdd(i)}>+ Add</button><button className="ib" onClick={() => onLock(i)}>{cap.locked ? "Unlock caption" : "Lock caption"}</button>
        <button className="ib danger" onClick={() => onDel(i)}>Delete</button></div></details>
      </div>
    </div>
  );
}

function ExportProgressWarning() {
  return <p className="mute" style={{ fontSize: '0.75rem', lineHeight: 1.5, margin: '8px 0', whiteSpace: 'normal', overflowWrap: 'anywhere', minWidth: 0, maxWidth: '100%' }}><strong>Important:</strong> Keep this tab open and your screen active until your video is exported and downloaded. Switching tabs or minimizing your browser may interrupt the export.</p>;
}

export default function CaptionFrogStudio({ initialView = 'home' }) {
  const [ask, confirmation] = useConfirm();
  const [studioMotion, setStudioMotion] = useState(true);
  const [demoLang, setDemoLang] = useState('both');
  const [file, setFile] = useState(null);
  const [homeView, setHomeView] = useState(true);
  // The editor lives on its own /editor page. Opening it directly (for example after a refresh) restores the last project from this device.
  const [restoring, setRestoring] = useState(initialView === 'editor');
  const restoreStarted = useRef(false);
  const pushedEditor = useRef(false);
  const homePick = useRef(null);
  const [homeChoice, setHomeChoice] = useState(null);
  const [catModal, setCatModal] = useState(null);
  const [uploadBar, setUploadBar] = useState(false);
  const [importName, setImportName] = useState('');
  const newInput = useRef(null);
  const [uploadHelp, setUploadHelp] = useState('');
  const hasSession = useRef(false);
  const editorVisible = !!file && !homeView;
  const [url, setUrl] = useState('');
  const [lang, setLang] = useState('original');
  const [captionLang, setCaptionLang] = useState('original');

  // One chronological history for caption edits and caption appearance.
  const [hist, setHist] = useState({ past: [], cur: [], future: [], style: STYLES[0], pastStyles: [], futureStyles: [] });
  const caps = hist.cur;
  const st = hist.style;
  const capsRef = useRef(caps); capsRef.current = caps;
  const last = useRef({ g: '', t: 0 });
  const commit = (next, g = '', rowIndex = -1) => {
    const now = Date.now(); const merge = g && last.current.g === g && now - last.current.t < 1500;
    last.current = { g, t: now };
    setHist(h => {
      if (next === h.cur || (rowIndex >= 0 && JSON.stringify(next[rowIndex]) === JSON.stringify(h.cur[rowIndex]))) return h;
      const rows = {};
      if (rowIndex >= 0) {
        Object.assign(rows, h.rows || {});
        const r = rows[rowIndex] || { past: [], future: [] };
        rows[rowIndex] = { past: merge && r.past.length ? r.past : [...r.past.slice(-29), h.cur[rowIndex]], future: [] };
      } else {
        // Preserve histories only for untouched caption objects after structural edits.
        const indices = new Map(h.cur.map((c, i) => [c, i]));
        next.forEach((c, i) => { const old = indices.get(c); if (old !== undefined && h.rows?.[old]) rows[i] = h.rows[old]; });
      }
      return { ...h, rows, past: merge ? h.past : [...h.past.slice(-49), h.cur], pastStyles: merge ? h.pastStyles : [...h.pastStyles.slice(-49), h.style], cur: next, future: [], futureStyles: [] };
    });
  };
  const setSt = (value) => {
    last.current = { g: '', t: 0 };
    setHist(h => {
      const next = typeof value === 'function' ? value(h.style) : value;
      if (JSON.stringify(next) === JSON.stringify(h.style)) return h;
      return { ...h, past: [...h.past.slice(-49), h.cur], pastStyles: [...h.pastStyles.slice(-49), h.style], style: next, future: [], futureStyles: [] };
    });
  };
  const resetCaps = c => { last.current = { g: '', t: 0 }; setHist(h => ({ ...h, past: [], cur: c, future: [], pastStyles: [], futureStyles: [], rows: {} })); };
  const undo = () => { last.current = { g: '', t: 0 }; setHist(h => h.past.length ? { ...h, rows: {}, past: h.past.slice(0, -1), pastStyles: h.pastStyles.slice(0, -1), cur: h.past.at(-1), style: h.pastStyles.at(-1), future: [h.cur, ...h.future], futureStyles: [h.style, ...h.futureStyles] } : h); };
  const redo = () => { last.current = { g: '', t: 0 }; setHist(h => h.future.length ? { ...h, rows: {}, past: [...h.past, h.cur], pastStyles: [...h.pastStyles, h.style], cur: h.future[0], style: h.futureStyles[0], future: h.future.slice(1), futureStyles: h.futureStyles.slice(1) } : h); };

  const rowStep = (i, forward) => {
    last.current = { g: '', t: 0 };
    setHist(h => {
      const r = h.rows?.[i], current = h.cur[i];
      const target = forward ? r?.future[0] : r?.past.at(-1);
      if (!target || !current) return h;
      // Do not restore a timing range that now overlaps another caption.
      if ((i > 0 && target.start < h.cur[i - 1].end - 1e-7) || (i + 1 < h.cur.length && target.end > h.cur[i + 1].start + 1e-7)) return h;
      const next = h.cur.map((c, j) => j === i ? target : c);
      const row = forward ? { past: [...r.past.slice(-29), current], future: r.future.slice(1) } : { past: r.past.slice(0, -1), future: [current, ...r.future].slice(0, 30) };
      return { ...h, rows: { ...h.rows, [i]: row }, cur: next, past: [...h.past.slice(-49), h.cur], pastStyles: [...h.pastStyles.slice(-49), h.style], future: [], futureStyles: [] };
    });
  };
  const rowAvailable = (i, forward) => {
    const r = hist.rows?.[i], target = forward ? r?.future[0] : r?.past.at(-1);
    return !!target && (i === 0 || target.start >= caps[i - 1].end - 1e-7) && (i === caps.length - 1 || target.end <= caps[i + 1].start + 1e-7);
  };

  const [motionReplay, setMotionReplay] = useState(0);
  const motionObserver = useRef(null);
  const [motionVisible, setMotionVisible] = useState(false);
  const [motionPaused, setMotionPaused] = useState(false);
  const motionGallery = useCallback(node => {
    motionObserver.current?.disconnect();
    motionObserver.current = null;
    if (!node) return;
    setMotionVisible(true);
    if (typeof IntersectionObserver === 'undefined') return;
    const observer = new IntersectionObserver(([entry]) => setMotionVisible(entry.isIntersecting), { threshold: 0, rootMargin: '40px' });
    observer.observe(node);
    motionObserver.current = observer;
  }, []);
  const [styleGroup, setStyleGroup] = useState('all');
  const [styleSearch, setStyleSearch] = useState('');
  const [fontSearch, setFontSearch] = useState('');
  const styleList = useMemo(() => { const q = styleSearch.toLowerCase(); return STYLES.filter(s => matchesStyleGroup(s, styleGroup) && `${s.name} ${s.font}`.toLowerCase().includes(q)); }, [styleGroup, styleSearch]);
  const [styleCount, styleMore] = useProgressive(styleList.length, styleGroup + '|' + styleSearch, 24, 18);
  const [homeCat, setHomeCat] = useState('premium-motion');
  const [fontKind, setFontKind] = useState('all');
  const [homeLimit, setHomeLimit] = useState(48);
  const [homeManualCategory, setHomeManualCategory] = useState(false);
  const [homeManualFont, setHomeManualFont] = useState(false);
  // Showcase only: never change the editor's selected style or font.
  useEffect(() => {
    if (url || homeChoice || catModal || homeManualCategory) return;
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)');
    const timer = setInterval(() => {
      if (reduced.matches || document.hidden || document.querySelector('.cf-home .cf-library :focus')) return;
      setHomeCat(current => {
        const choices = STYLE_GROUPS.filter(([id]) => id !== current && STYLES.some(s => matchesStyleGroup(s, id)));
        return choices.length ? choices[Math.floor(Math.random() * choices.length)][0] : current;
      });
      setHomeLimit(48);
    }, 12000);
    return () => clearInterval(timer);
  }, [url, homeChoice, catModal, homeManualCategory]);
  useEffect(() => {
    if (url || homeChoice || catModal || homeManualFont) return;
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)');
    const timer = setInterval(() => {
      if (reduced.matches || document.hidden || document.querySelector('.cf-home .cf-fonts :focus')) return;
      setFontKind(current => {
        const choices = ['all', 'latin', 'hindi', 'mix'].filter(id => id !== current);
        return choices[Math.floor(Math.random() * choices.length)];
      });
    }, 10000);
    return () => clearInterval(timer);
  }, [url, homeChoice, catModal, homeManualFont]);
  const [styleSearchOpen, setStyleSearchOpen] = useState(false);
  const [sample, setSample] = useState('Make every word count');
  const [pos, setPos] = useState({ x: 50, y: 72 });
  const [scale, setScale] = useState(100);
  const [frameId, setFrameId] = useState('orig');
  const [rotate, setRotate] = useState(0); // video rotation, clockwise: 0, 90, 180 or 270
  const [fit, setFit] = useState('blur');
  const [quality, setQuality] = useState('original');
  const [exportOpen, setExportOpen] = useState(false);
  const [exportResult, setExportResult] = useState(null);
  const [exportError, setExportError] = useState('');
  const exportLock = useRef(false);
  const exportJob = useRef(null);
  const [exportCancelling, setExportCancelling] = useState(false);
  const cancelExport = async () => { const job = exportJob.current; if (!job || job.signal.aborted) return; if (!(await ask('Cancel the export? The video rendering progress will be lost.', 'Cancel export'))) return; if (exportJob.current !== job || job.signal.aborted) return; setExportCancelling(true); setBusy('Cancelling export…'); job.abort(); };
  const exportSignature = useMemo(() => JSON.stringify([caps, st, pos, scale, frameId, fit, quality, captionLang, ...(rotate ? [rotate] : [])]), [caps, st, pos, scale, frameId, fit, quality, captionLang, rotate]);

  const [busy, setBusy] = useState('');
  const [exporting, setExporting] = useState(false);
  const [prog, setProg] = useState(0);
  const [err, setErr] = useState('');
  const [note, setNote] = useState('');
  const [success, setSuccess] = useState('');
  const successTimer = useRef(null);
  const notifySuccess = message => toast(message, 'ok');
  useEffect(() => () => clearTimeout(successTimer.current), []);
  useEffect(() => {
    const vv = window.visualViewport, root = document.documentElement;
    let frame = 0;
    const sync = () => {
      root.style.setProperty('--cf-visible-height', `${vv?.height || window.innerHeight}px`);
      root.style.setProperty('--cf-visible-top', `${vv?.offsetTop || 0}px`);
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() => {
        const el = document.activeElement;
        if (!vv || !el?.matches('textarea, input:not([type=range]):not([type=file]):not([type=checkbox]):not([type=color]):not([type=radio]):not([type=button])')) return;
        if (window.innerHeight - vv.height < 100) return;
        const r = el.getBoundingClientRect();
        if (r.bottom > vv.offsetTop + vv.height - 24 || r.top < vv.offsetTop + 16) el.scrollIntoView({ block: 'center', inline: 'nearest', behavior: 'instant' });
      });
    };
    sync(); vv?.addEventListener('resize', sync); vv?.addEventListener('scroll', sync); window.addEventListener('resize', sync); document.addEventListener('focusin', sync);
    return () => { cancelAnimationFrame(frame); vv?.removeEventListener('resize', sync); vv?.removeEventListener('scroll', sync); window.removeEventListener('resize', sync); document.removeEventListener('focusin', sync); root.style.removeProperty('--cf-visible-height'); root.style.removeProperty('--cf-visible-top'); };
  }, []);
  const [noteOpen, setNoteOpen] = useState(false);
  const [errorOpen, setErrorOpen] = useState(false);
  const [noteDismissed, setNoteDismissed] = useState(false);
  const [errorDismissed, setErrorDismissed] = useState(false);
  const [reviewDismissed, setReviewDismissed] = useState(false);
  const [reviewWarnings, setReviewWarnings] = useState([]);
  useEffect(() => { setNoteDismissed(false); setNoteOpen(/free gap/i.test(note)); }, [note]);
  useEffect(() => { setErrorDismissed(false); setErrorOpen(Boolean(err) && !exportOpen); }, [err]);
  useEffect(() => { setReviewDismissed(false); }, [reviewWarnings]);
  const [t, setT] = useState(0);
  const [vh, setVh] = useState(400);
  const [dur, setDur] = useState(0);
  const liveIssues = useMemo(() => captionIssues(caps, dur), [caps, dur]);
  const [dims, setDims] = useState({ w: 9, h: 16 });
  const [playing, setPlaying] = useState(false);
  const [panel, setPanel] = useState('gen');
  const [drag, setDrag] = useState(false);
  const [donate, setDonate] = useState(false);
  const [warningOpen, setWarningOpen] = useState(false);
  const [feedbackOpen, setFeedbackOpen] = useState(false);
  const [downloadedExport, setDownloadedExport] = useState(null);
  const [feedbackName, setFeedbackName] = useState('');
  const [feedbackContact, setFeedbackContact] = useState('');
  const [feedbackEmail, setFeedbackEmail] = useState('');
  const [rating, setRating] = useState(0);
  const [feedback, setFeedback] = useState('');
  const [feedbackStatus, setFeedbackStatus] = useState('');
  const [feedbackSource, setFeedbackSource] = useState('home');
  const [feedbackSending, setFeedbackSending] = useState(false);
  const feedbackLock = useRef(false);
  // Keep the field being typed in visible when the phone keyboard opens or resizes.
  useEffect(() => {
    if (!feedbackOpen) return;
    const vv = window.visualViewport;
    let timer;
    const reveal = () => { clearTimeout(timer); timer = setTimeout(() => { const el = document.activeElement; if (el?.matches('.feedback-form input, .feedback-form textarea')) el.scrollIntoView({ block: 'nearest' }); }, 120); };
    document.addEventListener('focusin', reveal); vv?.addEventListener('resize', reveal);
    return () => { clearTimeout(timer); document.removeEventListener('focusin', reveal); vv?.removeEventListener('resize', reveal); };
  }, [feedbackOpen]);
  const openFeedback = source => { setFeedbackSource(source); setFeedbackStatus(''); setFeedbackOpen(true); };
  const downloadExport = (result) => {
    save(result.blob, result.name);
    setDownloadedExport(result); setExportOpen(false); openFeedback('export');
  };
  const submitFeedback = async e => {
    e.preventDefault(); if (!rating || feedbackLock.current) return;
    feedbackLock.current = true; setFeedbackSending(true); setFeedbackStatus('Sending…');
    try {
      const device = window.innerWidth < 600 ? 'mobile' : window.innerWidth < 1024 ? 'tablet' : 'desktop';
      const response = await fetch('/api/feedback', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ rating, feedback, name: feedbackName.trim(), contact: feedbackContact.trim(), email: feedbackEmail.trim(), source: feedbackSource, device }) });
      if (!response.ok || !(await response.json()).ok) throw new Error('Submission failed');
      setRating(0); setFeedback(''); setFeedbackName(''); setFeedbackContact(''); setFeedbackEmail(''); setFeedbackStatus('Thank you! Your feedback has been sent.'); if (feedbackSource !== 'export') setFeedbackOpen(false); notifySuccess('Feedback sent successfully.');
    } catch { setFeedbackStatus('Could not send feedback. Please retry.'); }
    finally { feedbackLock.current = false; setFeedbackSending(false); }
  };
  const [largePreview, setLargePreview] = useState(false);
  const [fullPreview, setFullPreview] = useState(false);
  const previewRef = useRef(null), previewTrigger = useRef(null);
  const closePreview = () => {
    setFullPreview(false);
    if (document.fullscreenElement === previewRef.current) document.exitFullscreen?.().catch(() => { });
  };
  const openPreview = e => {
    previewTrigger.current = e.currentTarget;
    setPreviewHidden(false);
    setFullPreview(true);
    const el = previewRef.current;
    if (el?.requestFullscreen) el.requestFullscreen().catch(() => { });
  };
  useEffect(() => {
    if (!fullPreview) return;
    const old = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const el = previewRef.current;
    el?.querySelector('.full-preview-close')?.focus();
    const key = e => {
      if (e.key === 'Escape') closePreview();
      if (e.key === 'Tab' && el) {
        const items = [...el.querySelectorAll('button:not([disabled]), input:not([disabled])')].filter(n => n.getClientRects().length);
        if (!items.length) return;
        if (e.shiftKey && document.activeElement === items[0]) { e.preventDefault(); items.at(-1).focus(); }
        else if (!e.shiftKey && document.activeElement === items.at(-1)) { e.preventDefault(); items[0].focus(); }
      }
    };
    let nativeEntered = document.fullscreenElement === el;
    const changed = () => { if (document.fullscreenElement === el) nativeEntered = true; else if (nativeEntered) setFullPreview(false); };
    document.addEventListener('keydown', key);
    document.addEventListener('fullscreenchange', changed);
    return () => { document.body.style.overflow = old; document.removeEventListener('keydown', key); document.removeEventListener('fullscreenchange', changed); previewTrigger.current?.focus(); };
  }, [fullPreview]);
  // Rotate the preview locally, independent of browser orientation-lock support.
  const [rotatePreviewOn, setRotatePreviewOn] = useState(false);
  const [portraitViewport, setPortraitViewport] = useState(true);
  useEffect(() => {
    const query = window.matchMedia('(orientation: portrait)');
    const sync = () => setPortraitViewport(query.matches);
    sync(); query.addEventListener('change', sync);
    return () => query.removeEventListener('change', sync);
  }, []);
  useEffect(() => { if (!fullPreview) setRotatePreviewOn(false); }, [fullPreview]);
  const rotatePreview = () => setRotatePreviewOn(value => !value);
  const rotateStage = fullPreview && rotatePreviewOn && portraitViewport;
  const [playerControls, setPlayerControls] = useState(true);
  const tapRef = useRef(null);
  const [seekNotice, setSeekNotice] = useState(null);
  const seekTimer = useRef(null);
  useEffect(() => { setPlayerControls(true); setSeekNotice(null); return () => { clearTimeout(tapRef.current?.timer); clearTimeout(seekTimer.current); tapRef.current = null; }; }, [fullPreview]);
  const showFeedback = value => { setSeekNotice({ ...value, id: Date.now() }); clearTimeout(seekTimer.current); seekTimer.current = setTimeout(() => setSeekNotice(null), 850); };
  const previewTap = e => {
    const r = e.currentTarget.getBoundingClientRect();
    const fraction = rotateStage ? (e.clientY - r.top) / r.height : (e.clientX - r.left) / r.width;
    if (fraction >= .35 && fraction <= .65) {
      clearTimeout(tapRef.current?.timer); tapRef.current = null;
      const v = vref.current; if (v) { showFeedback({ action: v.paused ? "play" : "pause" }); toggle(); } setPlayerControls(true); return;
    }
    const side = fraction < .5 ? -1 : 1;
    if (tapRef.current && tapRef.current.side === side && Date.now() - tapRef.current.at < 300) {
      clearTimeout(tapRef.current.timer); tapRef.current = null;
      seek(Math.max(0, Math.min(dur || 0, (vref.current?.currentTime ?? t) + side * 10)));
      setPlayerControls(true);
      showFeedback({ side });
      return;
    }
    clearTimeout(tapRef.current?.timer);
    tapRef.current = { side, at: Date.now(), timer: setTimeout(() => { tapRef.current = null; if (fullPreview) setPlayerControls(v => !v); else { const v = vref.current; if (v) { showFeedback({ action: v.paused ? "play" : "pause" }); toggle(); } } }, 300) };
  };
  const [previewHidden, setPreviewHidden] = useState(false);
  const editorTabsRef = useRef(null);
  const categoryListRef = useRef(null);
  useEffect(() => {
    const tabs = editorTabsRef.current;
    if (!tabs) return;
    const update = () => tabs.parentElement?.style.setProperty('--editor-tabs-height', `${tabs.offsetHeight}px`);
    update();
    const observer = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(update) : null;
    observer?.observe(tabs);
    window.addEventListener('resize', update);
    return () => { observer?.disconnect(); window.removeEventListener('resize', update); };
  });
  function selectEditorTab(key) {
    setPanel(key);
    setCapsSheet(key !== 'gen');
    if (key === 'projects') refreshProjects();
    if (key === 'gen' && window.matchMedia('(max-width: 900px)').matches) {
      setPreviewHidden(false);
      requestAnimationFrame(() => requestAnimationFrame(() => {
        previewRef.current?.scrollIntoView({ block: 'start', behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth' });
      }));
    }
  }
  function scrollStyleCategories(direction) {
    const list = categoryListRef.current;
    if (list) list.scrollBy({ left: direction * list.clientWidth * 0.7, behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth' });
  }
  const [savedExport, setSavedExport] = useState(null);
  const [headerMenu, setHeaderMenu] = useState(false);
  const headerMenuRef = useRef(null);
  useEffect(() => {
    if (!headerMenu) return;
    const outside = e => { if (!headerMenuRef.current?.contains(e.target)) setHeaderMenu(false); };
    const escape = e => { if (e.key === 'Escape') { setHeaderMenu(false); headerMenuRef.current?.querySelector('button')?.focus(); } };
    const media = window.matchMedia('(max-width: 900px)');
    const resize = () => setHeaderMenu(false);
    document.addEventListener('pointerdown', outside);
    document.addEventListener('keydown', escape);
    media.addEventListener('change', resize);
    return () => { document.removeEventListener('pointerdown', outside); document.removeEventListener('keydown', escape); media.removeEventListener('change', resize); };
  }, [headerMenu]);

  const segmentEnd = useRef(null);
  const [clipIndex, setClipIndex] = useState(null);
  useEffect(() => { segmentEnd.current = null; setClipIndex(null); }, [url]);
  const vref = useRef(null), bgRef = useRef(null), box = useRef(null);
  const frame = FRAMES.find((f) => f.id === frameId);
  const framed = !!frame.w;
  // Size of the picture after rotation: a quarter turn swaps width and height.
  const turned = rotate % 180 !== 0;
  const vdims = turned ? { w: dims.h, h: dims.w } : dims;
  const ratio = framed ? frame.w / frame.h : vdims.w / vdims.h;
  const spin = extra => {
    if (!rotate) return undefined;
    const box = turned ? { width: `${100 / ratio}%`, height: `${100 * ratio}%`, left: '50%', top: '50%', right: 'auto', bottom: 'auto', maxWidth: 'none', maxHeight: 'none' } : {};
    return { ...box, transform: `${turned ? 'translate(-50%, -50%) ' : ''}rotate(${rotate}deg)${extra}` };
  };
  const rotateVideo = () => setRotate(r => (r + 90) % 360);

  useEffect(() => {
    let id;
    const loop = () => {
      const v = vref.current;
      if (v) {
        if (segmentEnd.current !== null && v.currentTime >= segmentEnd.current) { const end = segmentEnd.current; segmentEnd.current = null; v.pause(); v.currentTime = end; }
        setT(v.currentTime);
        if (box.current) setVh(box.current.clientHeight || 400);
        const b = bgRef.current;
        if (b) { // keep the blurred background copy in sync
          if (Math.abs(b.currentTime - v.currentTime) > 0.2) b.currentTime = v.currentTime;
          if (!v.paused && b.paused) b.play().catch(() => { });
          if (v.paused && !b.paused) b.pause();
        }
      }
      id = requestAnimationFrame(loop);
    };
    id = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(id);
  }, []);
  useEffect(() => () => { if (url) URL.revokeObjectURL(url); }, [url]);

  const [projectId, setProjectId] = useState(null);
  useEffect(() => {
    setSavedExport(null);
    if (!projectId) return;
    let active = true;
    getLocal('cache', projectId + ':export').then(value => { if (active) setSavedExport(value ? { ...value, projectId } : null); }).catch(() => { });
    return () => { active = false; };
  }, [projectId]);
  const [projects, setProjects] = useState([]);
  const [storageNote, setStorageNote] = useState('');
  const [saving, setSaving] = useState(false);
  const operation = useRef(false);
  const dirty = useRef(false);
  const mediaSaved = useRef(false);
  const saveQueue = useRef(Promise.resolve());
  const memoryCache = useRef({});
  const [origin, setOrigin] = useState(null); // {id, name} of the project this cleaned video was made from
  const toolCancel = useRef(null);
  const snapshot = useMemo(() => ({ id: projectId, name: file?.name, size: file?.size, hist, lang, captionLang, st, pos, scale, frameId, fit, quality, rotate, reviewWarnings, dur, dims, origin }), [projectId, file, hist, lang, captionLang, st, pos, scale, frameId, fit, quality, rotate, reviewWarnings, dur, dims, origin]);
  const refreshProjects = () => saveQueue.current.catch(() => { }).then(() => listProjects()).then(setProjects).catch(() => setStorageNote('Local project storage is unavailable.'));
  useEffect(() => { refreshProjects(); }, []);
  const persist = (data) => {
    if (!data.id || !mediaSaved.current) return Promise.resolve();
    const task = saveQueue.current.catch(() => { }).then(async () => { await putLocal('projects', data.id, { ...data, updated: Date.now() }); await pruneRecent(data.id); });
    saveQueue.current = task;
    return task;
  };
  useEffect(() => {
    if (!projectId || !file) return;
    let active = true; dirty.current = true; setSaving(true);
    persist(snapshot).then(() => { if (active) { dirty.current = false; setSaving(false); if (mediaSaved.current) setStorageNote(''); } }).catch(() => { if (active) { setSaving(false); setStorageNote('Could not save locally. Keep this tab open or free browser storage.'); } });
    return () => { active = false; };
  }, [snapshot, projectId, file]);
  useEffect(() => {
    const guard = e => { if (operation.current || exportLock.current || dirty.current || (file && !mediaSaved.current)) { e.preventDefault(); e.returnValue = ''; } };
    window.addEventListener('beforeunload', guard);
    return () => window.removeEventListener('beforeunload', guard);
  }, [file]);
  // The editor has its own page (/editor). Going Home keeps the session in memory; a refresh restores it from this device.
  const showEditor = () => {
    hasSession.current = true;
    if (window.location.pathname !== '/editor') { window.history.pushState(null, '', '/editor'); pushedEditor.current = true; }
    else if (!pushedEditor.current) { window.history.replaceState(null, '', '/'); window.history.pushState(null, '', '/editor'); pushedEditor.current = true; } // opened directly: keep Home underneath so Back returns Home
    setHomeView(false); window.scrollTo(0, 0);
  };
  const restoreActive = async () => {
    if (operation.current || exportLock.current) return false;
    let id = null; try { id = window.localStorage.getItem(ACTIVE_KEY); } catch { /* storage blocked */ }
    if (!id) return false;
    operation.current = true; setBusy('Restoring your project…');
    try {
      const [p, f] = await Promise.all([getLocal('projects', id), getLocal('media', id)]);
      if (!p || !f) return false;
      mediaSaved.current = true; await openProject(f, id, p); return true;
    } catch { return false; } finally { operation.current = false; setBusy(''); }
  };
  useEffect(() => {
    if (initialView !== 'editor' || restoreStarted.current) return;
    restoreStarted.current = true;
    (async () => {
      if (new URLSearchParams(window.location.search).get('open') === 'captions') return; // tool handoff owns restoration
      let hadSession = false; try { hadSession = !!window.localStorage.getItem(ACTIVE_KEY); } catch { /* storage blocked */ }
      const ok = await restoreActive();
      if (!ok) { window.history.replaceState(null, '', '/'); setHomeView(true); if (hadSession) setStorageNote('Your last editing session could not be restored. Upload the video again or open it from My Projects.'); }
      setRestoring(false);
    })();
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    const navigate = () => {
      if (window.location.pathname === '/editor' && hasSession.current) { setHomeView(false); window.scrollTo(0, 0); return; }
      if (window.location.pathname === '/editor') { restoreActive().then(ok => { if (!ok) window.history.replaceState(null, '', '/'); }); return; }
      if (operation.current || exportLock.current) {
        if (hasSession.current && !homeView) window.history.pushState(null, '', '/editor');
        return;
      }
      vref.current?.pause(); bgRef.current?.pause(); setPlaying(false); setFullPreview(false); setExportOpen(false); setHeaderMenu(false);
      setHomeView(true); refreshProjects(); window.scrollTo(0, 0);
    };
    window.addEventListener('popstate', navigate);
    return () => window.removeEventListener('popstate', navigate);
  }, [homeView]); // eslint-disable-line react-hooks/exhaustive-deps
  // Home: once the page is scrolled, a slim Upload bar slides in under the sticky header (every screen size). It never changes the header layout.
  useEffect(() => {
    if (editorVisible || restoring) { setUploadBar(false); return undefined; }
    let raf = 0;
    const check = () => { raf = 0; const y = window.scrollY; setUploadBar(v => (v ? y > 40 : y > 80)); };
    const queue = () => { if (!raf) raf = requestAnimationFrame(check); };
    check();
    window.addEventListener('scroll', queue, { passive: true });
    return () => { cancelAnimationFrame(raf); window.removeEventListener('scroll', queue); };
  }, [editorVisible, restoring]);
  const saveBeforeSwitch = async () => {
    if (!file) return true;
    try { if (projectId && mediaSaved.current) { await persist(snapshot); return true; } }
    catch { /* Ask before replacing a project that could not be saved. */ }
    return ask('This project could not be saved locally. Replace it anyway?', 'Replace project');
  };
  const openProject = async (f, id, previous, choice) => {
    // A style or font picked on the Home screen becomes the starting look and caption language for a new project (saved edits of an old project are kept).
    const fresh = !previous || !previous.hist?.cur?.length;
    setHomeChoice(null); setCatModal(null); setUploadHelp(''); setOrigin(previous?.origin || null);
    setDownloadedExport(null); setSavedExport(null); setExportResult(null); setExportError(''); setExportOpen(false); setFile(f); setUrl(URL.createObjectURL(f));
    setWordPopup(false); setStylePopup(false); setProjectId(id); memoryCache.current = {}; setLang(fresh && choice?.lang ? choice.lang : previous?.lang || 'original'); setCaptionLang(previous?.captionLang || 'original');
    last.current = { g: '', t: 0 };
    const old = previous?.hist || { past: [], cur: [], future: [] };
    // A font card shows white text with one highlighted word, so the new project starts with exactly those colours.
    const picked = fresh && choice ? (choice.kind === 'font' ? { ...STYLES[0], font: choice.font, c1: '#FFFFFF', c2: choice.color || STYLES[0].c2 } : choice.style) : null;
    const style = picked || previous?.st || STYLES[0];
    try { if (id && mediaSaved.current) window.localStorage.setItem(ACTIVE_KEY, id); else window.localStorage.removeItem(ACTIVE_KEY); } catch { /* storage blocked */ }
    setHist({ ...old, style, pastStyles: old.pastStyles?.length === old.past.length ? old.pastStyles : old.past.map(() => style), futureStyles: old.futureStyles?.length === old.future.length ? old.futureStyles : old.future.map(() => style) });
    setPos(previous?.pos || { x: 50, y: 72 }); setScale(previous?.scale || 100); setFrameId(previous?.frameId || 'orig'); setFit(previous?.fit || 'blur'); setQuality(previous?.quality || 'original'); setRotate(previous?.rotate || 0);
    setDur(previous?.dur || 0); setDims(previous?.dims || { w: 9, h: 16 }); setReviewWarnings(previous?.reviewWarnings || []); setErr(''); setNote(''); setT(0); setProg(0); setPanel(previous?.hist?.cur?.length ? 'caps' : 'gen'); setPlaying(false); setSel(-1); showEditor();
    if (choice && !fresh) notifySuccess('This video was already saved, so your saved style was kept.');
  };
  // File pickers are user-gesture based; browsers do not expose a gallery permission request API.
  const openPicker = (choice) => {
    if (busy || operation.current || exportLock.current) return;
    homePick.current = choice || null;
    setUploadHelp('');
    try {
      const input = newInput.current;
      if (!input) throw new Error('File picker unavailable');
      input.value = '';
      input.click();
    } catch {
      setUploadHelp('The file picker could not open. Check your browser permissions and try again.');
    }
  };
  const browseVideo = () => openPicker(null);
  const chooseHome = choice => { if (busy || operation.current || exportLock.current) return; setUploadHelp(''); setHomeChoice(choice); };
  const catPickProps = cat => ({ role: 'button', tabIndex: 0, 'aria-haspopup': 'dialog', 'aria-label': `Browse ${cat.label} styles`, onClick: () => { if (busy || operation.current || exportLock.current) return; setCatModal(cat); }, onKeyDown: e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); if (busy || operation.current || exportLock.current) return; setCatModal(cat); } } });
  const homePickProps = choice => ({ role: 'button', tabIndex: 0, 'aria-label': `Use ${choice.label}`, onClick: () => { if (choice.kind === 'font') setHomeManualFont(true); if (choice.kind === 'style') setHomeManualCategory(true); chooseHome(choice); }, onKeyDown: e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); if (choice.kind === 'font') setHomeManualFont(true); if (choice.kind === 'style') setHomeManualCategory(true); chooseHome(choice); } } });
  const selectVideo = (f, choice) => pick(f, choice);
  // "Open in caption editor" on a tool page lands here with the same file.
  const handoffStarted = useRef(false);
  useEffect(() => {
    const query = new URLSearchParams(window.location.search);
    if (query.get('open') !== 'captions' || handoffStarted.current) return;
    handoffStarted.current = true;
    const tool = query.get('tool');
    setRestoring(true);
    (async () => {
      try {
        const stored = await (await import('../lib/media/store')).loadSource();
        if (!stored?.file || !stored.file.size) throw new Error('No saved video');
        const opened = await pick(new File([stored.file], stored.name, { type: stored.type, lastModified: stored.file.lastModified }), null);
        if (!opened) throw new Error('Video could not be opened');
        if (['noise', 'text', 'audio', 'frame'].includes(tool)) setToolReq(tool);
        window.history.replaceState(null, '', '/editor');
      } catch {
        window.history.replaceState(null, '', '/');
        setHomeView(true);
        setUploadHelp('The video could not be reopened. Please select it again.');
      } finally { setRestoring(false); }
    })();
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  const pick = async (f, choice) => {
    if (!f || busy || operation.current || exportLock.current) return;
    operation.current = true; setImportName(f.name); setBusy('Preparing video…'); setStorageNote('');
    try {
      if (!await saveBeforeSwitch()) return;
      setBusy('Checking video…');
      // Snapshot the entire picker file while access is available. Do not open a partially readable video.
      let bytes;
      try { bytes = await f.arrayBuffer(); if (!bytes.byteLength || bytes.byteLength !== f.size) throw new Error('Incomplete video'); }
      catch {
        // A very large file may not fit in memory in one piece. If both ends can be read, open it directly.
        bytes = null;
        try { if (f.size <= 500 * 1048576) throw new Error('Unreadable'); await f.slice(0, 65536).arrayBuffer(); await f.slice(-65536).arrayBuffer(); }
        catch { setUploadHelp('This video could not be read completely. Download it to your device, then select it again. Your current project is unchanged.'); return; }
      }
      let id = null; let previous = null;
      try { if (!bytes) throw new Error('Too large'); id = await fingerprint(f, bytes); } catch { setStorageNote('Duplicate check unavailable. You can still edit.'); }
      if (bytes) f = new File([bytes], f.name, { type: f.type, lastModified: f.lastModified });
      bytes = null; mediaSaved.current = false;
      try { if (id) { previous = await getLocal('projects', id); setBusy('Saving video on this device…'); await saveRecentMedia(id, f); mediaSaved.current = true; } } catch { setStorageNote('Video could not be saved locally. Editing is still available.'); }
      await openProject(f, id, previous, choice);
      return true;
    } catch (e) { mediaSaved.current = false; if (choice) setUploadHelp('Could not open video: ' + friendlyError(e)); else setStorageNote('Could not open video: ' + friendlyError(e)); }
    finally { operation.current = false; setBusy(''); setImportName(''); }
  };
  // A tool chosen on a tool page opens once the video is ready.
  const [toolReq, setToolReq] = useState(null);
  useEffect(() => {
    if (!toolReq || !file || busy) return;
    setPanel('gen');
  }, [toolReq, file, busy]); // eslint-disable-line react-hooks/exhaustive-deps
  const stayOnTool = useRef(false);
  const generateHere = async run => { stayOnTool.current = true; try { await run(); } finally { stayOnTool.current = false; } };
  // Tool jobs lock the editor the same way generate and export do.
  const toolLocked = useRef(false);
  const lockTools = stage => {
    if (stage) {
      if (!toolLocked.current && (operation.current || exportLock.current)) return false;
      toolLocked.current = true; operation.current = true; setBusy(stage);
    } else if (toolLocked.current) { toolLocked.current = false; operation.current = false; setBusy(''); }
    return true;
  };
  const registerToolCancel = fn => { toolCancel.current = fn; };
  // Puts another version of the video (clean audio, or the original again) under the current captions and style.
  const swapVideo = async (next, nextOrigin) => {
    if (operation.current || exportLock.current) return;
    operation.current = true; setBusy('Updating your project…');
    try {
      if (!await saveBeforeSwitch()) return;
      const bytes = await next.arrayBuffer();
      const id = await fingerprint(next, bytes);
      let saved = false;
      try { await saveRecentMedia(id, next); saved = true; } catch { setStorageNote('This video could not be saved locally. Download it before leaving.'); }
      if (saved) try { const cache = projectId && await getLocal('cache', projectId); if (cache) await putLocal('cache', id, cache); } catch { /* captions stay; only the reusable transcription is skipped */ }
      mediaSaved.current = saved;
      await openProject(next, id, { ...snapshot, id, name: next.name, size: next.size, origin: nextOrigin });
      setPanel('gen'); setCapsSheet(false); setToolReq('noise');
      notifySuccess(nextOrigin ? 'Clean audio added. Your captions and style are unchanged.' : 'Original audio is back.');
    } catch (e) { setStorageNote('Could not update the video: ' + friendlyError(e)); }
    finally { operation.current = false; setBusy(''); }
  };
  const useCleanVideo = next => swapVideo(next, origin || { id: projectId, name: file.name });
  const useOriginalVideo = async () => {
    const original = origin?.id && await getLocal('media', origin.id).catch(() => null);
    if (original) await swapVideo(original, null);
    else toast('The original is no longer saved on this device. Upload it again.', 'warning');
  };
  // Forget the saved transcription so the next generate listens to the clean audio.
  const recaption = async () => {
    if (operation.current || exportLock.current) return;
    memoryCache.current = {};
    if (projectId) try { await putLocal('cache', projectId, {}); } catch { /* memory cache is already cleared */ }
    await generate();
  };
  const showTools = () => {
    setHeaderMenu(false); setCapsSheet(false); setPanel('gen'); setPreviewHidden(false);
    setTimeout(() => document.getElementById('editor-tools')?.scrollIntoView({ block: 'start', behavior: 'smooth' }), 60);
  };
  const resume = async id => {
    if (operation.current || busy || exportLock.current) return;
    if (file && id === projectId) { showEditor(); return; }
    operation.current = true; setImportName('Saved project'); setBusy('Opening project…');
    try { if (!await saveBeforeSwitch()) return; const [p, f] = await Promise.all([getLocal('projects', id), getLocal('media', id)]); if (!p || !f) throw new Error('Saved video missing. Upload the original video again.'); mediaSaved.current = true; await openProject(f, id, p); }
    catch (e) { setStorageNote(friendlyError(e)); } finally { operation.current = false; setBusy(''); setImportName(''); }
  };
  const removeProject = async (id, confirmed = false) => {
    if (busy || operation.current || exportLock.current) return;
    const active = id === projectId;
    if (!confirmed && !(await ask(active ? 'You are currently editing this project. Permanently delete its video, captions, edits and cached export from this device?' : 'Permanently delete this local project and its caption cache?', 'Delete project'))) return;
    operation.current = true; setBusy('Deleting project…');
    try {
      await saveQueue.current.catch(() => { }); await deleteProject(id);
      if (active) { mediaSaved.current = false; dirty.current = false; hasSession.current = false; vref.current?.pause(); bgRef.current?.pause(); setPlaying(false); setFile(null); setUrl(''); setProjectId(null); resetCaps([]); setSavedExport(null); setExportResult(null); memoryCache.current = {}; setHomeView(true); setFullPreview(false); setExportOpen(false); try { window.localStorage.removeItem(ACTIVE_KEY); } catch { /* storage blocked */ } window.history.replaceState(null, '', '/'); }
      await refreshProjects(); notifySuccess('Project deleted successfully.');
    } catch { setStorageNote('Could not delete project.'); } finally { operation.current = false; setBusy(''); }
  };
  const leaveProject = () => {
    if (busy || operation.current || exportLock.current) return;
    if (window.location.pathname === '/editor' && pushedEditor.current) window.history.back();
    else { vref.current?.pause(); if (window.location.pathname === '/editor') window.history.replaceState(null, '', '/'); setHomeView(true); setHeaderMenu(false); refreshProjects(); }
  };
  // Discard the current editing session (video, captions and edits on this device) after a confirmation, then return Home.
  const resetEditing = async () => {
    if (!file || busy || operation.current || exportLock.current) return;
    setHeaderMenu(false);
    if (!projectId) {
      if (!(await ask('Reset current editing? Your captions and edits for this video will be cleared and you will return to Home.', 'Reset editing'))) return;
      mediaSaved.current = false; dirty.current = false; hasSession.current = false; vref.current?.pause(); bgRef.current?.pause(); setPlaying(false); setFile(null); setUrl(''); resetCaps([]); setSavedExport(null); setExportResult(null); memoryCache.current = {}; setHomeView(true); setFullPreview(false); setExportOpen(false);
      try { window.localStorage.removeItem(ACTIVE_KEY); } catch { /* storage blocked */ }
      window.history.replaceState(null, '', '/'); return;
    }
    if (!(await ask('Reset current editing? The video, captions, edits and cached export for this project will be removed from this device and you will return to Home. This cannot be undone.', 'Reset editing'))) return;
    await removeProject(projectId, true);
  };
  const seek = (s) => { segmentEnd.current = null; setClipIndex(null); const v = vref.current; if (v) { v.currentTime = Math.max(0, Math.min(Number.isFinite(v.duration) ? v.duration : Infinity, s)); setT(v.currentTime); } };
  const toggle = () => { segmentEnd.current = null; setClipIndex(null); const v = vref.current; if (!v) return; if (v.paused) v.play().catch(e => setErr(friendlyError(e))); else v.pause(); };

  // ---------------- caption generation (Gemini logic unchanged; server-managed key) ----------------
  async function generate() {
    if (!file || busy || operation.current || exportLock.current) return;
    if (typeof navigator !== 'undefined' && !navigator.onLine) { setErr('You are offline. Reconnect and try again.'); return; }
    operation.current = true;
    try {
      if (caps.length && !(await ask('Apply selected language? Locked captions keep their text and timing; unlocked captions may be replaced.', 'Apply language'))) return;
    } finally { operation.current = false; }
    if (exportLock.current || operation.current) return;
    operation.current = true; setBusy('Preparing captions…');
    setErr(''); setNote(''); setProg(0);
    try {
      let cache = memoryCache.current;
      if (projectId) { try { cache = { ...((await getLocal('cache', projectId)) || {}), ...cache }; } catch { } }
      const storeCache = async () => { memoryCache.current = cache; if (projectId) try { await putLocal('cache', projectId, cache); } catch { setStorageNote('Caption cache could not be saved.'); } };
      let j = cache.original;
      let duration = j?.duration;
      if (!j) {
        setBusy('Reading audio…');
        const audio = await decodeAudio(file);
        duration = Math.min(audio.length / 16000, Number.isFinite(vref.current?.duration) ? vref.current.duration : Infinity);
        setBusy('Uploading audio…');
        const fd = new FormData();
        const wav = encodeWav(audio);
        if (DEBUG) console.log('[Gemini audio]', { videoDuration: vref.current?.duration, audioDuration: audio.length / 16000, samples: audio.length, wavBytes: wav.size });
        fd.append('file', wav, 'audio.wav');
        fd.append('mode', 'original');
        if (wav.size > 3_000_000) {
          j = await directTranscribe(wav, duration);
        } else {
          const r = await fetch('/api/transcribe', { method: 'POST', body: fd, headers: { 'x-caption-stream': '1' } });
          let status = r.status;
          if (r.headers.get('content-type')?.includes('application/x-ndjson') && r.body) {
            const reader = r.body.getReader(), decoder = new TextDecoder();
            let pending = '';
            const consume = line => {
              if (!line.trim()) return;
              const event = JSON.parse(line);
              if (event.type === 'progress') setBusy(event.message);
              if (event.type === 'result') { j = event.data; status = event.status; }
            };
            try {
              while (true) {
                const { done, value } = await reader.read();
                pending += decoder.decode(value, { stream: !done });
                const lines = pending.split('\n'); pending = lines.pop(); lines.forEach(consume);
                if (done) { consume(pending); break; }
              }
            } finally { reader.releaseLock(); }
          } else j = await r.json().catch(() => ({}));
          if (!j || status >= 400 || !j.success) {
            throw new Error(j?.error || (status === 413 ? 'Upload too large. Try a shorter video.' : 'Caption request interrupted. Check your connection and retry.'));
          }
        }
        j = { ...j, duration }; delete j.debug; cache.original = j; await storeCache();
      }
      const original = j;
      let appliedLang = lang;
      if (lang !== 'original' && original.sourceLanguage !== lang) {
        try {
          const cacheKey = lang === 'hinglish' ? lang : `${lang}:alignment-v2`;
          if (cache[cacheKey]) j = cache[cacheKey];
          else {
            setBusy('Converting caption language…');
            const groups = phraseGroups(original.words);
            const payload = lang === 'hinglish' ? { target: lang, words: original.words } : { target: lang, segments: groups.map(g => g.map(w => w.text).join(' ')) };
            const response = await fetch('/api/translate', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(payload) });
            const result = await response.json(); if (!response.ok) throw new Error(result.error || 'Translation failed.');
            const words = lang === 'hinglish' ? result.words : alignTranslation(groups, result.texts);
            j = { ...original, words, warn: lang === 'hinglish' ? original.warn : 'Translated word timings are estimated. Review synchronization before export.' };
            cache[cacheKey] = j; await storeCache();
          }
        } catch (e) { console.warn('[Caption language conversion]', e); j = original; if (lang === 'hinglish') { j = { ...original, words: original.words.map(w => { const text = toHinglishFull(w.text); return { ...w, text: text && !/\s/.test(text) ? text : w.text, uncertain: true }; }), fallback: { message: 'Hinglish captions ready. Review spelling before export.', reason: friendlyError(e) } }; } else { appliedLang = 'original'; j = { ...j, fallback: { message: 'Translation unavailable. Original captions are ready.', reason: friendlyError(e) } }; } }
      }

      const warnings = [...(j.warnings || [])];
      const nextCaps = buildCaptions(j.words, appliedLang, duration, warnings);
      if (!nextCaps.length) throw new Error('No valid word timestamps returned.');
      setNote(appliedLang !== lang ? 'Translation unavailable. Original captions are ready.' : j.fallback && appliedLang === 'hinglish' ? 'Hinglish captions ready. Review spelling before export.' : j.timing === 'deepgram-boundary-corrected' || (appliedLang !== 'original' && appliedLang !== 'hinglish' && j.warn?.includes('estimated')) ? 'Captions ready. Review timing before export.' : 'Captions ready. Review before export.');
      setReviewWarnings(warnings); resetCaps(preserveLocked(capsRef.current, nextCaps)); setCaptionLang(appliedLang); if (!stayOnTool.current) { setPanel('caps'); setCapsSheet(true); } setProg(1);
      if (warnings.length || appliedLang !== lang) toast(appliedLang !== lang ? 'Translation unavailable. Original captions are ready.' : 'Captions ready. Some words need review.', 'warning'); else toast('Captions generated successfully.');
      seek(0);
    } catch (e) {
      console.error('[Caption generation]', e);
      const failure = !navigator.onLine ? 'Connection interrupted. Reconnect and try again without uploading your video again.' : friendlyError(e);
      setErr(failure); toast(failure, 'error');
    } finally { operation.current = false; setBusy(''); }
  }

  // ---------------- export: the same fonts, size, position and animations as the preview ----------------
  async function exportMp4() {
    if (!file || busy || operation.current || exportLock.current) return;
    if (cachedExport) { downloadExport(cachedExport); return; }
    exportLock.current = true;
    const job = new AbortController(); exportJob.current = job; setExportCancelling(false);
    vref.current?.pause(); bgRef.current?.pause();
    setExportError(''); setErr(''); setProg(0); setExporting(true); setBusy('Loading video engine…');
    try {
      const snapshot = JSON.parse(exportSignature);
      const [exportCaps, exportStyle, exportPos, exportScale] = snapshot;
      const v = vref.current;
      if (!v?.videoWidth) throw new Error('Video is not ready.');
      const { W, H } = outSize(frame, quality, turned ? v.videoHeight : v.videoWidth, turned ? v.videoWidth : v.videoHeight);
      const dev = captionLang === 'hi' || exportCaps.some(c => c.words.some(w => /[\u0900-\u097f]/.test(w.t)));
      const fname = dev && !FONTS[exportStyle.font].dev ? 'Hind' : exportStyle.font;
      const exportFonts = [...new Set([...wordFonts(exportCaps, fname), ...rangeFonts(exportPos), "Hind"])]; await ensureFonts(exportFonts);
      job.signal.throwIfAborted();
      const ass = buildASS(exportCaps, exportStyle, { ...exportPos, scale: exportScale }, W, H, dev, makeMeasure());
      if (DEBUG) console.log('[CaptionForge] ASS', ass);
      setBusy('Rendering video… keep this tab open');
      const blob = await exportVideo({ file, ass, fonts: exportFonts, frame: { W, H, fit, active: framed, rotate }, signal: job.signal, onProgress: p => { if (!job.signal.aborted) setProg(p); }, onStage: stage => { if (!job.signal.aborted) setBusy(stage); } });
      job.signal.throwIfAborted();
      exportJob.current = null; // rendering finished; cache/download is no longer cancellable
      const name = file.name.replace(/\.[^.]+$/, '') + `-${exportCaps.length ? 'captioned' : 'video'}-${frame.id}-${quality}.mp4`;
      setExportResult({ file, signature: exportSignature, blob, name, W, H });
      const result = { blob, name, signature: exportSignature, projectId };
      if (projectId && mediaSaved.current) {
        try { await putLocal('cache', projectId + ':export', result); setSavedExport(result); }
        catch { setStorageNote('Export ready, but browser storage is full or unavailable. Download it before leaving.'); }
      }
      // Never download by itself: browsers block or silently drop downloads that are not started by a tap
      // (especially in a background tab or on mobile). Keep the rendered video and show "Download now" instead.
      setExportOpen(true);
      setProg(1);
      toast('Video ready. Tap Download now to save it.');
    } catch (e) {
      if (job.signal.aborted) { setProg(0); setNote('Export cancelled. Your edits are safe.'); toast('Export cancelled. Your edits are safe.', 'info'); return; }
      console.error('[CaptionForge] Export Error:', e); setErr('Export failed: ' + friendlyError(e)); setExportError(friendlyError(e)); toast('Export failed. Open the message for details.', 'error');
    } finally { exportJob.current = null; exportLock.current = false; setExportCancelling(false); setBusy(''); setExporting(false); }
  }

  // ---------------- caption editing ----------------
  const ci = useMemo(() => caps.findIndex((c) => t >= c.start && t < c.end), [caps, t]);
  const activeWord = ci < 0 ? -1 : caps[ci].words.findIndex(w => t >= w.s && t < w.e);
  const [sel, setSel] = useState(-1);
  const [compactTimeline, setCompactTimeline] = useState(false);
  // Phone: the caption editor opens in a bottom sheet (70-80% of the screen). Desktop keeps the side panel.
  const [capsSheet, setCapsSheet] = useState(false);
  const capsSheetOpen = compactTimeline && panel === 'caps' && capsSheet && caps.length > 0;
  useEffect(() => { if (panel === 'gen' || !compactTimeline) setCapsSheet(false); }, [panel, compactTimeline]);
  useEffect(() => { setCapsSheet(false); }, [projectId]);
  const [capModal, setCapModal] = useState(null);
  useEffect(() => {
    if (!capsSheetOpen) return undefined;
    const id = setTimeout(() => {
      const at = ci >= 0 ? ci : caps.reduce((found, c, i) => (c.start <= t ? i : found), 0);
      document.querySelector(`.cf-sheet .crow[data-cap="${at}"]`)?.scrollIntoView({ block: 'center', behavior: 'auto' });
    }, 80);
    return () => clearTimeout(id);
  }, [capsSheetOpen]); // eslint-disable-line react-hooks/exhaustive-deps
  const openCap = (i, j) => {
    if (!capsRef.current[i]) return;
    setSel(i);
    seek(capsRef.current[i].words[j]?.s ?? capsRef.current[i].start);
    if (window.matchMedia('(max-width: 900px)').matches) { setCapModal(i); return; }
    setPanel('caps');
    setTimeout(() => {
      const row = document.querySelector(`.crow[data-cap="${i}"]`);
      if (!row) return;
      let box = row.parentElement;
      while (box && !(box.scrollHeight > box.clientHeight && /auto|scroll/.test(getComputedStyle(box).overflowY))) box = box.parentElement;
      if (box && box !== document.body && box !== document.documentElement) box.scrollTo({ top: box.scrollTop + row.getBoundingClientRect().top - box.getBoundingClientRect().top - (box.clientHeight - row.offsetHeight) / 2, behavior: 'smooth' });
      else row.scrollIntoView({ block: 'center', behavior: 'smooth' });
    }, 120);
  };
  useEffect(() => { setCapModal(null); setSel(-1); }, [projectId, editorVisible]);
  // Desktop: the caption list follows the white playhead, so the highlighted caption is always in view.
  useEffect(() => {
    if ((compactTimeline && !capsSheetOpen) || panel !== 'caps' || ci < 0 || !editorVisible) return;
    const frame = requestAnimationFrame(() => {
      const row = document.querySelector(`.crow[data-cap="${ci}"]`);
      if (!row || row.closest('dialog')) return;
      const a = document.activeElement;
      if (a && a.closest && a.closest('.crow') && a.matches('textarea, input')) return;
      let box = row.parentElement;
      while (box && !(box.scrollHeight > box.clientHeight + 1 && /auto|scroll/.test(getComputedStyle(box).overflowY))) box = box.parentElement;
      if (box && box !== document.body && box !== document.documentElement) {
        const r = row.getBoundingClientRect(), v = box.getBoundingClientRect(), pad = 8;
        if (r.top < v.top + pad) box.scrollTo({ top: box.scrollTop + r.top - v.top - pad, behavior: 'auto' });
        else if (r.bottom > v.bottom - pad) box.scrollTo({ top: box.scrollTop + r.bottom - v.bottom + pad, behavior: 'auto' });
      } else row.scrollIntoView({ block: 'nearest', behavior: 'auto' });
    });
    return () => cancelAnimationFrame(frame);
  }, [ci, panel, compactTimeline, editorVisible, capsSheetOpen]);
  useEffect(() => { if (playing && sel >= 0 && ci !== sel) setSel(-1); }, [ci, playing]); // eslint-disable-line react-hooks/exhaustive-deps
  // Desktop: a light click on a caption block turns it blue and brings its row into view in the caption editor.
  useEffect(() => {
    if ((compactTimeline && !capsSheetOpen) || sel < 0 || panel !== 'caps' || !editorVisible) return;
    const a = document.activeElement;
    if (a && a.closest && a.closest('.crow') && a.matches('textarea, input')) return;
    const frame = requestAnimationFrame(() => {
      const row = document.querySelector(`.crow[data-cap="${sel}"]`);
      if (!row || row.closest('dialog')) return;
      let box = row.parentElement;
      while (box && !(box.scrollHeight > box.clientHeight + 1 && /auto|scroll/.test(getComputedStyle(box).overflowY))) box = box.parentElement;
      if (box && box !== document.body && box !== document.documentElement) box.scrollTo({ top: box.scrollTop + row.getBoundingClientRect().top - box.getBoundingClientRect().top - (box.clientHeight - row.offsetHeight) / 2, behavior: 'smooth' });
      else row.scrollIntoView({ block: 'center', behavior: 'smooth' });
    });
    return () => cancelAnimationFrame(frame);
  }, [sel, panel, compactTimeline, editorVisible, capsSheetOpen]);
  const [wordPopup, setWordPopup] = useState(false);
  const [stylePopup, setStylePopup] = useState(false);
  const styleDialog = useRef(null);
  useEffect(() => { if (stylePopup) styleDialog.current?.showModal(); }, [stylePopup]);
  useEffect(() => { setStylePopup(false); }, [projectId, editorVisible]);
  const wordTrigger = useRef(null);
  const wordDialog = useRef(null);
  useEffect(() => {
    const media = window.matchMedia('(max-width: 900px)');
    const sync = () => { setCompactTimeline(media.matches); };
    sync(); media.addEventListener('change', sync);
    return () => media.removeEventListener('change', sync);
  }, []);
  useEffect(() => { setWordPopup(false); }, [projectId, editorVisible]);
  useEffect(() => {
    if (!wordPopup) return;
    wordDialog.current?.showModal();
    return () => { if (wordDialog.current?.open) wordDialog.current.close(); };
  }, [wordPopup]);
  const closeWordPopup = async () => { if (await ask("Close word editing? Any unsaved changes will be discarded.", "Close editor")) setWordPopup(false); };
  const closeStylePopup = async () => { if (await ask("Close style timeline? Any unsaved changes will be discarded.", "Close editor")) setStylePopup(false); };
  const addAtPlayhead = async () => {
    const n = addAt(capsRef.current, t, dur);
    if (n === capsRef.current) { toast('Choose a free gap of at least 0.2 seconds.', 'warning'); }
    else if (await ask(`Add a new caption at ${t.toFixed(2)} seconds? A placeholder “New text” will be inserted into the free gap. You can edit it afterward.`, "Add caption")) { commit(n); setSel(n.findIndex(c => c.start === t)); notifySuccess('Caption added successfully.'); }
  };
  const selectCap = (i) => { setSel(i); if (capsRef.current[i]) seek(capsRef.current[i].start); };
  const playCap = i => { const c = capsRef.current[i], v = vref.current; if (!c || !v || c.end <= c.start) return; if (clipIndex === i && !v.paused) { v.pause(); return; } setSel(i); seek(c.start); setClipIndex(i); segmentEnd.current = Math.min(c.end, Number.isFinite(v.duration) ? v.duration : c.end); v.play().catch(e => { segmentEnd.current = null; setClipIndex(null); setErr(friendlyError(e)); }); };
  const onText = (i, v) => commit(capsRef.current.map((c, j) => (j === i ? setText(c, v) : c)), 't' + i, i);
  const onTime = (i, s, e) => {
    const current = capsRef.current;
    const next = current[i] ? setTimes(current, i, s, e, dur || Infinity) : current;
    if (next === current) { toast('Invalid or overlapping caption timing. Nothing was changed.', 'error'); return; }
    commit(next, 'time' + i, i); toast('Caption timing updated.');
  };
  const onSplit = async (i) => { if (await ask("Split this caption into two captions?", "Split")) { const next = splitCap(capsRef.current, i); if (next !== capsRef.current) { commit(next); notifySuccess("Caption split successfully."); } else toast("Cannot split this caption.", "error"); } };
  const onMerge = async (i) => { if (await ask("Merge this caption with the next caption?", "Merge")) { const next = mergeNext(capsRef.current, i); if (next !== capsRef.current) { commit(next); notifySuccess("Captions merged successfully."); } else toast("Cannot merge this caption.", "error"); } };
  const onDel = async (i) => { if (!(await ask("Remove this caption? You can undo this edit.", "Remove"))) return; commit(removeCap(capsRef.current, i)); setSel(-1); notifySuccess("Caption deleted."); };
  const onAdd = async (i) => {
    const next = addAfter(capsRef.current, i, dur || Infinity);
    if (next === capsRef.current) { toast('No free gap here. Leave at least 0.2 seconds, then retry.', 'warning'); } else if (await ask("Insert a new caption after this one?", "Add caption")) { commit(next); setSel(i + 1); notifySuccess("Caption added successfully."); }
  };
  const tlBase = useRef({ g: '', s: 0, e: 0 });
  const onTl = (i, mode, d, g) => {
    const c = capsRef.current[i]; if (!c) return;
    const D = dur || Infinity;
    if (tlBase.current.g !== g) tlBase.current = { g, s: c.start, e: c.end }; // values at the start of this drag
    const b = tlBase.current;
    const next = mode === 'm' ? moveCap(capsRef.current, i, b.s + d, D) : mode === 'l' ? setTimes(capsRef.current, i, b.s + d, b.e, D) : setTimes(capsRef.current, i, b.s, b.e + d, D);
    commit(next, g, i);
  };

  // ---------------- drag / resize the caption on the video ----------------
  const trackDrag = (e, onMove) => {
    e.preventDefault(); e.stopPropagation(); setDrag(true);
    const up = () => { setDrag(false); window.removeEventListener('pointermove', onMove); window.removeEventListener('pointerup', up); window.removeEventListener('pointercancel', up); };
    window.addEventListener('pointermove', onMove); window.addEventListener('pointerup', up); window.addEventListener('pointercancel', up);
  };
  const startMove = (e) => {
    if (!box.current) return;
    const r = box.current.getBoundingClientRect(), s = { px: e.clientX, py: e.clientY, ...pos };
    trackDrag(e, (m) => setPos(p => ({ ...p, x: Math.min(100, Math.max(0, s.x + ((m.clientX - s.px) / r.width) * 100)), y: Math.min(100, Math.max(0, s.y + ((m.clientY - s.py) / r.height) * 100)) })));
  };
  const startResize = (e) => {
    const s = { px: e.clientX, sc: scale };
    trackDrag(e, (m) => setScale(Math.round(Math.min(250, Math.max(30, s.sc + (m.clientX - s.px) * 0.6)))));
  };

  // Drag either side of the caption box (mouse or finger); words wrap inside it.
  const startBox = side => e => {
    if (!box.current || (e.pointerType === 'mouse' && e.button !== 0)) return;
    const r = box.current.getBoundingClientRect();
    const s = { px: e.clientX, py: e.clientY, w: hereWidth }, a = (pos.r || 0) * Math.PI / 180;
    trackDrag(e, m => setHereWidth(Math.round(Math.min(100, Math.max(0, s.w + side * ((m.clientX - s.px) * Math.cos(a) + (m.clientY - s.py) * Math.sin(a)) / r.width * 200)))));
  };

  const cur = caps[ci];
  const dev = captionLang === 'hi' || caps.some(c => c.words.some(w => /[\u0900-\u097f]/.test(w.t)));
  const liveStyle = styleAt(st, pos, t); const liveScale = scale * (liveStyle.rangeSize || 100) / 100;
  const fname = dev && !FONTS[liveStyle.font].dev ? 'Hind' : liveStyle.font;
  const F = FONTS[fname];
  const fs = vh * 0.06 * (liveScale / 100);
  const hl = liveStyle.c2.toLowerCase() !== liveStyle.c1.toLowerCase();
  const ai = cur ? cur.words.findIndex(w => t >= w.s && t < w.e) : -1;
  const revealed = cur ? cur.words.filter(w => t >= w.s).length : 0;
  const shown = cur ? (liveStyle.anim === 'reveal' ? cur.words.slice(0, revealed) : cur.words) : [];
  const upd = (k, v) => setSt((s) => ({ ...s, [k]: v }));
  // Picking a caption style replaces custom font/colour/motion tweaks, so ask first (Undo also restores them).
  const pickStyle = async (s) => {
    const base = STYLES.find(x => x.id === st.id);
    const customised = !!base && JSON.stringify(base) !== JSON.stringify(st);
    if (customised && !(await ask(`Applying “${s.name}” will replace the custom font, colours, motion and other style changes you made. You can bring them back with Undo.`, 'Apply style'))) return;
    setSt(s);
    toast(`Style applied: ${s.name}`);
  };
  const out = outSize(frame, quality, vdims.w, vdims.h);
  const [fontRevision, setFontRevision] = useState(0);
  const fontKey = JSON.stringify([...new Set([...wordFonts(caps, fname), ...rangeFonts(pos)])]);
  useEffect(() => { let alive = true; ensureFonts(JSON.parse(fontKey)).then(() => { if (alive) setFontRevision(n => n + 1); }); return () => { alive = false; }; }, [fontKey]);
  const measure = useMemo(() => typeof document === 'undefined' ? null : makeMeasure(), []);
  const layout = useMemo(() => cur && measure ? captionLayout(shown, { ...liveStyle, boxW: widthAt(pos, t) }, fname, F.w, out.W, out.H, liveScale, measure) : null, [cur, revealed, liveStyle, pos, t, fname, F.w, out.W, out.H, liveScale, measure, fontRevision]);
  const setCaptionWidth = (indices, w) => commit(caps.map((c, i) => indices.includes(i) ? { ...c, words: c.words.map(v => ({ ...v, style: { ...v.style, boxW: w } })) } : c), 'width' + indices.join('-'));
  // The width in force on screen: this caption's own, else the timeline range, else the video-wide one.
  const ownWidth = cur?.words.find(v => Number.isFinite(v.style?.boxW))?.style.boxW;
  const hereWidth = ownWidth ?? widthAt(pos, t);
  const setHereWidth = w => {
    if (ownWidth != null) setCaptionWidth([ci], w);
    else if ((pos.ranges || []).some(r => Number.isFinite(r.w) && t >= r.start && t < r.end)) setPos(p => ({ ...p, ranges: p.ranges.map(r => Number.isFinite(r.w) && t >= r.start && t < r.end ? { ...r, w } : r) }));
    else setPos(p => ({ ...p, w }));
  };
  const startRotate = e => {
    const b = e.currentTarget.parentElement.getBoundingClientRect(), cx = b.left + b.width / 2, cy = b.top + b.height / 2;
    trackDrag(e, m => { const deg = Math.round(Math.atan2(m.clientY - cy, m.clientX - cx) * 180 / Math.PI + 90); const d = ((deg % 360) + 360) % 360; setPos(p => ({ ...p, r: d })); });
  };
  const capWidth = { setCaps: setCaptionWidth, w: pos.w ?? 75, setW: w => setPos(p => ({ ...p, w })), ratio: .06 * liveScale / 100 * out.H / out.W };
  const displayScale = vh / out.H;
  const motion = captionMotion(liveStyle.anim, cur ? t - cur.start : 0);


  const header = (
    <header className={"top" + (editorVisible ? " editor-top" : "") + (!editorVisible && uploadBar ? " has-upload" : "") + (!editorVisible ? " cf-public-top" : "")}>
      <span className="brand"><i className="logo" />CaptionFrog</span>
      {editorVisible && <div className="nav-preview-controls"><select className="nav-frame" aria-label="Video frame" title="Video frame" value={frameId} onChange={e => setFrameId(e.target.value)}>{FRAMES.map(f => <option key={f.id} value={f.id}>{f.name}</option>)}</select><button className="btn ghost sm" title="Rotate video 90°" aria-label={`Rotate video 90 degrees (now ${rotate})`} disabled={!!busy} onClick={rotateVideo}><HeaderIcon name="rotate" /></button><button className="btn ghost sm" title={largePreview ? "Compact preview" : "Large preview"} aria-label={largePreview ? "Compact preview" : "Large preview"} aria-pressed={largePreview} onClick={() => setLargePreview(v => !v)}><HeaderIcon name={largePreview ? "minimize" : "expand"} /></button><button className="btn ghost sm mobile-preview-toggle" title={previewHidden ? "Show video" : "Hide video"} aria-label={previewHidden ? "Show video" : "Hide video"} aria-expanded={!previewHidden} onClick={() => setPreviewHidden(v => !v)}><HeaderIcon name={previewHidden ? "eye" : "eyeOff"} /></button></div>}
      <div className="row tight top-actions">
        <ThemeToggle /><button className="btn ghost sm feedback-trigger" onClick={() => { openFeedback(editorVisible ? 'editor' : 'home'); }}>Feedback</button>
        {editorVisible && <>


          <button className="btn ghost sm cf-editor-feedback" title="Feedback" aria-label="Feedback" onClick={() => openFeedback("editor")}><HeaderIcon name="feedback" /></button>
          <button className="btn ghost sm header-new" disabled={!!busy} onClick={browseVideo}>+ New video</button>
          <button className="btn ghost sm header-desktop" disabled={!caps.length || !!busy} onClick={() => save(new Blob([toSRT(caps)], { type: 'text/plain;charset=utf-8' }), 'captions.srt')}><HeaderIcon name="download" className="cf-ic" />SRT</button>
          <button className="btn sm" disabled={!file || (!!busy && !exporting)} onClick={() => { if (!exporting) setExportError(''); setExportOpen(true); }}><HeaderIcon name="upload" className="cf-ic" />Export</button>
        </>}
        {editorVisible && <div className="header-menu-wrap" ref={headerMenuRef}>
          <button type="button" className="btn ghost sm header-menu-toggle" aria-label={headerMenu ? 'Close more options' : 'Open more options'} aria-expanded={headerMenu} aria-controls="header-more-options" onClick={() => setHeaderMenu(v => !v)}>
            <HeaderIcon name={headerMenu ? 'close' : 'menu'} />
          </button>
          {headerMenu && <div className="header-menu" id="header-more-options">
            <div className="header-menu-title">More options</div><div className="menu-theme"><ThemeToggle showLabel /></div><button type="button" disabled={!!busy} onClick={browseVideo}><HeaderIcon name="video" />New video</button>
            <button type="button" onClick={showTools}><HeaderIcon name="download" />All tools</button>
            {editorVisible && <>
              <button type="button" onClick={() => { openFeedback('editor'); setHeaderMenu(false); }}><HeaderIcon name="feedback" />Feedback</button><button type="button" disabled={!!busy} onClick={() => { setCapsSheet(true); setPanel('projects'); refreshProjects(); setHeaderMenu(false); }}><HeaderIcon name="folder" />My Projects</button><button type="button" disabled={!!busy} onClick={resetEditing}><HeaderIcon name="undo" />Reset current editing</button><button type="button" disabled={!hist.past.length} onClick={() => { undo(); toast('Undo done', 'info'); setHeaderMenu(false); }}><HeaderIcon name="undo" />Undo</button>
              <button type="button" disabled={!hist.future.length} onClick={() => { redo(); toast('Redo done', 'info'); setHeaderMenu(false); }}><HeaderIcon name="redo" />Redo</button>
              {note && <button type="button" onClick={() => { setNoteOpen(true); setHeaderMenu(false); }}><HeaderIcon name="feedback" />Last caption message</button>}
              {err && <button type="button" onClick={() => { setErrorOpen(true); setHeaderMenu(false); }}><HeaderIcon name="alert" />Last error</button>}
              {reviewWarnings.length > 0 && <button type="button" onClick={() => { setWarningOpen(true); setHeaderMenu(false); }}><HeaderIcon name="alert" />Timing review ({reviewWarnings.length})</button>}
              <div className="header-menu-divider" />
              <button type="button" disabled={!caps.length || !!busy} onClick={() => { save(new Blob([toSRT(caps)], { type: 'text/plain;charset=utf-8' }), 'captions.srt'); setHeaderMenu(false); }}><HeaderIcon name="download" />Download SRT</button>
            </>}
          </div>}
        </div>}
      </div>
      {editorVisible && <div className="cf-editor-nav"><button type="button" className="cf-back" disabled={!!busy} onClick={leaveProject}><HeaderIcon name="home" className="cf-ic" />Home</button><button type="button" className="cf-reset" disabled={!!busy} onClick={resetEditing}>Reset</button><div className="cf-mobile-global" role="group" aria-label="Project history"><button type="button" className="ib" disabled={!hist.past.length} onClick={undo} title="Undo project edit" aria-label="Undo project edit"><HeaderIcon name="undo" /></button><button type="button" className="ib" disabled={!hist.future.length} onClick={redo} title="Redo project edit" aria-label="Redo project edit"><HeaderIcon name="redo" /></button></div><span className="cf-current-file" title={file?.name}>{file?.name}</span><button type="button" className="cf-new" disabled={!!busy} title="New video" aria-label="New video" onClick={browseVideo}><HeaderIcon name="plus" className="cf-ic" />New</button></div>}
      {!editorVisible && <div className="cf-upload-bar" aria-hidden={!uploadBar}><button type="button" className="cf-upload-bar-btn" tabIndex={uploadBar ? 0 : -1} disabled={!!busy} onClick={browseVideo}>+ Upload video</button></div>}
      <input ref={newInput} type="file" accept="video/*,.mp4,.mov,.m4v,.webm,.mkv,.3gp" hidden onChange={e => { const f = e.target.files[0]; e.target.value = ''; const choice = homePick.current; homePick.current = null; selectVideo(f, choice); }} />
      {!editorVisible && <PublicNav current="/" />}</header>
  );
  const cachedExport = exportResult && exportResult.file === file && exportResult.signature === exportSignature ? exportResult : (projectId && savedExport?.projectId === projectId && savedExport.signature === exportSignature ? savedExport : null);
  const previousExport = exportResult?.file === file && exportResult?.blob?.size ? exportResult : (projectId && savedExport?.projectId === projectId && savedExport?.blob?.size ? savedExport : null);
  // A video rendered in this session that the user has not downloaded yet -> "Download now". Once downloaded (or when it is an older export) -> "Previous download".
  const pendingExport = exportResult?.file === file && exportResult?.blob?.size && cachedExport === exportResult && downloadedExport?.blob !== exportResult.blob ? exportResult : null;
  const downloadLabel = previousExport && pendingExport && previousExport.blob === pendingExport.blob ? 'Download now' : 'Previous download';
  const closeExport = () => { setExportOpen(false); };
  // While rendering: keep the screen awake and ask before a reload or close throws the progress away.
  useEffect(() => {
    if (!exporting) return undefined;
    let lock = null, done = false;
    const wake = async () => {
      if (done || document.hidden) return;
      try { const next = await navigator.wakeLock?.request('screen'); if (done) next?.release(); else lock = next; } catch (e) { /* not supported or battery saver */ }
    };
    const onLeave = e => { e.preventDefault(); e.returnValue = ''; };
    wake();
    document.addEventListener('visibilitychange', wake);
    window.addEventListener('beforeunload', onLeave);
    return () => { done = true; lock?.release().catch(() => { }); document.removeEventListener('visibilitychange', wake); window.removeEventListener('beforeunload', onLeave); };
  }, [exporting]);
  // Tell a user who switched tabs/apps that the video is waiting, and warn before leaving with an undownloaded video.
  useEffect(() => {
    if (!pendingExport) return;
    const title = document.title;
    const mark = () => { if (!document.title.startsWith('✅')) document.title = '✅ Video ready · ' + title.replace(/^✅ Video ready · /, ''); };
    const unmark = () => { document.title = title.replace(/^✅ Video ready · /, ''); };
    const onVis = () => { if (document.hidden) mark(); else unmark(); };
    const onLeave = e => { e.preventDefault(); e.returnValue = ''; };
    if (document.hidden) mark();
    document.addEventListener('visibilitychange', onVis);
    window.addEventListener('beforeunload', onLeave);
    return () => { document.removeEventListener('visibilitychange', onVis); window.removeEventListener('beforeunload', onLeave); unmark(); };
  }, [pendingExport]);
  useEffect(() => {
    if (!exportOpen) return;
    const escape = e => { if (e.key === 'Escape') setExportOpen(false); };
    window.addEventListener('keydown', escape);
    return () => window.removeEventListener('keydown', escape);
  }, [exportOpen, exporting]);
  const dialogs = (
    <>
      {uploadHelp && !homeChoice && <div className="modal ux-modal" onClick={() => setUploadHelp('')}><div className="sheet" role="dialog" aria-modal="true" aria-label="Video upload help" onClick={e => e.stopPropagation()}><button type="button" className="x" aria-label="Close" onClick={() => setUploadHelp('')}>×</button><h3>Video upload help</h3><p>{uploadHelp}</p><p>Android: Open Settings → Apps → your browser → Permissions. If Photos and videos or Files is listed, allow access. Then return here.</p><p>iPhone: Open Settings → Apps → your browser. If Photos access is listed, allow access. You can also choose Browse in the file picker.</p><p>If using Instagram or another in-app browser, open this website in Chrome or Safari. Camera and microphone access are not needed for an existing video.</p><button type="button" className="btn wide" disabled={!!busy} onClick={browseVideo}>Try video upload again</button><button type="button" className="btn ghost wide" onClick={() => setUploadHelp('')}>Close</button></div></div>}

      {exportOpen && <div className="modal export-modal">
        <div className="sheet export-sheet" role="dialog" aria-modal="true" aria-label="Export video" onClick={e => e.stopPropagation()}>
          <button type="button" className="x export-close" onClick={closeExport} aria-label="Close export dialog" title="Close export dialog"><HeaderIcon name="close" /></button>
          <h3>{exporting ? 'Exporting video' : cachedExport ? 'Video ready' : 'Export video'}</h3>
          {!exporting && !caps.length && <p className="cft-note" style={{ borderLeft: '3px solid var(--acc)', paddingLeft: 10 }}>There are no captions yet, so this video will export without them.</p>}
          <div className="export-options">{['original', 720, 1080, 2160].map(q => {
            const size = outSize(frame, q, vdims.w, vdims.h);
            return <button type="button" key={q} disabled={exporting} aria-pressed={quality === q} className={'tab' + (quality === q ? ' on' : '')} onClick={() => { setQuality(q); setExportError(''); }}><strong>{q === 'original' ? 'Original' : q === 2160 ? '4K' : `${q}p`}</strong><small>{size.W} × {size.H}</small></button>;
          })}</div>
          <p className="mute">High quality MP4 · CRF 18 · original audio. Higher resolutions take longer.</p>
          {exporting ? <div role="status" aria-live="polite"><p>{busy}</p><div className="bar"><i style={{ width: `${prog * 100}%` }} /></div><p>{Math.min(99, Math.round(prog * 100))}%</p><ExportProgressWarning /><button type="button" className="btn ghost wide" onClick={closeExport}>Continue editing</button><button type="button" className="btn ghost wide export-cancel" disabled={exportCancelling || !exportJob.current} onClick={cancelExport}>{exportCancelling ? "Cancelling…" : "Cancel export"}</button></div> : cachedExport ? <><p role="status">{downloadedExport?.blob === cachedExport.blob ? 'Downloaded. You can download it again anytime without rendering again.' : 'Your video is ready. Tap Download now to save it to your device.'}</p><p className="mute">{cachedExport.name} · {(cachedExport.blob.size / 1048576).toFixed(1)} MB</p><button className="btn wide" onClick={() => downloadExport(cachedExport)}>{downloadedExport?.blob === cachedExport.blob ? 'Download again' : 'Download now'}</button><button className="btn ghost wide" onClick={closeExport}>Back to editing</button></> : <><button className="btn wide" disabled={!!busy || !file} onClick={exportMp4}>Export video</button>{(exportResult || savedExport) && <button className="btn ghost wide" onClick={() => downloadExport(exportResult || savedExport)}>Download previous export</button>}</>}
          {exportError && <p role="alert" className="export-error">{exportError}</p>}
        </div>
      </div>}
      {warningOpen && <div className="modal ux-modal" onClick={() => setWarningOpen(false)}><div className="sheet" role="dialog" aria-modal="true" aria-label="Caption warnings" onClick={e => e.stopPropagation()}><button className="x" onClick={() => setWarningOpen(false)} aria-label="Close">×</button><h3>Caption review</h3><p>Review original timing details and add missing text using the caption editor.</p><ul>{reviewWarnings.map((w, i) => <li key={i}><b>{w.text || '(empty text)'}</b> · {w.reasons.join(', ')} · {w.originalTimestamp?.map(v => Number.isFinite(v) ? v : 'unknown').join(' – ')} s{w.omitted ? ' · Not placed' : ''}</li>)}</ul><div className="review-actions"><button className="btn sm" onClick={() => { setPanel('caps'); setWarningOpen(false); }}>Review captions</button><button className="btn ghost sm" onClick={() => { setPanel('gen'); setWarningOpen(false); }}>Regenerate options</button><button className="btn ghost sm" onClick={() => { setReviewWarnings([]); setWarningOpen(false); }}>Dismiss details</button></div></div></div>}
      {feedbackOpen && <div className="modal ux-modal"><div className={"sheet feedback-form cf-post-export" + (feedbackSource === 'export' ? ' cf-video-ready' : '')} role="dialog" aria-modal="true" aria-label="Feedback and support" onClick={e => e.stopPropagation()}><button type="button" className="x" aria-label="Close" onClick={() => setFeedbackOpen(false)}>×</button>{feedbackSource === 'export' && downloadedExport && <><h3>Your video is ready!</h3><p className="mute">Download requested. Check your browser downloads.</p><button type="button" className="btn wide" onClick={() => save(downloadedExport.blob, downloadedExport.name)}><HeaderIcon name="download" className="cf-ic" />Download again</button></>}<div className="cf-post-grid">{feedbackStatus === 'Thank you! Your feedback has been sent.' ? <p role="status">{feedbackStatus}</p> : <form onSubmit={submitFeedback}><h3>Help us improve</h3><div className="rating-row" role="group" aria-label="Rating">{[1, 2, 3, 4, 5].map(n => <button type="button" key={n} aria-label={`${n} stars`} aria-pressed={rating === n} className={'btn ghost' + (n <= rating ? ' rated' : '')} onClick={() => setRating(n)}>★</button>)}</div><div className="cf-feedback-fields" onKeyDown={e => { if (e.key !== 'Enter' || e.nativeEvent.isComposing) return; e.preventDefault(); const all = [...e.currentTarget.closest('form').querySelectorAll('input, textarea')]; all[all.indexOf(e.target) + 1]?.focus(); }}><input className="capin" aria-label="Name (optional)" placeholder="Name (optional)" autoComplete="name" enterKeyHint="next" maxLength={100} value={feedbackName} onChange={e => setFeedbackName(e.target.value)} /><input className="capin" type="tel" aria-label="Contact (optional)" placeholder="Contact (optional)" autoComplete="tel" enterKeyHint="next" maxLength={40} value={feedbackContact} onChange={e => setFeedbackContact(e.target.value)} /><input className="capin" type="email" aria-label="Email (optional)" placeholder="Email (optional)" autoComplete="email" enterKeyHint="next" maxLength={254} value={feedbackEmail} onChange={e => setFeedbackEmail(e.target.value)} /></div><textarea className="capin" aria-label="Suggestions" rows={2} maxLength={2000} value={feedback} onChange={e => setFeedback(e.target.value)} placeholder="Your suggestions (optional)" /><p className="mute">Optional details are sent to the CaptionFrog team with your feedback. No video or captions are included.</p><button className="btn wide" disabled={!rating || feedbackSending}>{feedbackSending ? 'Sending…' : 'Send feedback'}</button><p role="status">{feedbackStatus}</p></form>}{feedbackSource === 'export' && <DonateCard title="Support CaptionFrog’s development" />}</div><button type="button" className="btn ghost wide" onClick={() => setFeedbackOpen(false)}>{feedbackSource === 'export' ? 'Back to editing' : 'Close'}</button></div></div>}

      <DonateModal open={donate} onClose={() => setDonate(false)} />
    </>
  );

  // ---------------- landing ----------------
  if (restoring) return (
    <>
      {header}
      <div className="cf-import-overlay" role="status" aria-live="polite"><div className="cf-import-card"><span className="cf-spinner" aria-hidden="true" /><h2>Restoring your project</h2><div className="cf-loading-track"><i /></div><p>{busy || 'Opening your editor…'}</p><small>Your video and edits are saved on this device.</small></div></div>
    </>
  );
  if (!editorVisible) return (
    <>
      {header}
      {importName && <div className="cf-import-overlay" role="status" aria-live="polite"><div className="cf-import-card"><span className="cf-spinner" aria-hidden="true" /><h2>Preparing your video</h2><p className="cf-import-name">{importName}</p><div className="cf-loading-track"><i /></div><p>{busy || 'Opening editor…'}</p><small>Please wait. Your video is being prepared locally.</small></div></div>}
      <main className="hero cf-home">
        <nav className="cf-feature-bar" aria-label="Software features"><a href="/features"><svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinejoin="round" aria-hidden="true"><path d="M12 3l2.2 6.8L21 12l-6.8 2.2L12 21l-2.2-6.8L3 12l6.8-2.2z" /></svg> See all features →</a><span>Auto captions</span><span>Hindi + Hinglish</span><span>Word highlight</span><span>{STYLES.length} styles</span><span>MP4 &amp; SRT export</span></nav>
        <section className="cf-intro">
          <div className="cf-copy">
            <span className="cf-kicker">✦ THE FREE CAPTION STUDIO</span>
            <h1>CaptionFrog – <em>Free AI captions.</em></h1>
            <p>CaptionFrog (Caption Frog) is a free AI video caption generator. Create automatic subtitles in Hindi, English and Hinglish, edit every word and export animated captions as MP4 or SRT for Reels and Shorts.</p>
            <div className="cf-tags"><span>Hindi + Hinglish</span><span>Word-level motion</span><span>Free editor</span></div>
            <p>Also free: <a href="/tools" style={{ color: 'inherit' }}>remove noise, get MP3 or change frame</a></p>
            {busy && <p role="status">{busy}</p>}{storageNote && <p role="alert">{storageNote}</p>}
            <div className="drop" onClick={browseVideo} aria-busy={!!importName} onDragOver={(e) => e.preventDefault()} onDrop={(e) => { e.preventDefault(); selectVideo(e.dataTransfer.files[0]); }}>
              <span className="upload-icon" aria-hidden="true">↑</span><b>Drop a video here</b><div className="mute">Drag and drop your video, or browse your files.</div><button type="button" className="upload-cta" disabled={!!busy} onClick={e => { e.stopPropagation(); browseVideo(); }}>+ Upload a video <span aria-hidden="true">↗</span></button>
            </div>
            <details className="cf-upload-guide"><summary>Having trouble uploading? <span>Permission &amp; file help</span></summary><div><p><b>Android:</b> Settings → Apps → your browser → Permissions. Allow Photos and videos or Files if listed.</p><p><b>iPhone:</b> Use Browse or Photos in the file picker. Check browser access in Settings if available.</p><p>Open in Chrome or Safari if an in-app browser blocks selection. Existing videos do not require camera or microphone access.</p><button type="button" className="btn ghost sm" disabled={!!busy} onClick={browseVideo}>Try upload again</button></div></details>
            {file && <button className="btn ghost cf-resume" disabled={!!busy} onClick={showEditor}>Continue current edit →</button>}
          </div>
          <div className="cf-showcase" data-studio-motion={studioMotion ? "play" : "pause"} aria-label="Illustrative animated caption examples">
            <div className="cf-showcase-top"><span>CUSTOM CAPTION STUDIO</span><span>● LIVE STYLE DEMO</span><button type="button" className="cf-studio-motion-toggle" onClick={() => setStudioMotion(v => !v)}>{studioMotion ? "Pause motion" : "Play motion"}</button></div>
            <div className="cf-demo-langs" role="group" aria-label="Caption language demo">{[['hi', 'Hindi'], ['en', 'English'], ['both', 'Hindi + English']].map(([id, label]) => <button key={id} type="button" className={'tab' + (demoLang === id ? ' on' : '')} aria-pressed={demoLang === id} onClick={() => setDemoLang(id)}>{label}</button>)}</div>
            <div className="cf-demo-frame"><div className="cf-orbit" /><div className="cf-demo-phone"><span className="cf-demo-rec">● PREVIEW</span><div className="cf-demo-copy cf-motion-reel"><div key={demoLang} className={'cf-reel-scene cf-scene-live cf-scene-' + demoLang}>{demoLang === 'en' && <><span className="cf-demo-line">Your story.</span><strong>YOUR STYLE.</strong><span className="cf-demo-sub">Every word matters.</span></>}{demoLang === 'hi' && <><span>हर शब्द में</span><strong>अपनी कहानी</strong><span className="cf-demo-sub">Hindi captions</span></>}{demoLang === 'both' && <><strong className="cf-mix-hi">अपनी कहानी</strong><strong className="cf-mix-en">YOUR STORY</strong><span className="cf-demo-sub">Hindi + English captions</span></>}</div></div><span className="cf-frame-label">9:16 · SHORTS / REELS</span></div><div className="cf-float cf-float-a"><svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinejoin="round" aria-hidden="true"><path d="M12 3l2.2 6.8L21 12l-6.8 2.2L12 21l-2.2-6.8L3 12l6.8-2.2z" /></svg> <b>Word pop</b><small>Motion style</small></div><div className="cf-float cf-float-b"><b>अपनी कहानी</b><small>Hindi captions</small></div><div className="cf-float cf-float-c"><b>Make it yours.</b><small>Custom typography</small></div></div>
            <div className="cf-demo-track" aria-hidden="true">{[22, 38, 18, 48, 32, 56, 24, 40, 18, 52, 34, 24, 44, 18, 32, 48, 24, 36].map((h, i) => <i key={i} style={{ height: h, animationDelay: `${i * 85}ms`, "--studio-wave-delay": `${-i * 85}ms` }} />)}</div>
            <div className="cf-showcase-bottom"><span>Word-by-word captions</span><span>STYLE PREVIEW</span></div>
          </div>
        </section>
        <div className="cf-stats" aria-label="Caption studio features">{[[STYLES.length, 'Caption presets', 'Ready-to-edit looks', '✦'], [Object.keys(FONTS).length, 'Font families', 'Expressive typography', 'Aa'], [ANIMS.length - 1, 'Motion effects', 'Bring words to life', '↗'], [STYLE_GROUPS.length, 'Style categories', 'Find your signature', '▦']].map(([count, label, detail, icon], i) => <article key={label} className="cf-stat-card" style={{ animationDelay: `${i * 90}ms` }}><span className="cf-stat-icon" aria-hidden="true">{icon}</span><strong>{count}</strong><span className="cf-stat-label">{label}</span><small>{detail}</small></article>)}</div>
        <section className="cf-library"><span className="cf-kicker">PREMIUM LOOKS · FREE</span><h2>Animated video caption styles.</h2><p>Pick a category to preview. Apply any look from the Style tab after uploading your video.</p>
          <CategoryRow className="style-filters" role="group" aria-label="Premium style categories">{STYLE_GROUPS.map(([id, label]) => <button type="button" key={id} aria-pressed={homeCat === id} className={'tab' + (homeCat === id ? ' on' : '')} onClick={() => { setHomeManualCategory(true); setHomeCat(id); setHomeLimit(48); }}>{label}</button>)}</CategoryRow>
          <div className="cf-library-grid">{STYLES.filter(s => matchesStyleGroup(s, homeCat)).slice(0, homeLimit).map(s => <article key={s.id} className="cf-pick" {...homePickProps({ kind: 'style', style: s, label: s.name, lang: homeCat === 'hindi' ? 'hi' : 'hinglish' })}><div className="cf-library-sample" style={{ fontFamily: `"${s.font}", sans-serif`, fontWeight: FONTS[s.font].w, color: s.c1, textTransform: s.upper ? 'uppercase' : 'none' }}><MotionSample s={s} hindi={homeCat === 'hindi'} /></div><div className="cf-library-label"><strong>{s.name}</strong></div></article>)}</div>
          {(() => { const total = STYLES.filter(s => matchesStyleGroup(s, homeCat)).length; return <div className="cf-home-more"><span>Showing {Math.min(homeLimit, total)} of {total} styles. Every one is also in the editor.</span>{total > homeLimit && <button type="button" className="btn ghost sm" onClick={() => { setHomeManualCategory(true); setHomeLimit(n => n + 48); }}>Show more styles ({total - homeLimit} left)</button>}</div>; })()}</section>
        <section className="local-projects"><div className="cf-section-head"><div><span className="cf-kicker">YOUR WORKSPACE</span><h2>My Projects</h2></div><span className="cf-count">{projects.length} saved</span></div><p className="mute">Up to 5 recent projects are saved on this device. Older videos and exports are removed automatically; caption cache is retained. Large videos may remain session-only.</p>{!projects.length && <div className="cf-empty"><span aria-hidden="true">▱</span><strong>Your next great video starts here.</strong><p>Choose a video above to create your first project.</p></div>}<div className="cf-project-grid">{[...projects].sort((a, b) => b.updated - a.updated).map(p => <div className="local-project" key={p.id}><span className="project-symbol" aria-hidden="true">▣</span><div className="project-info"><strong title={p.name}>{p.name}</strong><small>{(p.size / 1048576).toFixed(1)} MB · {p.hist?.cur?.length || 0} captions</small><small>{formatProjectDate(p.updated)}</small><details><summary>Project ID</summary><code className="project-id">{p.id}</code></details></div><button className="btn sm" disabled={!!busy} onClick={() => resume(p.id)}>Continue</button><button className="btn ghost sm" disabled={!!busy} onClick={() => removeProject(p.id)}>Delete</button></div>)}</div></section>
        <section className="cf-fonts" aria-labelledby="cf-fonts-title"><span className="cf-kicker">TYPOGRAPHY LIBRARY</span><h2 id="cf-fonts-title">{Object.keys(FONTS).length} caption fonts, free to use.</h2><p>Serif, script, condensed, rounded, retro and Hindi fonts for every mood. Every font works in the editor and in the exported video.</p>
          <div className="style-filters" role="group" aria-label="Font type">{[['all', 'All fonts'], ['latin', 'English'], ['hindi', 'Hindi'], ['mix', 'Hindi + Hinglish mix']].map(([id, label]) => <button type="button" key={id} aria-pressed={fontKind === id} className={'tab' + (fontKind === id ? ' on' : '')} onClick={() => { setHomeManualFont(true); setFontKind(id); }}>{label} ({Object.values(FONTS).filter(f => id === 'all' || (id === 'latin' ? !f.dev : f.dev)).length})</button>)}</div>
          <div className="cf-font-wall">{Object.entries(FONTS).filter(([, f]) => fontKind === 'all' || (fontKind === 'latin' ? !f.dev : f.dev)).map(([name, f], i) => { const hues = ['#FFD166', '#FF7A59', '#7CFF6B', '#77E8FF', '#F6A8C8', '#C4B5FD', '#FFFFFF', '#FF4D6D', '#FFB020', '#5CF2B0']; const c = hues[i % hues.length]; const hi = f.dev && fontKind === 'hindi'; const mx = f.dev && fontKind !== 'hindi' && fontKind !== 'latin'; return <article key={name} className="cf-pick" style={{ '--fc': c }} {...homePickProps({ kind: 'font', font: name, label: name, color: c, lang: hi ? 'hi' : 'hinglish' })}><div className="cf-font-sample cf-auto-font-sample" style={{ '--cf-font-delay': `${-(i % 8) * .32}s`, fontFamily: `"${name}", sans-serif`, fontWeight: f.w }}>{hi || mx ? '\u0905\u092a\u0928\u0940 ' : 'Every '}<b>{hi ? '\u0915\u0939\u093e\u0928\u0940' : mx ? 'Story' : 'word'}</b></div><small>{name}</small>{f.dev && <span className="cf-font-tag">{mx ? 'Hindi + Hinglish' : 'Hindi'}</span>}</article>; })}</div>
        </section>
        <section className="cf-library"><span className="cf-kicker">THE CAPTION COLLECTION</span><h2>Find your signature style.</h2><p>Explore {STYLES.length} editable presets across {STYLE_GROUPS.length} collections. Tap a collection to see every style in it, pick your favourite, then upload your video. Categories can overlap.</p><div className="cf-library-grid">{STYLE_GROUPS.map(([id, label]) => { const list = STYLES.filter(s => matchesStyleGroup(s, id)); const s = list.find(s => s.group === id) || list[0]; return <article key={id} className="cf-pick" {...catPickProps({ id, label, list })}><div className="cf-library-sample" style={{ fontFamily: `"${s.font}", sans-serif`, fontWeight: FONTS[s.font].w, color: s.c1 }}><MotionSample s={s} hindi={id === 'hindi'} period /></div><div className="cf-library-label"><strong>{label}</strong><span>{list.length} styles · Browse</span></div></article>; })}</div></section>
        <section className="cf-workflow"><span className="cf-kicker">FROM VIDEO TO READY-TO-SHARE</span><h2>How to add captions to a video.</h2><div>{[['01', 'Choose your look', 'Browse a caption collection or a font on this page, tap a style you love, then upload your video. It opens in the editor with that look already applied. Prefer to start from your video? Upload first and pick a style in the Style tab.'], ['02', 'Create and customize', 'Generate captions in Hindi, English or Hinglish, translate them, then fine-tune every word, timing, colour, font and motion.'], ['03', 'Export and share', 'Download an MP4 with captions burned in, or an SRT file. Pick a frame made for Reels, Shorts and other platforms.']].map(([n, t, d]) => <article key={n}><span>{n}</span><h3>{t}</h3><p>{d}</p></article>)}</div><button type="button" className="upload-cta" disabled={!!busy} onClick={e => { e.stopPropagation(); browseVideo(); }}>Start creating →</button></section>
        <section className="cf-benefits"><span className="cf-kicker">MORE THAN AUTO CAPTIONS</span><h2>Why choose CaptionFrog?</h2><p>CaptionFrog is a free online video caption editor for creators. Customize subtitle timing, translate captions and prepare videos for social media.</p><div className="cf-benefit-grid">{[['01', 'Make every word yours', 'Edit individual words, timing, colours, outlines and motion.'], ['02', 'Speak your audience’s language', 'Generate original, Hinglish and translated captions.'], ['03', 'Create once, share anywhere', 'Export MP4 or SRT and choose a frame for your platform.'], ['04', 'Pick up where you left off', 'Resume locally saved projects on the same browser and device.'], ['05', 'Find your signature look', 'Choose from expressive typography, animated presets and dedicated Hindi caption styles.'], ['06', 'Free to create', 'Use the free editor and optionally support its development.']].map(([n, t, d]) => <article key={n}><div className="cf-benefit-icon" aria-hidden="true">{["✦", "文", "↗", "▣", "Aa", "♡"][Number(n) - 1]}</div><span className="cf-benefit-number">{n}</span><h3>{t}</h3><p>{d}</p></article>)}</div></section>
        <DonateCard />
        <footer aria-label="CaptionFrog information" className="cf-section-head"><a href="/about">About CaptionFrog</a><a href="/features">Caption generator features</a></footer>
      </main>
      <ToastHost />{dialogs}{confirmation}{catModal && <StyleCategoryModal category={{ id: catModal.id, label: catModal.label, styles: catModal.list, hindi: catModal.id === 'hindi' }} onClose={() => setCatModal(null)} onPick={st => { const cat = catModal; chooseHome({ kind: 'style', style: st, label: st.name, lang: cat.id === 'hindi' ? 'hi' : 'hinglish' }); }} />}{homeChoice && <UploadPrompt choice={homeChoice} busy={busy} error={uploadHelp} onCancel={() => { homePick.current = null; setUploadHelp(''); setHomeChoice(null); }} onUpload={() => openPicker(homeChoice)} />}{success && !wordPopup && !stylePopup && <div className="cf-action-success" role="status" aria-live="polite">✓ {success}</div>}
    </>
  );

  const SHEET_TITLES = { caps: 'Captions', style: 'Style', frame: 'Frame', projects: 'My Projects' };
  const sheetPanel = compactTimeline && !!SHEET_TITLES[panel] && (panel !== 'caps' || caps.length > 0);
  const sheetOpen = sheetPanel && capsSheet && editorVisible;
  const capsSec = (
    <>
      {caps.length ? (
        <>
          <div className="row tight"><button className="btn ghost sm" onClick={() => onAdd(-1)}>+ Add at start</button><span className="mute">{caps.length} captions · edit text, times, split or merge</span></div>
          <div className="cf-hl-legend" aria-label="Highlight colours"><span><i className="dot play" />Orange: playing now (white line)</span><span><i className="dot pick" />Blue: selected by you</span>{sel >= 0 && <button type="button" className="btn ghost sm" onClick={() => setSel(-1)}>Clear blue</button>}</div>
          {liveIssues.some(items => items.length) && <div className="live-review review-summary" role="status"><strong className="review-heading"><span aria-hidden="true">⚠</span> {liveIssues.filter(items => items.length).length} captions need timing review</strong><div>Check the highlighted captions below. Edit their times to resolve the warnings.</div></div>}
          {caps.map((c, i) => (
            <CapRow key={i} cap={c} i={i} issues={liveIssues[i]} activeWord={i === ci ? activeWord : -1} active={i === ci} picked={i === sel} isLast={i === caps.length - 1}
              clipPlaying={playing && clipIndex === i} onSelect={selectCap} onPlay={playCap} onText={onText} onTime={onTime} onSplit={onSplit} onMerge={onMerge} onDel={onDel} onAdd={onAdd} onLock={async i => { const locked = !!capsRef.current[i]?.locked; if (!(await ask(locked ? 'Unlock this caption? It can be replaced the next time you regenerate captions.' : 'Lock this caption? Regenerating captions will keep its text and timing.', locked ? 'Unlock' : 'Lock'))) return; commit(capsRef.current.map((c, j) => j === i ? { ...c, locked: !c.locked } : c)); toast(locked ? 'Caption unlocked.' : 'Caption locked.'); }} onUndo={() => { if (rowAvailable(i, false)) { rowStep(i, false); toast('Undo done.', 'info'); } }} onRedo={() => { if (rowAvailable(i, true)) { rowStep(i, true); toast('Redo done.', 'info'); } }} canUndo={rowAvailable(i, false)} canRedo={rowAvailable(i, true)} />
          ))}
        </>
      ) : <p className="mute">Generate captions first, then edit them here.</p>}
    </>
  );
  const stylesSec = (
    <>
      <div id="style-presets" className="style-heading"><b>Caption studio</b><span className="mute">{STYLES.length} free looks</span></div>
      <div className="style-tool-anchor"><div className="style-tools"><input id="style-sample" aria-label="Try your own sample text" title="Try your own sample text" className="capin" value={sample} maxLength={60} onChange={e => setSample(e.target.value)} />
        <button type="button" className="ib style-search-toggle" aria-label="Search styles" aria-expanded={styleSearchOpen} aria-controls="style-search-field" onClick={() => setStyleSearchOpen(v => !v)}><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true"><circle cx="10.5" cy="10.5" r="6.5" /><path d="m16 16 5 5" /></svg>{styleSearch && <span className="search-active-dot" />}</button></div>
        <div className={'style-search-wrap' + (styleSearchOpen ? ' is-open' : '')}><input id="style-search-field" className="capin style-search" aria-label="Search styles" placeholder="Search style or font…" value={styleSearch} onChange={e => setStyleSearch(e.target.value)} onKeyDown={e => { if (e.key === "Escape" || e.key === "Enter") setStyleSearchOpen(false); }} />{styleSearch && <button type="button" className="ib" aria-label="Clear style search" onClick={() => setStyleSearch('')}>×</button>}<button type="button" className="ib style-search-done" aria-label="Close search" onClick={() => setStyleSearchOpen(false)}><HeaderIcon name="close" /></button></div></div>
      <div className="editor-category-wrap"><CategoryRow rowRef={categoryListRef} className="style-filters" aria-label="Caption style categories">{[['all', 'All'], ...STYLE_GROUPS].map(([id, label]) => <button key={id} className={'tab' + (styleGroup === id ? ' on' : '')} onClick={() => setStyleGroup(id)}>{label}</button>)}</CategoryRow><div className="editor-category-scroll"><button type="button" className="tab" aria-label="Scroll categories left" onClick={() => scrollStyleCategories(-1)}>←</button><button type="button" className="tab" aria-label="Scroll categories right" onClick={() => scrollStyleCategories(1)}>→</button></div></div>
      <p className="preset-help">Tap a style to apply it; preview motion below. Select a look to apply it to your video.</p><div className="grid style-grid">
        {styleList.slice(0, styleCount).map((s) => (
          <button key={s.id} className={'sty' + (st.id === s.id ? ' on' : '')} onClick={() => pickStyle(s)} aria-label={s.name} aria-pressed={st.id === s.id}
            style={{
              fontFamily: `'${s.font}', sans-serif`, fontWeight: FONTS[s.font].w, textTransform: s.upper ? 'uppercase' : 'none', fontSize: 17, color: s.c1,
              background: 'var(--card)', borderRadius: 12, WebkitTextStroke: s.sw ? `${s.sw * 12}px ${s.stroke}` : 0, paintOrder: 'stroke fill',
              textShadow: s.glow ? `0 0 8px ${s.c2}` : 'none'
            }}>
            <span className="preset-stage"><span className="preset-sample"><CaptionStylePreview s={s} sample={s.group === 'hindi' && sample === 'Make every word count' ? 'अपनी कहानी खुद लिखो' : sample.trim() || 'Make every word count'} /></span></span><small className="preset-name">{s.name}</small><span className="preset-meta">{s.font} · {ANIMS.find(([id]) => id === s.anim)?.[1]}</span>
          </button>
        ))}
      </div>
      {styleCount < styleList.length && <div ref={styleMore} className="cf-list-end" aria-hidden="true" />}
      {!styleList.length && <p className="mute">No styles match your search.</p>}
    </>
  );
  const fontsSec = (
    <>
      <div id="style-fonts" className="lbl">Font {dev && <span>· Hindi uses a Devanagari-compatible font</span>}</div>
      <div className="cf-font-count">{Object.keys(FONTS).length} fonts · {Object.values(FONTS).filter(i => i.dev).length} with Hindi support</div>
      <input id="font-search-field" type="search" className="capin font-search" aria-label="Search fonts" placeholder="Search fonts…" autoComplete="off" value={fontSearch} onChange={e => setFontSearch(e.target.value)} onKeyDown={e => { if (e.key === 'Escape') setFontSearch(''); }} />
      {!Object.keys(FONTS).some(f => f.toLowerCase().includes(fontSearch.trim().toLowerCase())) && <p className="mute">No fonts match “{fontSearch.trim()}”.</p>}
      <div className="font-picker" role="group" aria-label="Caption font">
        {Object.entries(FONTS).filter(([f]) => f.toLowerCase().includes(fontSearch.trim().toLowerCase())).map(([f, info]) => {
          const unavailable = dev && !info.dev;
          return <button type="button" key={f} disabled={unavailable} aria-pressed={fname === f} className={'font-choice ' + (fname === f ? 'on' : '')} onClick={() => { upd('font', f); toast(`Font changed: ${f}`); }}>
            <span className="font-demo" style={{ fontFamily: `"${f}", sans-serif`, fontWeight: info.w }}>{info.dev && dev ? 'नमस्ते' : 'Aa 123'}</span>
            <small>{f}</small>{unavailable && <span className="font-note">Latin only</span>}
          </button>;
        })}
      </div>
    </>
  );
  const motionSec = (
    <>
      <div className="gallery-heading"><div className="lbl">Animation</div><button type="button" className="gallery-pause" aria-pressed={motionPaused} onClick={() => setMotionPaused(v => !v)}>{motionPaused ? 'Play previews' : 'Pause previews'}</button></div>
      {isPremium(st.graphicAnim || st.anim) && <p className="mute">Change animation without replacing the graphic design.</p>}
      <div id="style-motion" ref={motionGallery} className={'motion-picker live-motion ' + (motionVisible && !motionPaused ? 'is-playing' : '')}>{ANIMS.filter(([v]) => !isPremium(v)).map(([v, n]) => <button type="button" key={v} aria-pressed={st.anim === v} className={'motion-choice ' + (st.anim === v ? 'on' : '')} onClick={() => { setSt(prev => ({ ...prev, graphicAnim: prev.graphicAnim || (isPremium(prev.anim) ? prev.anim : undefined), anim: v })); setMotionReplay(k => k + 1); toast(`Animation changed: ${n}`); }}><span className="motion-stage" aria-hidden="true">{isPremium(v) ? <CaptionStylePreview s={STYLES.find(s => s.anim === v)} /> : <span className={'mm mm-' + v} key={st.anim === v ? motionReplay : 0}><span className="mw mw-a">Make</span><span className="mw mw-b">POP</span></span>}</span><small>{n}</small></button>)}</div>
      <div className="cf-motion-look cf-style-panel"><div className="lbl">{isPremium(st.graphicAnim || st.anim) ? 'Motion graphic · colours & emoji' : 'Emoji sticker'}</div><MotionLook value={st} animId={isPremium(st.graphicAnim || st.anim) ? (st.graphicAnim || st.anim) : null} highlight={st.c2} onPatch={o => setSt(prev => ({ ...prev, ...o }))} /></div>
    </>
  );
  const adjustSec = (
    <>
      <div id="style-controls" className="lbl">Text size {scale}%</div>
      <input type="range" min="30" max="250" value={scale} onChange={(e) => setScale(+e.target.value)} />
      <div className="lbl">Outline {Math.round(st.sw * 100)}%</div>
      <input type="range" min="0" max="30" value={Math.round(st.sw * 100)} onChange={(e) => upd('sw', +e.target.value / 100)} />
      <label className="lbl" htmlFor="caption-shadow">Text shadow {Math.round((st.shadow ?? 0) * 100)}%</label><input id="caption-shadow" type="range" min="0" max="30" value={Math.round((st.shadow ?? 0) * 100)} onChange={e => upd('shadow', +e.target.value / 100)} />
      <label className="lbl" htmlFor="caption-glow">Glow strength {st.glowStrength ?? 100}%</label><input id="caption-glow" type="range" min="0" max="100" value={st.glowStrength ?? 100} onChange={e => setSt(prev => ({ ...prev, glow: +e.target.value > 0, glowStrength: +e.target.value }))} />
      <label className="lbl" htmlFor="caption-spacing">Letter spacing {st.spacing ?? 0}%</label><input id="caption-spacing" type="range" min="-100" max="100" value={st.spacing ?? 0} onChange={e => upd('spacing', +e.target.value)} />
      <label className="lbl" htmlFor="caption-word-gap">Word spacing {(st.wordGap ?? 100) - 100}%</label><input id="caption-word-gap" type="range" min="-100" max="100" step="5" value={(st.wordGap ?? 100) - 100} onChange={e => upd('wordGap', 100 + +e.target.value)} />
      <label className="lbl" htmlFor="caption-line-gap">Line spacing {(st.lineGap ?? 100) - 100}%</label><input id="caption-line-gap" type="range" min="-100" max="100" step="5" value={(st.lineGap ?? 100) - 100} onChange={e => upd('lineGap', 100 + +e.target.value)} />
      <div className="lbl">Position X / Y (%) — or drag the caption on the video</div>
      <label className="cf-boxw">Rotate: {pos.r || 0}°<input type="range" min="0" max="360" value={pos.r === 360 ? 360 : ((pos.r || 0) % 360 + 360) % 360} onChange={e => { const r = +e.target.value; setPos(p => ({ ...p, r })); }} /></label>
      <div className="cf-boxw" role="group" aria-label="Caption width"><span className="lbl">Caption width {pos.w ?? 75}%</span><input aria-label="Caption width percentage" type="range" min="0" max="100" value={pos.w ?? 75} onChange={e => setPos(p => ({ ...p, w: +e.target.value }))} /><div>{[[55, 'Narrow'], [75, 'Medium'], [90, 'Wide']].map(([w, n]) => <button type="button" key={w} className="btn ghost sm" aria-pressed={(pos.w ?? 75) === w} onClick={() => setPos(p => ({ ...p, w }))}>{n}</button>)}</div></div>
      <div className="f"><input type="number" min="0" max="100" value={Math.round(pos.x)} onChange={(e) => setPos({ ...pos, x: +e.target.value })} />
        <input type="number" min="0" max="100" value={Math.round(pos.y)} onChange={(e) => setPos({ ...pos, y: +e.target.value })} />
        <button className="btn ghost sm" onClick={async () => { if (await ask('Move the caption back to the default position (X 50%, Y 72%)? Position ranges in the style timeline are not changed.', 'Reset position')) { setPos(p => ({ ...p, x: 50, y: 72 })); toast('Caption position reset'); } }}>Reset</button></div>
      <button type="button" className="btn ghost sm cf-open-style-timeline" disabled={!!busy} onClick={() => setStylePopup(true)}>Open style timeline</button><div className="lbl">Colours: text · highlight · outline{st.box ? ' · box' : ''}</div>
      <div className="f cf-colors">
        <ColorField showLabel value={st.c1} onChange={(v) => upd('c1', v)} label="Text colour" />
        <ColorField showLabel value={st.c2} onChange={(v) => upd('c2', v)} label="Highlight colour" />
        <ColorField showLabel value={st.stroke} onChange={(v) => upd('stroke', v)} label="Outline colour" />
        {st.box && <ColorField showLabel value={st.box} onChange={(v) => upd('box', v)} label="Box colour" />}
      </div>
      <div className="chips">
        <label className="chk">Text case <select value={st.textCase ?? (st.upper ? "upper" : "original")} onChange={e => { upd("textCase", e.target.value); toast(`Text case: ${e.target.options[e.target.selectedIndex].text}`, 'info'); }}><option value="original">Original</option><option value="upper">UPPERCASE</option><option value="lower">lowercase</option></select></label>
        <label className="chk"><input type="checkbox" checked={st.dim} onChange={(e) => { upd('dim', e.target.checked); toast(`Dim other words ${e.target.checked ? 'on' : 'off'}`, 'info'); }} />Dim other words</label>
        <label className="chk"><input type="checkbox" checked={st.glow} onChange={(e) => { upd('glow', e.target.checked); toast(`Glow ${e.target.checked ? 'on' : 'off'}`, 'info'); }} />Glow</label>
        <label className="chk"><input type="checkbox" checked={!!st.hbox} onChange={(e) => { upd('hbox', e.target.checked ? '#7C3AED' : null); toast(`Word highlight ${e.target.checked ? 'on' : 'off'}`, 'info'); }} />Word highlight</label>
        {st.hbox && <ColorField value={st.hbox} onChange={(v) => upd('hbox', v)} label="Word highlight colour" />}
        <label className="chk"><input type="checkbox" checked={!!st.box} onChange={(e) => { upd('box', e.target.checked ? '#111111' : null); toast(`Caption box ${e.target.checked ? 'on' : 'off'}`, 'info'); }} />Box</label>
        <label className="chk"><input type="checkbox" checked={!!st.italic} onChange={(e) => { upd('italic', e.target.checked); toast(`Italic ${e.target.checked ? 'on' : 'off'}`, 'info'); }} />Italic</label>
        <label className="chk"><input type="checkbox" checked={!!st.underline} onChange={(e) => { upd('underline', e.target.checked); toast(`Underline ${e.target.checked ? 'on' : 'off'}`, 'info'); }} />Underline</label>
        <label className="chk"><input type="checkbox" checked={!!st.strike} onChange={(e) => { upd('strike', e.target.checked); toast(`Strikethrough ${e.target.checked ? 'on' : 'off'}`, 'info'); }} />Strikethrough</label>
      </div>
      <button className="btn ghost sm" onClick={async () => { if (await ask(`Reset this caption style to the original “${(STYLES.find((s) => s.id === st.id) || STYLES[0]).name}” look? Your custom font, colours, motion and spacing changes will be cleared. You can bring them back with Undo.`, 'Reset style')) { setSt(STYLES.find((s) => s.id === st.id) || STYLES[0]); toast('Style reset to its original look'); } }}>Reset style</button>
    </>
  );
  // ---------------- editor ----------------
  const styleSec = (
    <div className="pbody style-body">
      <nav className="mobile-style-nav" aria-label="Style sections">{[["style-presets", "Styles"], ["style-fonts", "Fonts"], ["style-motion", "Motion"], ["style-controls", "Adjust"]].map(([id, label]) => <button key={id} type="button" className="tab" onClick={() => smoothScrollTo(document.getElementById(id))}>{label}</button>)}</nav>
      {stylesSec}{fontsSec}{motionSec}{adjustSec}
    </div>
  );
  const frameSec = (
    <div className="pbody">
      <div className="lbl">Frame</div>
      <div className="frames">
        {FRAMES.map((f) => (
          <button key={f.id} className={'frm' + (frameId === f.id ? ' on' : '')} onClick={() => setFrameId(f.id)}>
            <span className="shape" style={{ aspectRatio: f.w ? f.w / f.h : vdims.w / vdims.h }} /><b>{f.name}</b><small>{f.sub}</small>
          </button>
        ))}
      </div>
      <div className="lbl">Rotate video</div>
      <div className="chips">{[0, 90, 180, 270].map(deg => <button key={deg} type="button" disabled={!!busy} aria-pressed={rotate === deg} className={'tab' + (rotate === deg ? ' on' : '')} onClick={() => setRotate(deg)}>{deg ? `${deg}°` : 'Original'}</button>)}</div>
      <div className="lbl">When the video does not fill the frame</div>
      <div className="chips">{FITS.map(([v, n]) => <button key={v} disabled={!framed} className={'tab' + (fit === v && framed ? ' on' : '')} onClick={() => setFit(v)}>{n}</button>)}</div>
      <div className="lbl">Quality</div>
      <div className="chips">{['original', 720, 1080, 2160].map((q) => <button key={q} className={'tab' + (quality === q ? ' on' : '')} onClick={() => setQuality(q)}>{q === 'original' ? 'Original' : q === 2160 ? '4K' : `${q}p`}</button>)}</div>
      <p className="mute">Output: {out.W}×{out.H} · MP4 · CRF 18 · original audio</p>
      <button className="btn wide" disabled={!file || (!!busy && !exporting)} onClick={() => { if (!exporting) setExportError(''); setExportOpen(true); }}>Export video</button>
      {!compactTimeline && <DonateCard />}
    </div>
  );
  const projectsSec = (<div className="pbody"><h3>My Projects</h3><p className="mute">Projects are stored on this device. Save and return to the project library to switch videos.</p><p role="status">{storageNote || (saving ? 'Saving…' : 'Auto-save enabled for local projects')}</p>{savedExport && <div className="local-project"><div><strong>Last exported video</strong><small>{savedExport.name}</small></div><button className="btn sm" onClick={() => downloadExport(savedExport)}>Download</button></div>}{projects.map(p => <div className="local-project" key={p.id}><span className="project-symbol" aria-hidden="true">▣</span><div className="project-info"><strong>{p.name}</strong><small>{p.id === projectId ? 'Current project' : `${p.hist?.cur?.length || 0} captions`}</small><small>{formatProjectDate(p.updated)}</small><details><summary>Project ID</summary><code className="project-id">{p.id}</code></details></div><button className="btn ghost sm" disabled={!!busy} onClick={() => removeProject(p.id)}>Delete</button></div>)}<button className="btn wide" disabled={!!busy} onClick={leaveProject}>Save & open project library</button></div>);
  return (
    <>
      {header}
      {importName && <div className="cf-import-overlay" role="status" aria-live="polite"><div className="cf-import-card"><span className="cf-spinner" aria-hidden="true" /><h2>Preparing your video</h2><p className="cf-import-name">{importName}</p><div className="cf-loading-track"><i /></div><p>{busy || 'Opening editor…'}</p><small>Please wait. Your video is being prepared locally.</small></div></div>}
      <div className={"app" + (largePreview ? " preview-expanded" : "") + (previewHidden ? " preview-hidden" : "")}>
        <section className="stagecol">

          <div ref={previewRef} className={'preview-sticky' + (fullPreview ? ' actual-full-preview' : '') + (rotateStage ? ' rotated-preview' : '') + (fullPreview && !playerControls ? ' controls-hidden' : '')} style={{ '--preview-ratio': ratio }} role={fullPreview ? 'dialog' : undefined} aria-modal={fullPreview || undefined} aria-label={fullPreview ? 'Fullscreen video preview' : undefined}>
            <div className="player-plane">
              {fullPreview && <div className="full-preview-top"><span>Video preview · {frame.name}</span><div className="full-preview-actions">{ratio > 1 && <button type="button" onClick={rotatePreview} aria-label={rotatePreviewOn ? "Restore upright preview" : "Rotate preview"} title={rotatePreviewOn ? "Restore upright preview" : "Rotate preview"} aria-pressed={rotatePreviewOn}><HeaderIcon name="rotate" /></button>}<button type="button" className="full-preview-close" onClick={closePreview} aria-label="Close fullscreen preview"><HeaderIcon name="close" /></button></div></div>}
              <div className="vw" ref={box} style={{ '--ratio': ratio, aspectRatio: ratio }}>
                {framed && fit === 'blur' && <video ref={bgRef} className="vfill blur" style={spin(' scale(1.15)')} src={url} muted playsInline aria-hidden="true" />}
                <video ref={vref} className={'vfill ' + (framed && fit === 'fill' ? 'cover' : 'contain')} style={spin('')} src={url} playsInline preload="metadata" onClick={previewTap}
                  onLoadedMetadata={(e) => { setDur(e.currentTarget.duration); setDims({ w: e.currentTarget.videoWidth, h: e.currentTarget.videoHeight }); }}
                  onPlay={() => setPlaying(true)} onPause={() => { setPlaying(false); segmentEnd.current = null; setClipIndex(null); }} />
                {seekNotice && <div key={seekNotice.id} className={"seek-feedback " + (seekNotice.action ? "seek-center" : seekNotice.side < 0 ? "seek-left" : "seek-right")} role="status"><HeaderIcon name={seekNotice.action || (seekNotice.side < 0 ? "undo" : "redo")} />{!seekNotice.action && <span>{seekNotice.side < 0 ? "−10s" : "+10s"}</span>}</div>}
                {!fullPreview && cur && layout && layout.lines.length > 0 && (
                  <div className={'cf-capbox' + (drag ? ' on' : '') + (playing ? ' playing' : '')} style={{ left: positionAt(pos, t).x + '%', top: positionAt(pos, t).y + '%', width: Math.max(1, hereWidth) + '%', transform: `translate(-50%, -50%) rotate(${pos.r || 0}deg)`, height: Math.min(90, Math.max(8, layout.height / out.H * 100)) + '%' }}>
                    {[-1, 1].map(side => <span key={side} className={'cf-capbox-handle ' + (side < 0 ? 'left' : 'right')} title="Drag to set caption width" onPointerDown={startBox(side)} />)}
                    <i className="cf-capbox-rotate" title="Drag to rotate caption" onPointerDown={startRotate} />
                    {!playing && <b>{hereWidth}% · {pos.r || 0}° · {scale}%</b>}
                  </div>
                )}
                {cur && layout && layout.lines.length > 0 && (
                  <div className={'cap' + (drag ? ' drag' : '')} onPointerDown={fullPreview ? undefined : startMove}
                    style={{
                      left: `${positionAt(pos, t).x}%`, top: `${positionAt(pos, t).y}%`, width: layout.width * displayScale, height: layout.height * displayScale, transform: `translate(-50%, -50%) rotate(${pos.r || 0}deg)`,
                      fontFamily: `'${fname}', 'Hind', sans-serif`, fontSize: layout.px * displayScale, fontWeight: F.w, lineHeight: 1.15,
                      color: liveStyle.c1, WebkitTextStroke: liveStyle.sw ? `${fs * liveStyle.sw}px ${liveStyle.stroke}` : 0, paintOrder: 'stroke fill'
                    }}>
                    <div style={{ position: 'absolute', inset: 0, opacity: motion.opacity, transform: `translate(${(motion.dx || 0) * vh * ratio}px, ${motion.dy * vh}px) scale(${motion.scale})`, background: liveStyle.box || 'transparent', borderRadius: liveStyle.box ? fs * .3 : 0 }}>
                      <PremiumArtwork layout={layout} style={liveStyle} time={t} scale={displayScale} wide={out.W > out.H} />
                      {layout.lines.flatMap(line => line.words.map(item => {
                        const w = item.word, on = t >= w.s && t < w.e; const wm = individualMotion(w, liveStyle, t), d = wordDecoration(w, item.px * displayScale, liveStyle, on);
                        return <span key={item.index} style={{
                          position: 'absolute', whiteSpace: 'pre', left: `calc(50% + ${item.x * displayScale + wm.dx * item.px * displayScale}px)`, top: `calc(50% + ${(line.y + (wm.dy || 0) * item.px) * displayScale}px)`,
                          transform: `translate(-50%, -50%) scale(${wm.scale}) rotate(${w.style?.rotate || 0}deg) scaleX(${(w.style?.wordWidth ?? 100) / 100})`, fontFamily: `'${item.font}', 'Hind', sans-serif`, fontWeight: item.weight, ...wordFxCss(wordFx(w, liveStyle), item.px * displayScale), fontSize: item.px * displayScale, color: w.style?.color || (on && hl ? liveStyle.c2 : liveStyle.c1), opacity: wm.opacity * (liveStyle.dim && !on ? .6 : 1), background: d.background, padding: d.padding, border: `${d.border}px solid ${d.borderColor}`, borderRadius: d.radius,
                          textShadow: [(w.style?.shadow ?? liveStyle.shadow) > 0 ? `0 ${fs * (w.style?.shadow ?? liveStyle.shadow)}px ${fs * (w.style?.shadow ?? liveStyle.shadow) * .6}px #0009` : '', liveStyle.glow && (liveStyle.glowStrength ?? 100) > 0 ? `0 0 ${fs * .5 * (liveStyle.glowStrength ?? 100) / 100}px ${liveStyle.c2}` : ''].filter(Boolean).join(', ') || 'none'
                        }}>{item.text}</span>;
                      }))}
                    </div>
                    {!fullPreview && <><span className="hdl" onPointerDown={startResize} /></>}
                  </div>
                )}
              </div>

              <div className="ctl">
                <button className="ib round" onClick={() => { showFeedback({ action: playing ? "pause" : "play" }); toggle(); }} aria-label={playing ? 'Pause' : 'Play'}><HeaderIcon name={playing ? "pause" : "play"} /></button>
                <input data-tap type="range" min="0" max={dur || 0} step="0.01" value={Math.min(t, dur || 0)} onChange={(e) => seek(+e.target.value)} aria-label="Seek" />
                <span className="mute tnum">{fmt(t)} / {fmt(dur || 0)}</span>
                {<button hidden={fullPreview} type="button" className="ib full-preview-trigger" onClick={openPreview} aria-label="Open fullscreen video preview" title="Fullscreen preview"><HeaderIcon name="fullscreen" /></button>}
              </div>
            </div>
          </div>
          {caps.length > 0 && !compactTimeline && <><div className="cf-timeline-head"><strong>Caption timeline</strong><button className="btn ghost sm" disabled={!!busy} onClick={addAtPlayhead}><HeaderIcon name="plus" className="cf-ic" /><span className="cf-lbl-full">Add at playhead</span><span className="cf-lbl-short">Add</span></button><button ref={wordTrigger} type="button" className="btn ghost sm" disabled={!!busy} aria-haspopup="dialog" onClick={() => setWordPopup(true)}><HeaderIcon name="pencil" className="cf-ic" /><span className="cf-lbl-full">Edit words</span><span className="cf-lbl-short">Words</span></button><button type="button" className="btn ghost sm" disabled={!!busy} aria-haspopup="dialog" onClick={() => setStylePopup(true)}><HeaderIcon name="sliders" className="cf-ic" /><span className="cf-lbl-full">Style timeline</span><span className="cf-lbl-short">Style</span></button></div>{<Timeline caps={caps} duration={dur} t={t} sel={sel >= 0 ? sel : ci} onSelect={setSel} onSeek={seek} onEdit={onTl} onOpen={openCap} />}</>}
          {compactTimeline && caps.length > 0 && <>
            <div className="cf-compact-caption-strip">
              <Timeline caps={caps} duration={dur} t={t} sel={sel >= 0 ? sel : ci} onSelect={setSel} onSeek={seek} onEdit={onTl} onOpen={openCap}
                leftActions={<>
                  <button type="button" className="btn ghost sm" disabled={!!busy} title="Add at playhead" aria-label="Add at playhead" onClick={addAtPlayhead}><HeaderIcon name="plus" className="cf-ic" />Add</button>
                  <button ref={wordTrigger} type="button" className="btn ghost sm" disabled={!!busy} aria-haspopup="dialog" onClick={() => setWordPopup(true)}><HeaderIcon name="pencil" className="cf-ic" /><span className="cf-lbl-full">Edit words</span><span className="cf-lbl-short">Words</span></button>
                </>}
                rightActions={<>
                  {!busy && previousExport && <button type="button" className={"btn sm cf-previous-download" + (downloadLabel === "Download now" ? "" : " ghost")} onClick={() => downloadExport(previousExport)}><HeaderIcon name="download" className="cf-ic" />{downloadLabel === 'Previous download' ? 'Last video' : 'Download'}</button>}
                  <button type="button" className="btn ghost sm" disabled={!!busy} aria-haspopup="dialog" onClick={() => setStylePopup(true)}><HeaderIcon name="sliders" className="cf-ic" /><span className="cf-lbl-full">Style timeline</span><span className="cf-lbl-short">Style</span></button>
                </>} /></div>
          </>}
          {capModal !== null && caps[capModal] && <dialog className="cf-word-dialog cf-cap-modal" aria-label="Edit caption" ref={el => { if (el && !el.open) el.showModal(); }} onCancel={e => { e.preventDefault(); setCapModal(null); }}><div className="cf-word-dialog-body"><div className="cf-word-dialog-header"><strong>Edit caption</strong><button type="button" className="btn ghost sm cf-icon-close" title="Close" aria-label="Close caption editor" onClick={() => setCapModal(null)}><HeaderIcon name="close" /></button></div><CapRow cap={caps[capModal]} key={capModal} i={capModal} issues={liveIssues[capModal]} active isLast={capModal === caps.length - 1}
            clipPlaying={playing && clipIndex === capModal} onSelect={selectCap} onPlay={playCap} onText={onText} onTime={onTime} onSplit={onSplit} onMerge={onMerge} onDel={onDel} onAdd={onAdd} onLock={async i => { const locked = !!capsRef.current[capModal]?.locked; if (!(await ask(locked ? 'Unlock this caption? It can be replaced the next time you regenerate captions.' : 'Lock this caption? Regenerating captions will keep its text and timing.', locked ? 'Unlock' : 'Lock'))) return; commit(capsRef.current.map((c, j) => j === i ? { ...c, locked: !c.locked } : c)); toast(locked ? 'Caption unlocked.' : 'Caption locked.'); }} onUndo={() => { if (rowAvailable(capModal, false)) { rowStep(capModal, false); toast('Undo done.', 'info'); } }} onRedo={() => { if (rowAvailable(capModal, true)) { rowStep(capModal, true); toast('Redo done.', 'info'); } }} canUndo={rowAvailable(capModal, false)} canRedo={rowAvailable(capModal, true)} /></div></dialog>}
          <CaptionWidth.Provider value={capWidth}>
            {wordPopup && <dialog ref={wordDialog} className="cf-word-dialog" aria-label="Edit words" onCancel={e => { e.preventDefault(); closeWordPopup(); }}>
              <div className="cf-word-dialog-body">
                <div className="cf-word-dialog-header"><strong>Edit words</strong><button type="button" className="btn ghost sm cf-icon-close" title="Close" aria-label="Close word editor" autoFocus onClick={closeWordPopup}><HeaderIcon name="close" /></button></div>
                {success && <div className="cf-action-success cf-dialog-success" role="status">✓ {success}</div>}<WordTimeline st={liveStyle} fname={fname} key={projectId || file?.name} caps={caps} duration={dur} t={t} onSeek={seek} onCommit={commit} onOpenCaption={(a, b) => { setWordPopup(false); openCap(a, b); }} onSuccess={(message, keepOpen) => { notifySuccess(message); if (!keepOpen) setWordPopup(false); }} disabled={!!busy} />
              </div>
            </dialog>}

            {stylePopup && <dialog ref={styleDialog} className="cf-word-dialog cf-style-dialog" aria-label="Caption style timeline" onCancel={e => { e.preventDefault(); closeStylePopup(); }}><div className="cf-word-dialog-body"><div className="cf-word-dialog-header"><strong>Caption style timeline</strong><button type="button" className="btn ghost sm cf-icon-close" title="Close" aria-label="Close style timeline" onClick={closeStylePopup}><HeaderIcon name="close" /></button></div>{success && <div className="cf-action-success cf-dialog-success" role="status">✓ {success}</div>}<PositionTimeline caps={caps} scale={scale} st={st} pos={pos} setPos={setPos} t={t} duration={dur} disabled={!!busy} onCommit={commit} onSuccess={(message, keepOpen) => { if (!keepOpen) setStylePopup(false); notifySuccess(message); }} expanded /></div></dialog>}
          </CaptionWidth.Provider>
          {busy && (
            <div className="busy" role="status" aria-live="polite"><div className="mute">{busy}</div><div className="bar"><i style={{ width: `${prog * 100}%` }} /></div>{!exporting && toolCancel.current && <button type="button" className="btn ghost sm" onClick={() => toolCancel.current?.()}>Cancel</button>}{exporting && <><ExportProgressWarning /><button type="button" className="btn ghost sm export-cancel" disabled={exportCancelling || !exportJob.current} onClick={cancelExport}>{exportCancelling ? "Cancelling…" : "Cancel export"}</button></>}</div>
          )}
          {!compactTimeline && !busy && previousExport && <button type="button" className={"btn sm cf-previous-download" + (downloadLabel === "Download now" ? "" : " ghost")} onClick={() => downloadExport(previousExport)}><HeaderIcon name="download" className="cf-ic" />{downloadLabel === 'Previous download' ? 'Last video' : 'Download'}</button>}
          {err && !errorDismissed && <EditorNotice kind="error" text={err} onOpen={() => setErrorOpen(true)} onDismiss={() => setErrorDismissed(true)} />}
          {note && !noteDismissed && <EditorNotice text={note} onOpen={() => setNoteOpen(true)} onDismiss={() => setNoteDismissed(true)} />}
          {reviewWarnings.length > 0 && !reviewDismissed && <EditorNotice kind="warning" text={`${reviewWarnings.length} flagged entries · ${reviewWarnings.filter(w => w.omitted).length} not placed · Review recommended`} onOpen={() => setWarningOpen(true)} onDismiss={() => setReviewDismissed(true)} />}
          {note && noteOpen && <div className="modal ux-modal" onClick={() => setNoteOpen(false)}><div className="sheet" role="dialog" aria-modal="true" aria-label="Caption message" onClick={e => e.stopPropagation()}><button className="x" aria-label="Close" onClick={() => setNoteOpen(false)}>×</button><h3>Caption message</h3><p>{note}</p><button className="btn wide" onClick={() => setNoteOpen(false)}>Done</button></div></div>}
          {err && errorOpen && <div className="modal ux-modal" onClick={() => setErrorOpen(false)}><div className="sheet" role="dialog" aria-modal="true" aria-label="Error details" onClick={e => e.stopPropagation()}><button className="x" aria-label="Close" onClick={() => setErrorOpen(false)}>×</button><h3>Error details</h3><p>{err}</p><button className="btn wide" onClick={() => setErrorOpen(false)}>Done</button></div></div>}

        </section>

        <section className="panel">
          <div ref={editorTabsRef} className="tabs" role="tablist">
            {[['gen', 'Generate'], ['caps', 'Captions'], ['style', 'Style'], ['frame', 'Frame'], ['projects', 'My Projects']].map(([k, n]) => (
              <button key={k} role="tab" aria-selected={panel === k} className={'tab' + (panel === k ? ' on' : '')} onClick={() => selectEditorTab(k)}>{n}</button>
            ))}
          </div>

          <div className="pbody" style={panel === 'gen' ? undefined : { display: 'none' }}>
            <div className="project-status" role="status">{storageNote || (saving ? "Saving project…" : projectId ? "Local project · auto-save enabled" : "Session only · not saved")}</div><div className="lbl">Caption language</div>
            <select value={lang} disabled={!!busy} onChange={(e) => setLang(e.target.value)}>{LANGS.map(([v, n]) => <option key={v} value={v}>{n}</option>)}</select>
            <div className="lbl">Engine</div>
            <div className="chip">Deepgram · Gemini for Hinglish · Azure for translation</div>
            <button className="btn wide" disabled={!!busy} onClick={generate}>{caps.length ? 'Apply caption language' : 'Generate captions'}</button>
            {caps.length > 0 && <p className="mute">Locked captions retain their text and timing (including their original language). Unlocked captions may be replaced. Saved transcription is reused.</p>}
            {file && <EditorTools key={projectId || `${file.name}-${file.size}`} compact={compactTimeline} visible={panel === 'gen' && editorVisible} request={busy ? null : toolReq} onRequestDone={() => setToolReq(null)} file={file} caps={caps} captionLang={captionLang} duration={dur} busy={!!busy} cleaned={!!origin}
              look={{ st, pos, scale, W: out.W, H: out.H }} lock={lockTools} onProgress={setProg} registerCancel={registerToolCancel}
              onUseVideo={useCleanVideo} onUseOriginal={useOriginalVideo} onRecaption={() => generateHere(recaption)} onGenerate={() => generateHere(generate)} frameControls={frameSec} status={busy} getOriginal={() => getLocal('media', origin.id)} />}
          </div>

          {!sheetPanel && panel === 'caps' && <div className="pbody">{capsSec}</div>}
          {!sheetPanel && panel === 'style' && styleSec}
          {!sheetPanel && panel === 'frame' && frameSec}
          {!sheetPanel && panel === 'projects' && projectsSec}
          {sheetPanel && (
            <div className="pbody cf-caps-launch">
              {panel === 'frame' && <DonateCard />}
              <button type="button" className="btn wide" aria-haspopup="dialog" aria-expanded={sheetOpen} onClick={() => setCapsSheet(true)}>{panel === 'caps' ? `Edit captions (${caps.length})` : `Open ${SHEET_TITLES[panel]}`}</button>
            </div>
          )}
          <BottomSheet open={sheetOpen} onClose={() => setCapsSheet(false)} label={SHEET_TITLES[panel] || 'Panel'} bodyKey={panel} className="cf-caps-sheet"
            tabs={<strong className="cf-sheet-title">{SHEET_TITLES[panel]}{panel === 'caps' && <span className="mute"> · {caps.length}</span>}</strong>}>
            {panel === 'caps' ? <div className="pbody cf-sheet-caps">{capsSec}</div> : panel === 'style' ? styleSec : panel === 'frame' ? frameSec : panel === 'projects' ? projectsSec : null}
          </BottomSheet>
        </section>
      </div>
      <ToastHost />{dialogs}{confirmation}{success && !wordPopup && !stylePopup && <div className="cf-action-success" role="status" aria-live="polite">✓ {success}</div>}
    </>
  );
}
