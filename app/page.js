'use client';
import { useEffect, useMemo, useRef, useState } from 'react';
import { captionLayout, captionMotion, wordScale } from '../lib/caption-render';
import { STYLES, FONTS, ANIMS, FRAMES, FITS } from '../lib/styles';
import { buildCaptions, capText, decodeAudio, encodeWav, toSRT } from '../lib/captions';
import { buildASS, ensureFonts, exportVideo, makeMeasure, outSize } from '../lib/export';
import { addAfter, fmt, mergeNext, moveCap, removeCap, setText, setTimes, splitCap } from '../lib/editing';
import ThemeToggle from '../components/ThemeToggle';
import Timeline from '../components/Timeline';
import { DonateCard, DonateModal } from '../components/Donate';

const DEBUG = process.env.NODE_ENV !== 'production';
import { LANGS } from '../lib/languages';
import { fingerprint, getLocal, putLocal, listProjects, deleteProject } from '../lib/project-db';
import { toHinglishFull } from '../lib/translit';
import { alignTranslation, phraseGroups } from '../lib/translation';
const save = (blob, name) => {
  const a = document.createElement('a'); const u = URL.createObjectURL(blob);
  a.href = u; a.download = name; a.click(); setTimeout(() => URL.revokeObjectURL(u), 1000);
};
const friendlyError = e => {
  if (['NotAllowedError', 'SecurityError'].includes(e.name)) return 'Browser access blocked. Check the site permissions using the icon beside the address bar, allow the relevant blocked access, then reload. Local video upload does not require microphone permission.';
  if (e.name === 'EncodingError' || e.name === 'NotSupportedError') return 'Cannot decode this video/audio format. Try an MP4 with H.264 video and AAC audio.';
  if (e.name === 'NotReadableError') return 'Cannot read the file. Copy it to a local folder and select it again.';
  if (/failed to fetch|networkerror|load failed/i.test(e.message)) return 'Network error. Check internet, VPN or blocked requests, then retry.';
  return e.message || 'Unexpected error. Please retry.';
};
const norm = (s) => s.split(/\s+/).filter(Boolean).join(' ');

function HeaderIcon({ name }) {
  const paths = { expand: 'M15 3h6v6M21 3l-7 7M9 21H3v-6M3 21l7-7', minimize: 'M14 10h7M14 10V3M14 10l7-7M10 14H3M10 14v7M10 14l-7 7', eye: 'M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12Z M15 12a3 3 0 1 1-6 0 3 3 0 0 1 6 0Z', eyeOff: 'M3 3l18 18M10.6 5.1C17 4 22 12 22 12a18 18 0 0 1-3 4M6 6C3 8 2 12 2 12s4 7 10 7c1.5 0 3-.4 4-1', menu: 'M4 6h16M4 12h16M4 18h16', close: 'm6 6 12 12M18 6 6 18', key: 'M15 3a6 6 0 0 0-5.7 7.9L3 17v4h4v-3h3v-3l2.1-2.3A6 6 0 1 0 15 3Z M16 8h.01', undo: 'm9 14-5-5 5-5M4 9h10a6 6 0 0 1 0 12', redo: 'm15 14 5-5-5-5M20 9H10a6 6 0 0 0 0 12', rotate: 'M20 7v5h-5M20 12a8 8 0 1 0-2 6', fullscreen: 'M8 3H3v5M16 3h5v5M21 16v5h-5M3 16v5h5', play: 'm8 5 12 7-12 7Z', pause: 'M9 5v14M15 5v14', download: 'M12 3v12m-5-5 5 5 5-5M4 16v4h16v-4' };
  return <svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d={paths[name]} /></svg>;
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
function CapRow({ cap, i, active, issues = [], onSelect, onPlay, clipPlaying, onText, onTime, onSplit, onMerge, onDel, onAdd, isLast, onUndo, canUndo, onRedo, canRedo }) {
  const ext = capText(cap);
  const [txt, setTxt] = useState(ext);
  useEffect(() => { if (norm(txt) !== ext) setTxt(ext); }, [ext]); // eslint-disable-line react-hooks/exhaustive-deps
  const timeIn = (val, which) => (
    <input type="number" step="any" min="0" className="tin" key={which + String(val)} defaultValue={String(val)} aria-label={which}
      onKeyDown={(e) => e.key === 'Enter' && e.currentTarget.blur()}
      onBlur={(e) => { const n = parseFloat(e.target.value); if (Number.isFinite(n) && n !== val) onTime(i, which === 'start' ? n : cap.start, which === 'end' ? n : cap.end); }} />
  );
  return (
    <div className={'crow' + (active ? ' live' : '') + (issues.length || cap.words.some(w => w.uncertain) ? ' needs-review' : '')}>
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
      <textarea className="capin" rows={2} value={txt} onFocus={() => onSelect(i)}
        onChange={(e) => { setTxt(e.target.value); onText(i, e.target.value); }} />
      <div className="crow-act"><details className="caption-more"><summary aria-label="More caption actions">⋯</summary><div className="caption-more-menu">
        <button className="ib" onClick={() => onSplit(i)} disabled={cap.words.length < 2}>Split</button>
        <button className="ib" onClick={() => onMerge(i)} disabled={isLast}>Merge ↓</button>
        <button className="ib" onClick={() => onAdd(i)}>+ Add</button>
        <button className="ib danger" onClick={() => onDel(i)}>Delete</button></div></details>
      </div>
    </div>
  );
}

export default function Page() {
  const [file, setFile] = useState(null);
  const [url, setUrl] = useState('');
  const [lang, setLang] = useState('original');
  const [captionLang, setCaptionLang] = useState('original');

  // One chronological history for caption edits and caption appearance.
  const [hist, setHist] = useState({ past: [], cur: [], future: [], style: STYLES[0], pastStyles: [], futureStyles: [] });
  const caps = hist.cur;
  const st = hist.style;
  const capsRef = useRef(caps); capsRef.current = caps;
  const last = useRef({ g: '', t: 0 });
  const commit = (next, g = '') => {
    const now = Date.now(); const merge = g && last.current.g === g && now - last.current.t < 1500;
    last.current = { g, t: now };
    setHist(h => ({ ...h, past: merge ? h.past : [...h.past.slice(-49), h.cur], pastStyles: merge ? h.pastStyles : [...h.pastStyles.slice(-49), h.style], cur: next, future: [], futureStyles: [] }));
  };
  const setSt = (value) => {
    last.current = { g: '', t: 0 };
    setHist(h => {
      const next = typeof value === 'function' ? value(h.style) : value;
      if (JSON.stringify(next) === JSON.stringify(h.style)) return h;
      return { ...h, past: [...h.past.slice(-49), h.cur], pastStyles: [...h.pastStyles.slice(-49), h.style], style: next, future: [], futureStyles: [] };
    });
  };
  const resetCaps = c => { last.current = { g: '', t: 0 }; setHist(h => ({ ...h, past: [], cur: c, future: [], pastStyles: [], futureStyles: [] })); };
  const undo = () => { last.current = { g: '', t: 0 }; setHist(h => h.past.length ? { ...h, past: h.past.slice(0, -1), pastStyles: h.pastStyles.slice(0, -1), cur: h.past.at(-1), style: h.pastStyles.at(-1), future: [h.cur, ...h.future], futureStyles: [h.style, ...h.futureStyles] } : h); };
  const redo = () => { last.current = { g: '', t: 0 }; setHist(h => h.future.length ? { ...h, past: [...h.past, h.cur], pastStyles: [...h.pastStyles, h.style], cur: h.future[0], style: h.futureStyles[0], future: h.future.slice(1), futureStyles: h.futureStyles.slice(1) } : h); };

  const [motionReplay, setMotionReplay] = useState(0);
  const motionGallery = useRef(null);
  const [motionVisible, setMotionVisible] = useState(false);
  const [motionPaused, setMotionPaused] = useState(false);
  useEffect(() => {
    const node = motionGallery.current;
    if (!node) return;
    if (typeof IntersectionObserver === "undefined") { setMotionVisible(true); return; }
    const observer = new IntersectionObserver(([entry]) => setMotionVisible(entry.isIntersecting), { threshold: 0.05 });
    observer.observe(node);
    return () => observer.disconnect();
  });
  const [styleGroup, setStyleGroup] = useState('all');
  const [styleSearch, setStyleSearch] = useState('');
  const [styleSearchOpen, setStyleSearchOpen] = useState(false);
  const [sample, setSample] = useState('Make every word count');
  const [pos, setPos] = useState({ x: 50, y: 72 });
  const [scale, setScale] = useState(100);
  const [frameId, setFrameId] = useState('orig');
  const [fit, setFit] = useState('blur');
  const [quality, setQuality] = useState('original');
  const [exportOpen, setExportOpen] = useState(false);
  const [exportResult, setExportResult] = useState(null);
  const [exportError, setExportError] = useState('');
  const exportLock = useRef(false);
  const exportJob = useRef(null);
  const [exportCancelling, setExportCancelling] = useState(false);
  const cancelExport = () => { const job = exportJob.current; if (!job || job.signal.aborted) return; setExportCancelling(true); setBusy('Cancelling export…'); job.abort(); };
  const exportSignature = useMemo(() => JSON.stringify([caps, st, pos, scale, frameId, fit, quality, captionLang]), [caps, st, pos, scale, frameId, fit, quality, captionLang]);

  const [busy, setBusy] = useState('');
  const [exporting, setExporting] = useState(false);
  const [prog, setProg] = useState(0);
  const [err, setErr] = useState('');
  const [note, setNote] = useState('');
  const [noteOpen, setNoteOpen] = useState(false);
  const [errorOpen, setErrorOpen] = useState(false);
  const [noteDismissed, setNoteDismissed] = useState(false);
  const [errorDismissed, setErrorDismissed] = useState(false);
  const [reviewDismissed, setReviewDismissed] = useState(false);
  const [reviewWarnings, setReviewWarnings] = useState([]);
  useEffect(() => { setNoteDismissed(false); setNoteOpen(false); }, [note]);
  useEffect(() => { setErrorDismissed(false); setErrorOpen(false); }, [err]);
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
  const [rating, setRating] = useState(0);
  const [feedback, setFeedback] = useState('');
  const [feedbackStatus, setFeedbackStatus] = useState('');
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
  const ratio = framed ? frame.w / frame.h : dims.w / dims.h;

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
    getLocal('cache', projectId + ':export').then(value => { if (active) setSavedExport(value || null); }).catch(() => { });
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
  const snapshot = useMemo(() => ({ id: projectId, name: file?.name, size: file?.size, hist, lang, captionLang, st, pos, scale, frameId, fit, quality, reviewWarnings, dur, dims }), [projectId, file, hist, lang, captionLang, st, pos, scale, frameId, fit, quality, reviewWarnings, dur, dims]);
  const refreshProjects = () => listProjects().then(setProjects).catch(() => setStorageNote('Local project storage is unavailable.'));
  useEffect(() => { refreshProjects(); }, []);
  const persist = (data) => {
    if (!data.id) return Promise.resolve();
    const task = saveQueue.current.catch(() => { }).then(() => putLocal('projects', data.id, { ...data, updated: Date.now() }));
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
  const openProject = async (f, id, previous) => {
    setSavedExport(null); setExportResult(null); setExportError(''); setExportOpen(false); setFile(f); setUrl(URL.createObjectURL(f));
    setProjectId(id); memoryCache.current = {}; setLang(previous?.lang || 'original'); setCaptionLang(previous?.captionLang || 'original');
    last.current = { g: '', t: 0 };
    const old = previous?.hist || { past: [], cur: [], future: [] };
    const style = previous?.st || STYLES[0];
    setHist({ ...old, style, pastStyles: old.pastStyles?.length === old.past.length ? old.pastStyles : old.past.map(() => style), futureStyles: old.futureStyles?.length === old.future.length ? old.futureStyles : old.future.map(() => style) });
    setPos(previous?.pos || { x: 50, y: 72 }); setScale(previous?.scale || 100); setFrameId(previous?.frameId || 'orig'); setFit(previous?.fit || 'blur'); setQuality(previous?.quality || 'original');
    setDur(previous?.dur || 0); setDims(previous?.dims || { w: 9, h: 16 }); setReviewWarnings(previous?.reviewWarnings || []); setErr(''); setNote(''); setT(0); setProg(0); setPanel(previous?.hist?.cur?.length ? 'caps' : 'gen'); setPlaying(false); setSel(-1);
  };
  const pick = async (f) => {
    if (!f || busy || operation.current || exportLock.current) return;
    operation.current = true; setBusy('Checking saved projects…'); setStorageNote('');
    try {
      const id = await fingerprint(f); let previous = null; mediaSaved.current = false;
      try { previous = await getLocal('projects', id); await putLocal('media', id, f); mediaSaved.current = true; } catch { setStorageNote('Video could not be saved locally. Editing is still available.'); }
      await openProject(f, id, previous);
    } catch { mediaSaved.current = false; await openProject(f, null, null); setStorageNote('Video fingerprint unavailable. Duplicate detection is disabled for this session.'); }
    finally { operation.current = false; setBusy(''); }
  };
  const resume = async id => {
    if (operation.current || busy) return;
    operation.current = true; setBusy('Opening project…');
    try { const [p, f] = await Promise.all([getLocal('projects', id), getLocal('media', id)]); if (!p || !f) throw new Error('Saved video missing. Upload the original video again.'); mediaSaved.current = true; await openProject(f, id, p); }
    catch (e) { setStorageNote(friendlyError(e)); } finally { operation.current = false; setBusy(''); }
  };
  const leaveProject = async () => {
    if (busy || operation.current || exportLock.current) return;
    operation.current = true; setBusy('Saving project…');
    try { if (projectId && mediaSaved.current) await persist(snapshot); else if (!window.confirm('This project cannot be saved locally. Leave anyway?')) return; }
    catch { if (!window.confirm('Project could not be saved. Leave anyway?')) return; }
    finally { operation.current = false; setBusy(''); }
    dirty.current = false; setProjectId(null); setExportResult(null); setExportOpen(false); setFile(null); setUrl(''); resetCaps([]); setReviewWarnings([]); setErr(''); setNote(''); setT(0); setProg(0); setHeaderMenu(false); refreshProjects();
  };
  const seek = (s) => { segmentEnd.current = null; setClipIndex(null); const v = vref.current; if (v) { v.currentTime = Math.max(0, Math.min(Number.isFinite(v.duration) ? v.duration : Infinity, s)); setT(v.currentTime); } };
  const toggle = () => { segmentEnd.current = null; setClipIndex(null); const v = vref.current; if (!v) return; if (v.paused) v.play().catch(e => setErr(friendlyError(e))); else v.pause(); };

  // ---------------- caption generation (Gemini logic unchanged; server-managed key) ----------------
  async function generate() {
    if (!file || busy || operation.current || exportLock.current) return;
    if (caps.length && !window.confirm('Replace current caption edits with the selected language?')) return;
    operation.current = true; setBusy('Checking caption cache…');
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
        setBusy('Uploading audio to Deepgram…');
        const fd = new FormData();
        const wav = encodeWav(audio);
        if (DEBUG) console.log('[Gemini audio]', { videoDuration: vref.current?.duration, audioDuration: audio.length / 16000, samples: audio.length, wavBytes: wav.size });
        fd.append('file', wav, 'audio.wav');
        fd.append('mode', 'original');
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
        } catch (e) { j = original; if (lang === 'hinglish') { j = { ...original, words: original.words.map(w => { const text = toHinglishFull(w.text); return { ...w, text: text && !/\s/.test(text) ? text : w.text, uncertain: true }; }), fallback: { message: 'Gemini failed. Local Hinglish conversion used; review spelling.', reason: friendlyError(e) } }; } else { appliedLang = 'original'; j = { ...j, fallback: { message: 'Language conversion failed. Original captions restored.', reason: friendlyError(e) } }; } }
      }

      const warnings = [...(j.warnings || [])];
      const nextCaps = buildCaptions(j.words, appliedLang, duration, warnings);
      if (!nextCaps.length) throw new Error('No valid word timestamps returned.');
      setNote([j.fallback?.message || 'Captions generated successfully.', j.fallback?.reason, j.timing === 'deepgram-boundary-corrected' ? 'Overlapping provider timestamps were shortened to the next word boundary; review flagged words.' : '', j.warn].filter(Boolean).join(' '));
      setReviewWarnings(warnings); resetCaps(nextCaps); setCaptionLang(appliedLang); setPanel('caps'); setProg(1);
      seek(0);
    } catch (e) {
      setErr(friendlyError(e));
    } finally { operation.current = false; setBusy(''); }
  }

  // ---------------- export: the same fonts, size, position and animations as the preview ----------------
  async function exportMp4() {
    if (!file || !caps.length || busy || operation.current || exportLock.current) return;
    if (exportResult && exportResult.file === file && exportResult.signature === exportSignature) { save(exportResult.blob, exportResult.name); return; }
    exportLock.current = true;
    const job = new AbortController(); exportJob.current = job; setExportCancelling(false);
    vref.current?.pause(); bgRef.current?.pause();
    setExportError(''); setErr(''); setProg(0); setExporting(true); setBusy('Loading video engine…');
    try {
      const snapshot = JSON.parse(exportSignature);
      const [exportCaps, exportStyle, exportPos, exportScale] = snapshot;
      const v = vref.current;
      if (!v?.videoWidth) throw new Error('Video is not ready.');
      const { W, H } = outSize(frame, quality, v.videoWidth, v.videoHeight);
      const dev = captionLang === 'hi' || exportCaps.some(c => c.words.some(w => /[\u0900-\u097f]/.test(w.t)));
      const fname = dev && !FONTS[exportStyle.font].dev ? 'Hind' : exportStyle.font;
      await ensureFonts([fname]);
      job.signal.throwIfAborted();
      const ass = buildASS(exportCaps, exportStyle, { ...exportPos, scale: exportScale }, W, H, dev, makeMeasure());
      if (DEBUG) console.log('[CaptionForge] ASS', ass);
      setBusy('Rendering video… keep this tab open');
      const blob = await exportVideo({ file, ass, fonts: [fname], frame: { W, H, fit, active: framed }, signal: job.signal, onProgress: p => { if (!job.signal.aborted) setProg(p); }, onStage: stage => { if (!job.signal.aborted) setBusy(stage); } });
      job.signal.throwIfAborted();
      exportJob.current = null; // rendering finished; cache/download is no longer cancellable
      const name = file.name.replace(/\.[^.]+$/, '') + `-captioned-${frame.id}-${quality}.mp4`;
      setExportResult({ file, signature: exportSignature, blob, name, W, H });
      const result = { blob, name, signature: exportSignature };
      if (projectId) {
        try { await putLocal('cache', projectId + ':export', result); setSavedExport(result); }
        catch { setStorageNote('Export ready, but browser storage is full or unavailable. Download it before leaving.'); }
      }
      if (!document.hidden) save(blob, name);
      setProg(1);
    } catch (e) {
      if (job.signal.aborted) { setProg(0); setNote('Export cancelled. Your edits are safe.'); return; }
      console.error('[CaptionForge] Export Error:', e); setErr('Export failed: ' + friendlyError(e)); setExportError(friendlyError(e));
    } finally { exportJob.current = null; exportLock.current = false; setExportCancelling(false); setBusy(''); setExporting(false); }
  }

  // ---------------- caption editing ----------------
  const ci = useMemo(() => caps.findIndex((c) => t >= c.start && t < c.end), [caps, t]);
  const [sel, setSel] = useState(-1);
  const selectCap = (i) => { setSel(i); if (capsRef.current[i]) seek(capsRef.current[i].start); };
  const playCap = i => { const c = capsRef.current[i], v = vref.current; if (!c || !v || c.end <= c.start) return; if (clipIndex === i && !v.paused) { v.pause(); return; } setSel(i); seek(c.start); setClipIndex(i); segmentEnd.current = Math.min(c.end, Number.isFinite(v.duration) ? v.duration : c.end); v.play().catch(e => { segmentEnd.current = null; setClipIndex(null); setErr(friendlyError(e)); }); };
  const onText = (i, v) => commit(capsRef.current.map((c, j) => (j === i ? setText(c, v) : c)), 't' + i);
  const onTime = (i, s, e) => commit(setTimes(capsRef.current, i, s, e, dur || Infinity), 'time' + i);
  const onSplit = (i) => commit(splitCap(capsRef.current, i));
  const onMerge = (i) => commit(mergeNext(capsRef.current, i));
  const onDel = (i) => { commit(removeCap(capsRef.current, i)); setSel(-1); };
  const onAdd = (i) => {
    const next = addAfter(capsRef.current, i, dur || Infinity);
    if (next === capsRef.current) setNote('No free gap here. Shorten a neighbouring caption first.'); else { commit(next); setSel(i + 1); }
  };
  const tlBase = useRef({ g: '', s: 0, e: 0 });
  const onTl = (i, mode, d, g) => {
    const c = capsRef.current[i]; if (!c) return;
    const D = dur || Infinity;
    if (tlBase.current.g !== g) tlBase.current = { g, s: c.start, e: c.end }; // values at the start of this drag
    const b = tlBase.current;
    const next = mode === 'm' ? moveCap(capsRef.current, i, b.s + d, D) : mode === 'l' ? setTimes(capsRef.current, i, b.s + d, b.e, D) : setTimes(capsRef.current, i, b.s, b.e + d, D);
    commit(next, g);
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
    trackDrag(e, (m) => setPos({ x: Math.min(100, Math.max(0, s.x + ((m.clientX - s.px) / r.width) * 100)), y: Math.min(100, Math.max(0, s.y + ((m.clientY - s.py) / r.height) * 100)) }));
  };
  const startResize = (e) => {
    const s = { px: e.clientX, sc: scale };
    trackDrag(e, (m) => setScale(Math.round(Math.min(250, Math.max(30, s.sc + (m.clientX - s.px) * 0.6)))));
  };

  const cur = caps[ci];
  const dev = captionLang === 'hi' || caps.some(c => c.words.some(w => /[\u0900-\u097f]/.test(w.t)));
  const fname = dev && !FONTS[st.font].dev ? 'Hind' : st.font;
  const F = FONTS[fname];
  const fs = vh * 0.06 * (scale / 100);
  const hl = st.c2.toLowerCase() !== st.c1.toLowerCase();
  const ai = cur ? cur.words.findIndex(w => t >= w.s && t < w.e) : -1;
  const revealed = cur ? cur.words.filter(w => t >= w.s).length : 0;
  const shown = cur ? (st.anim === 'reveal' ? cur.words.slice(0, revealed) : cur.words) : [];
  const upd = (k, v) => setSt((s) => ({ ...s, [k]: v }));
  const out = outSize(frame, quality, dims.w, dims.h);
  const [fontRevision, setFontRevision] = useState(0);
  useEffect(() => { let alive = true; ensureFonts([fname]).then(() => { if (alive) setFontRevision(n => n + 1); }); return () => { alive = false; }; }, [fname]);
  const measure = useMemo(() => typeof document === 'undefined' ? null : makeMeasure(), []);
  const layout = useMemo(() => cur && measure ? captionLayout(shown, st, fname, F.w, out.W, out.H, scale, measure) : null, [cur, revealed, st, fname, F.w, out.W, out.H, scale, measure, fontRevision]);
  const displayScale = vh / out.H;
  const motion = captionMotion(st.anim, cur ? t - cur.start : 0);


  const header = (
    <header className={"top" + (file ? " editor-top" : "")}>
      <span className="brand"><i className="logo" />CaptionForge</span>
      {file && <div className="nav-preview-controls"><select className="nav-frame" aria-label="Video frame" title="Video frame" value={frameId} onChange={e => setFrameId(e.target.value)}>{FRAMES.map(f => <option key={f.id} value={f.id}>{f.name}</option>)}</select><button className="btn ghost sm" title={largePreview ? "Compact preview" : "Large preview"} aria-label={largePreview ? "Compact preview" : "Large preview"} aria-pressed={largePreview} onClick={() => setLargePreview(v => !v)}><HeaderIcon name={largePreview ? "minimize" : "expand"} /></button><button className="btn ghost sm mobile-preview-toggle" title={previewHidden ? "Show video" : "Hide video"} aria-label={previewHidden ? "Show video" : "Hide video"} aria-expanded={!previewHidden} onClick={() => setPreviewHidden(v => !v)}><HeaderIcon name={previewHidden ? "eye" : "eyeOff"} /></button></div>}
      <div className="row tight top-actions">
        <ThemeToggle /><button className="btn ghost sm feedback-trigger" onClick={() => { setFeedbackStatus(''); setFeedbackOpen(true); }}>Feedback</button>
        {file && <>


          <button className="btn ghost sm header-new" disabled={!!busy} onClick={leaveProject}><span className="header-new-full">New video</span><span className="header-new-short">New</span></button>
          <button className="btn ghost sm header-desktop" disabled={!caps.length || !!busy} onClick={() => save(new Blob([toSRT(caps)], { type: 'text/plain;charset=utf-8' }), 'captions.srt')}>SRT</button>
          <button className="btn sm" disabled={!caps.length || (!!busy && !exporting)} onClick={() => { if (!exporting) setExportError(''); setExportOpen(true); }}>Export</button>
        </>}
        {file && <div className="header-menu-wrap" ref={headerMenuRef}>
          <button type="button" className="btn ghost sm header-menu-toggle" aria-label={headerMenu ? 'Close more options' : 'Open more options'} aria-expanded={headerMenu} aria-controls="header-more-options" onClick={() => setHeaderMenu(v => !v)}>
            <HeaderIcon name={headerMenu ? 'close' : 'menu'} />
          </button>
          {headerMenu && <div className="header-menu" id="header-more-options">
            <div className="header-menu-title">More options</div><div className="menu-theme"><span>Appearance</span><ThemeToggle /></div><button type="button" disabled={!!busy} onClick={leaveProject}>New video</button>
            {file && <>
              <button type="button" onClick={() => { setFeedbackOpen(true); setHeaderMenu(false); }}>Feedback</button><button type="button" disabled={!!busy} onClick={() => { setPanel('projects'); refreshProjects(); setHeaderMenu(false); }}>My Projects</button><button type="button" disabled={!hist.past.length} onClick={() => { undo(); setHeaderMenu(false); }}><HeaderIcon name="undo" />Undo</button>
              <button type="button" disabled={!hist.future.length} onClick={() => { redo(); setHeaderMenu(false); }}><HeaderIcon name="redo" />Redo</button>
              {note && <button type="button" onClick={() => { setNoteOpen(true); setHeaderMenu(false); }}>Last caption message</button>}
              {err && <button type="button" onClick={() => { setErrorOpen(true); setHeaderMenu(false); }}>Last error</button>}
              {reviewWarnings.length > 0 && <button type="button" onClick={() => { setWarningOpen(true); setHeaderMenu(false); }}>Timing review ({reviewWarnings.length})</button>}
              <div className="header-menu-divider" />
              <button type="button" disabled={!caps.length || !!busy} onClick={() => { save(new Blob([toSRT(caps)], { type: 'text/plain;charset=utf-8' }), 'captions.srt'); setHeaderMenu(false); }}><HeaderIcon name="download" />Download SRT</button>
            </>}
          </div>}
        </div>}
      </div>
    </header>
  );
  const cachedExport = exportResult && exportResult.file === file && exportResult.signature === exportSignature ? exportResult : null;
  const closeExport = () => { setExportOpen(false); };
  useEffect(() => {
    if (!exportOpen) return;
    const escape = e => { if (e.key === 'Escape') setExportOpen(false); };
    window.addEventListener('keydown', escape);
    return () => window.removeEventListener('keydown', escape);
  }, [exportOpen, exporting]);
  const dialogs = (
    <>
      {exportOpen && <div className="modal export-modal" onClick={closeExport}>
        <div className="sheet export-sheet" role="dialog" aria-modal="true" aria-label="Export video" onClick={e => e.stopPropagation()}>
          <button type="button" className="x export-close" onClick={closeExport} aria-label="Close export dialog" title="Close export dialog"><HeaderIcon name="close" /></button>
          <h3>{exporting ? 'Exporting video' : cachedExport ? 'Video ready' : 'Export video'}</h3>
          <div className="export-options">{['original', 720, 1080, 2160].map(q => {
            const size = outSize(frame, q, dims.w, dims.h);
            return <button type="button" key={q} disabled={exporting} aria-pressed={quality === q} className={'tab' + (quality === q ? ' on' : '')} onClick={() => { setQuality(q); setExportError(''); }}><strong>{q === 'original' ? 'Original' : q === 2160 ? '4K' : `${q}p`}</strong><small>{size.W} × {size.H}</small></button>;
          })}</div>
          <p className="mute">High quality MP4 · CRF 18 · original audio. Higher resolutions take longer.</p>
          {exporting ? <div role="status" aria-live="polite"><p>{busy}</p><div className="bar"><i style={{ width: `${prog * 100}%` }} /></div><p>{Math.min(99, Math.round(prog * 100))}% · Keep this tab open.</p><button type="button" className="btn ghost wide" onClick={closeExport}>Continue editing</button><button type="button" className="btn ghost wide export-cancel" disabled={exportCancelling || !exportJob.current} onClick={cancelExport}>{exportCancelling ? "Cancelling…" : "Cancel export"}</button><DonateCard title="Rendering… support while you wait ☕" /></div> : cachedExport ? <><p role="status">Video exported successfully. Download it here without rendering again.</p><p className="mute">{cachedExport.name} · {(cachedExport.blob.size / 1048576).toFixed(1)} MB</p><button className="btn wide" onClick={() => save(cachedExport.blob, cachedExport.name)}>Download video</button><button className="btn ghost wide" onClick={closeExport}>Back to editing</button></> : <button className="btn wide" disabled={!!busy || !caps.length} onClick={exportMp4}>Export video</button>}
          {exportError && <p role="alert" className="export-error">{exportError}</p>}
        </div>
      </div>}
      {warningOpen && <div className="modal ux-modal" onClick={() => setWarningOpen(false)}><div className="sheet" role="dialog" aria-modal="true" aria-label="Caption warnings" onClick={e => e.stopPropagation()}><button className="x" onClick={() => setWarningOpen(false)} aria-label="Close">×</button><h3>Caption review</h3><p>Review original timing details and add missing text using the caption editor.</p><ul>{reviewWarnings.map((w, i) => <li key={i}><b>{w.text || '(empty text)'}</b> · {w.reasons.join(', ')} · {w.originalTimestamp?.map(v => Number.isFinite(v) ? v : 'unknown').join(' – ')} s{w.omitted ? ' · Not placed' : ''}</li>)}</ul><div className="review-actions"><button className="btn sm" onClick={() => { setPanel('caps'); setWarningOpen(false); }}>Review captions</button><button className="btn ghost sm" onClick={() => { setPanel('gen'); setWarningOpen(false); }}>Regenerate options</button><button className="btn ghost sm" onClick={() => { setReviewWarnings([]); setWarningOpen(false); }}>Dismiss details</button></div></div></div>}
      {feedbackOpen && <div className="modal ux-modal" onClick={() => setFeedbackOpen(false)}><form className="sheet feedback-form" role="dialog" aria-modal="true" aria-label="Feedback" onClick={e => e.stopPropagation()} onSubmit={async e => { e.preventDefault(); try { await putLocal('cache', 'feedback:' + Date.now(), { rating, feedback, created: Date.now() }); setFeedbackStatus('Feedback saved on this device. Online submission is not connected yet.'); setRating(0); setFeedback(''); } catch { setFeedbackStatus('Could not save feedback. Please retry.'); } }}><button type="button" className="x" aria-label="Close" onClick={() => setFeedbackOpen(false)}>×</button><h3>Help us improve</h3><p className="mute">How was your editing experience?</p><div className="rating-row" role="group" aria-label="Rating">{[1, 2, 3, 4, 5].map(n => <button type="button" key={n} aria-label={`${n} stars`} aria-pressed={rating === n} className={'btn ghost' + (n <= rating ? ' rated' : '')} onClick={() => setRating(n)}>★</button>)}</div><label htmlFor="feedback-text">Your suggestions</label><textarea id="feedback-text" className="capin" rows={5} maxLength={2000} value={feedback} onChange={e => setFeedback(e.target.value)} placeholder="What could be easier?" /><button className="btn wide" disabled={!rating}>Save feedback</button><p className="mute">Stored locally for now; not sent to the team.</p><p role="status">{feedbackStatus}</p></form></div>}
      <DonateModal open={donate} onClose={() => setDonate(false)} />
    </>
  );

  // ---------------- landing ----------------
  if (!file) return (
    <>
      {header}
      <main className="hero">
        <span className="pill">Free · Original · Hinglish · Multilingual</span>
        {busy && <p role="status">{busy}</p>}{storageNote && <p role="alert">{storageNote}</p>}
        <h1>Make every word <em>worth watching.</em></h1>
        <p>Upload a video, get word-by-word animated subtitles, pick Shorts, Reels or YouTube frame, then export in full quality.</p>
        <label className="drop" onDragOver={(e) => e.preventDefault()} onDrop={(e) => { e.preventDefault(); pick(e.dataTransfer.files[0]); }}>
          <input type="file" accept="video/*" hidden onChange={(e) => pick(e.target.files[0])} />
          <span className="upload-icon" aria-hidden="true">↑</span><b>Drop a video here</b><div className="mute">Drag and drop your video, or browse your files.</div><span className="upload-cta">Choose video <span aria-hidden="true">↗</span></span>
        </label>
        <section className="local-projects"><h2>My Projects</h2><p className="mute">Saved on this device. Clearing browser data may remove projects.</p>{!projects.length && <p>No saved projects yet.</p>}{[...projects].sort((a, b) => b.updated - a.updated).map(p => <div className="local-project" key={p.id}><span className="project-symbol" aria-hidden="true">▣</span><div className="project-info"><strong title={p.name}>{p.name}</strong><small>{(p.size / 1048576).toFixed(1)} MB · {p.hist?.cur?.length || 0} captions</small><small>{p.updated ? new Date(p.updated).toLocaleString() : ""}</small><details><summary>Project ID</summary><code className="project-id">{p.id}</code></details></div><button className="btn sm" disabled={!!busy} onClick={() => resume(p.id)}>Continue</button><button className="btn ghost sm" disabled={!!busy} onClick={async () => { if (window.confirm('Delete this local project and its caption cache?')) try { await deleteProject(p.id); refreshProjects(); } catch { setStorageNote('Could not delete project.'); } }}>Delete</button></div>)}</section><ul className="feats"><li>{STYLES.length} caption presets</li><li>Edit text and timing</li><li>9:16 · 1:1 · 4:5 · 16:9</li><li>Same look in export</li></ul>
        <section className="feature-section"><h2>Everything you need to caption your videos</h2><p className="mute">Free editor · optional donations</p><div className="feature-grid">{[['Automatic captions', 'Generate word-by-word subtitles.'], ['Multilingual', 'Original, Hinglish and translated captions.'], ['Caption studio', `${STYLES.length} styles, fonts and animations.`], ['Flexible frames', 'Shorts, Reels, square and landscape.'], ['Local projects', 'Resume saved edits on this device.'], ['Export', 'MP4 video and SRT subtitles.']].map(([title, desc]) => <article key={title}><strong>{title}</strong><p>{desc}</p></article>)}</div></section><div className="hero-section-label">A little style goes a long way</div><div className="hero-samples" aria-label="Caption style examples"><span>MAKE IT <b>COUNT.</b></span><span>Tell your <b>story.</b></span><span>every <b>word</b> matters</span></div><DonateCard />
      </main>
      {dialogs}
    </>
  );

  // ---------------- editor ----------------
  return (
    <>
      {header}
      <div className={"app" + (largePreview ? " preview-expanded" : "") + (previewHidden ? " preview-hidden" : "")}>
        <section className="stagecol">

          <div ref={previewRef} className={'preview-sticky' + (fullPreview ? ' actual-full-preview' : '') + (rotateStage ? ' rotated-preview' : '') + (fullPreview && !playerControls ? ' controls-hidden' : '')} style={{ '--preview-ratio': ratio }} role={fullPreview ? 'dialog' : undefined} aria-modal={fullPreview || undefined} aria-label={fullPreview ? 'Fullscreen video preview' : undefined}>
            <div className="player-plane">
              {fullPreview && <div className="full-preview-top"><span>Video preview · {frame.name}</span><div className="full-preview-actions">{ratio > 1 && <button type="button" onClick={rotatePreview} aria-label={rotatePreviewOn ? "Restore upright preview" : "Rotate preview"} title={rotatePreviewOn ? "Restore upright preview" : "Rotate preview"} aria-pressed={rotatePreviewOn}><HeaderIcon name="rotate" /></button>}<button type="button" className="full-preview-close" onClick={closePreview} aria-label="Close fullscreen preview"><HeaderIcon name="close" /></button></div></div>}
              <div className="vw" ref={box} style={{ '--ratio': ratio, aspectRatio: ratio }}>
                {framed && fit === 'blur' && <video ref={bgRef} className="vfill blur" src={url} muted playsInline aria-hidden="true" />}
                <video ref={vref} className={'vfill ' + (framed && fit === 'fill' ? 'cover' : 'contain')} src={url} playsInline preload="metadata" onClick={previewTap}
                  onLoadedMetadata={(e) => { setDur(e.currentTarget.duration); setDims({ w: e.currentTarget.videoWidth, h: e.currentTarget.videoHeight }); }}
                  onPlay={() => setPlaying(true)} onPause={() => { setPlaying(false); segmentEnd.current = null; setClipIndex(null); }} />
                {seekNotice && <div key={seekNotice.id} className={"seek-feedback " + (seekNotice.action ? "seek-center" : seekNotice.side < 0 ? "seek-left" : "seek-right")} role="status"><HeaderIcon name={seekNotice.action || (seekNotice.side < 0 ? "undo" : "redo")} />{!seekNotice.action && <span>{seekNotice.side < 0 ? "−10s" : "+10s"}</span>}</div>}
                {cur && layout && layout.lines.length > 0 && (
                  <div className={'cap' + (drag ? ' drag' : '')} onPointerDown={fullPreview ? undefined : startMove}
                    style={{
                      left: `${pos.x}%`, top: `${pos.y}%`, width: layout.width * displayScale, height: layout.height * displayScale,
                      fontFamily: `'${fname}', 'Hind', sans-serif`, fontSize: layout.px * displayScale, fontWeight: F.w, lineHeight: 1.15,
                      color: st.c1, WebkitTextStroke: st.sw ? `${fs * st.sw}px ${st.stroke}` : 0, paintOrder: 'stroke fill'
                    }}>
                    <div style={{ position: 'absolute', inset: 0, opacity: motion.opacity, transform: `translateY(${motion.dy * vh}px) scale(${motion.scale})`, background: st.box || 'transparent', borderRadius: st.box ? fs * .3 : 0 }}>
                      {layout.lines.flatMap(line => line.words.map(item => {
                        const w = item.word, on = t >= w.s && t < w.e;
                        return <span key={item.index} style={{
                          position: 'absolute', whiteSpace: 'pre', left: `calc(50% + ${item.x * displayScale}px)`, top: `calc(50% + ${line.y * displayScale}px)`,
                          transform: `translate(-50%, -50%) scale(${wordScale(st.anim, t - w.s, on)})`, color: on && hl ? st.c2 : st.c1, opacity: st.dim && !on ? .6 : 1,
                          textShadow: [st.shadow > 0 ? `0 ${fs * st.shadow}px ${fs * st.shadow * .6}px #0009` : '', st.glow && (st.glowStrength ?? 100) > 0 ? `0 0 ${fs * .5 * (st.glowStrength ?? 100) / 100}px ${st.c2}` : ''].filter(Boolean).join(', ') || 'none'
                        }}>{item.text}</span>;
                      }))}
                    </div>
                    {!fullPreview && <span className="hdl" onPointerDown={startResize} />}
                  </div>
                )}
              </div>

              <div className="ctl">
                <button className="ib round" onClick={() => { showFeedback({ action: playing ? "pause" : "play" }); toggle(); }} aria-label={playing ? 'Pause' : 'Play'}><HeaderIcon name={playing ? "pause" : "play"} /></button>
                <input type="range" min="0" max={dur || 0} step="0.01" value={Math.min(t, dur || 0)} onChange={(e) => seek(+e.target.value)} aria-label="Seek" />
                <span className="mute tnum">{fmt(t)} / {fmt(dur || 0)}</span>
                {<button hidden={fullPreview} type="button" className="ib full-preview-trigger" onClick={openPreview} aria-label="Open fullscreen video preview" title="Fullscreen preview"><HeaderIcon name="fullscreen" /></button>}
              </div>
            </div>
          </div>
          {caps.length > 0 && <><Timeline caps={caps} duration={dur} t={t} sel={sel >= 0 ? sel : ci} onSelect={setSel} onSeek={seek} onEdit={onTl} /></>}

          {busy && (
            <div className="busy" role="status" aria-live="polite"><div className="mute">{busy}</div><div className="bar"><i style={{ width: `${prog * 100}%` }} /></div>{exporting && <><button type="button" className="btn ghost sm export-cancel" disabled={exportCancelling || !exportJob.current} onClick={cancelExport}>{exportCancelling ? "Cancelling…" : "Cancel export"}</button><DonateCard title="Rendering… support while you wait ☕" /></>}</div>
          )}
          {err && !errorDismissed && <EditorNotice kind="error" text={err} onOpen={() => setErrorOpen(true)} onDismiss={() => setErrorDismissed(true)} />}
          {note && !noteDismissed && <EditorNotice text={note} onOpen={() => setNoteOpen(true)} onDismiss={() => setNoteDismissed(true)} />}
          {reviewWarnings.length > 0 && !reviewDismissed && <EditorNotice kind="warning" text={`${reviewWarnings.length} flagged entries · ${reviewWarnings.filter(w => w.omitted).length} not placed · Review recommended`} onOpen={() => setWarningOpen(true)} onDismiss={() => setReviewDismissed(true)} />}
          {note && noteOpen && <div className="modal ux-modal" onClick={() => setNoteOpen(false)}><div className="sheet" role="dialog" aria-modal="true" aria-label="Caption message" onClick={e => e.stopPropagation()}><button className="x" aria-label="Close" onClick={() => setNoteOpen(false)}>×</button><h3>Caption message</h3><p>{note}</p><button className="btn wide" onClick={() => setNoteOpen(false)}>Done</button></div></div>}
          {err && errorOpen && <div className="modal ux-modal" onClick={() => setErrorOpen(false)}><div className="sheet" role="dialog" aria-modal="true" aria-label="Error details" onClick={e => e.stopPropagation()}><button className="x" aria-label="Close" onClick={() => setErrorOpen(false)}>×</button><h3>Error details</h3><p>{err}</p><button className="btn wide" onClick={() => setErrorOpen(false)}>Done</button></div></div>}

        </section>

        <section className="panel">
          <div className="tabs" role="tablist">
            {[['gen', 'Generate'], ['caps', 'Captions'], ['style', 'Style'], ['frame', 'Frame'], ['projects', 'My Projects']].map(([k, n]) => (
              <button key={k} role="tab" aria-selected={panel === k} className={'tab' + (panel === k ? ' on' : '')} onClick={() => { setPanel(k); if (k === 'projects') refreshProjects(); }}>{n}</button>
            ))}
          </div>

          {panel === 'projects' && <div className="pbody"><h3>My Projects</h3><p className="mute">Projects are stored on this device. Save and return to the project library to switch videos.</p><p role="status">{storageNote || (saving ? 'Saving…' : 'Auto-save enabled for local projects')}</p>{savedExport && <div className="local-project"><div><strong>Last exported video</strong><small>{savedExport.name}</small></div><button className="btn sm" onClick={() => save(savedExport.blob, savedExport.name)}>Download</button></div>}{projects.map(p => <div className="local-project" key={p.id}><span className="project-symbol" aria-hidden="true">▣</span><div className="project-info"><strong>{p.name}</strong><small>{p.id === projectId ? 'Current project' : `${p.hist?.cur?.length || 0} captions`}</small><small>{p.updated ? new Date(p.updated).toLocaleString() : ""}</small><details><summary>Project ID</summary><code className="project-id">{p.id}</code></details></div></div>)}<button className="btn wide" disabled={!!busy} onClick={leaveProject}>Save & open project library</button></div>}
          {panel === 'gen' && (
            <div className="pbody">
              <div className="project-status" role="status">{storageNote || (saving ? "Saving project…" : projectId ? "Local project · auto-save enabled" : "Session only · not saved")}</div><div className="lbl">Caption language</div>
              <select value={lang} disabled={!!busy} onChange={(e) => setLang(e.target.value)}>{LANGS.map(([v, n]) => <option key={v} value={v}>{n}</option>)}</select>
              <div className="lbl">Engine</div>
              <div className="chip">Deepgram · Gemini for Hinglish · Azure for translation</div>
              <button className="btn wide" disabled={!!busy} onClick={generate}>{caps.length ? 'Apply caption language' : 'Generate captions'}</button>
              {caps.length > 0 && <p className="mute">Applying a language replaces current edits. Saved transcription is reused when available.</p>}
            </div>
          )}

          {panel === 'caps' && (
            <div className="pbody">
              {caps.length ? (
                <>
                  <div className="row tight"><button className="btn ghost sm" onClick={() => onAdd(-1)}>+ Add at start</button><span className="mute">{caps.length} captions · edit text, times, split or merge</span></div>
                  {liveIssues.some(items => items.length) && <div className="live-review review-summary" role="status"><strong className="review-heading"><span aria-hidden="true">⚠</span> {liveIssues.filter(items => items.length).length} captions need timing review</strong><div>Check the highlighted captions below. Edit their times to resolve the warnings.</div></div>}
                  {caps.map((c, i) => (
                    <CapRow key={i} cap={c} i={i} issues={liveIssues[i]} active={i === ci || i === sel} isLast={i === caps.length - 1}
                      clipPlaying={playing && clipIndex === i} onSelect={selectCap} onPlay={playCap} onText={onText} onTime={onTime} onSplit={onSplit} onMerge={onMerge} onDel={onDel} onAdd={onAdd} />
                  ))}
                </>
              ) : <p className="mute">Generate captions first, then edit them here.</p>}
            </div>
          )}

          {panel === 'style' && (
            <div className="pbody style-body">
              <nav className="mobile-style-nav" aria-label="Style sections">{[["style-presets", "Styles"], ["style-fonts", "Fonts"], ["style-motion", "Motion"], ["style-controls", "Adjust"]].map(([id, label]) => <button key={id} type="button" className="tab" onClick={() => document.getElementById(id)?.scrollIntoView({ block: "start" })}>{label}</button>)}</nav><div id="style-presets" className="style-heading"><b>Caption studio</b><span className="mute">{STYLES.length} free looks</span></div>
              <div className="style-tool-anchor"><div className="style-tools"><input id="style-sample" aria-label="Try your own sample text" title="Try your own sample text" className="capin" value={sample} maxLength={60} onChange={e => setSample(e.target.value)} />
                <button type="button" className="ib style-search-toggle" aria-label="Search styles" aria-expanded={styleSearchOpen} aria-controls="style-search-field" onClick={() => setStyleSearchOpen(v => !v)}><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true"><circle cx="10.5" cy="10.5" r="6.5" /><path d="m16 16 5 5" /></svg>{styleSearch && <span className="search-active-dot" />}</button></div>
                <div className={'style-search-wrap' + (styleSearchOpen ? ' is-open' : '')}><input id="style-search-field" className="capin style-search" aria-label="Search styles" placeholder="Search style or font…" value={styleSearch} onChange={e => setStyleSearch(e.target.value)} onKeyDown={e => { if (e.key === "Escape" || e.key === "Enter") setStyleSearchOpen(false); }} />{styleSearch && <button type="button" className="ib" aria-label="Clear style search" onClick={() => setStyleSearch('')}>×</button>}<button type="button" className="ib style-search-done" aria-label="Close search" onClick={() => setStyleSearchOpen(false)}><HeaderIcon name="close" /></button></div></div>
              <div className="style-filters">{[['all', 'All'], ['clean', 'Normal'], ['bold', 'Viral'], ['premium', 'Premium'], ['signature', 'Signature'], ['cinematic', 'Cinema'], ['animated', 'Animated'], ['hindi', 'Hindi']].map(([id, label]) => <button key={id} className={'tab' + (styleGroup === id ? ' on' : '')} onClick={() => setStyleGroup(id)}>{label}</button>)}</div>
              <p className="preset-help">Tap a style to apply it; preview motion below. Select a look to apply it to your video.</p><div className="grid style-grid">
                {STYLES.filter(s => (styleGroup === 'all' || s.group === styleGroup || (styleGroup === 'animated' && s.anim !== 'none') || (styleGroup === 'hindi' && FONTS[s.font].dev)) && `${s.name} ${s.font}`.toLowerCase().includes(styleSearch.toLowerCase())).map((s) => (
                  <button key={s.id} className={'sty' + (st.id === s.id ? ' on' : '')} onClick={() => setSt(s)} aria-label={s.name} aria-pressed={st.id === s.id}
                    style={{
                      fontFamily: `'${s.font}', sans-serif`, fontWeight: FONTS[s.font].w, textTransform: s.upper ? 'uppercase' : 'none', fontSize: 17, color: s.c1,
                      background: 'var(--card)', borderRadius: 12, WebkitTextStroke: s.sw ? `${s.sw * 12}px ${s.stroke}` : 0, paintOrder: 'stroke fill',
                      textShadow: s.glow ? `0 0 8px ${s.c2}` : 'none'
                    }}>
                    <span className="preset-stage"><span className={'preset-sample motion-' + s.anim} style={{ background: s.box || 'transparent', borderRadius: s.box ? 6 : 0, padding: s.box ? '4px 6px' : 0 }}>{(s.group === 'hindi' && sample === 'Make every word count' ? 'अपनी कहानी खुद लिखो' : sample.trim() || 'Make every word count').split(/\s+/).map((w, i) => <span key={i} className="sample-word" style={{ color: i === 1 ? s.c2 : s.c1, opacity: s.dim && i !== 1 ? .6 : 1 }}>{w}{' '}</span>)}</span></span><small className="preset-name">{s.name}</small><span className="preset-meta">{s.font} · {ANIMS.find(([id]) => id === s.anim)?.[1]}</span>
                  </button>
                ))}
              </div>
              <div id="style-fonts" className="lbl">Font {dev && <span>· Hindi uses a Devanagari-compatible font</span>}</div>
              <div className="font-picker" role="group" aria-label="Caption font">
                {Object.entries(FONTS).map(([f, info]) => {
                  const unavailable = dev && !info.dev;
                  return <button type="button" key={f} disabled={unavailable} aria-pressed={fname === f} className={'font-choice ' + (fname === f ? 'on' : '')} onClick={() => upd('font', f)}>
                    <span className="font-demo" style={{ fontFamily: `"${f}", sans-serif`, fontWeight: info.w }}>{info.dev && dev ? 'नमस्ते' : 'Aa 123'}</span>
                    <small>{f}</small>{unavailable && <span className="font-note">Latin only</span>}
                  </button>;
                })}
              </div>
              <div className="gallery-heading"><div className="lbl">Animation</div><button type="button" className="gallery-pause" aria-pressed={motionPaused} onClick={() => setMotionPaused(v => !v)}>{motionPaused ? 'Play previews' : 'Pause previews'}</button></div>
              <div id="style-motion" ref={motionGallery} className={'motion-picker live-motion ' + (motionVisible && !motionPaused ? 'is-playing' : '')}>{ANIMS.map(([v, n]) => <button type="button" key={v} aria-pressed={st.anim === v} className={'motion-choice ' + (st.anim === v ? 'on' : '')} onClick={() => { upd('anim', v); setMotionReplay(k => k + 1); }}><span className={'motion-demo motion-' + v} key={st.anim === v ? motionReplay : 0}><span className="sample-word">{v === 'reveal' ? 'Go' : 'Aa'}</span>{v === 'reveal' && <span className="reveal-second"> now</span>}</span><small>{n}</small></button>)}</div>
              <div id="style-controls" className="lbl">Text size {scale}%</div>
              <input type="range" min="30" max="250" value={scale} onChange={(e) => setScale(+e.target.value)} />
              <div className="lbl">Outline {Math.round(st.sw * 100)}%</div>
              <input type="range" min="0" max="30" value={Math.round(st.sw * 100)} onChange={(e) => upd('sw', +e.target.value / 100)} />
              <label className="lbl" htmlFor="caption-shadow">Text shadow {Math.round((st.shadow ?? 0) * 100)}%</label><input id="caption-shadow" type="range" min="0" max="30" value={Math.round((st.shadow ?? 0) * 100)} onChange={e => upd('shadow', +e.target.value / 100)} />
              <label className="lbl" htmlFor="caption-glow">Glow strength {st.glowStrength ?? 100}%</label><input id="caption-glow" type="range" min="0" max="100" value={st.glowStrength ?? 100} onChange={e => setSt(prev => ({ ...prev, glow: +e.target.value > 0, glowStrength: +e.target.value }))} />
              <div className="lbl">Position X / Y (%) — or drag the caption on the video</div>
              <div className="f"><input type="number" min="0" max="100" value={Math.round(pos.x)} onChange={(e) => setPos({ ...pos, x: +e.target.value })} />
                <input type="number" min="0" max="100" value={Math.round(pos.y)} onChange={(e) => setPos({ ...pos, y: +e.target.value })} />
                <button className="btn ghost sm" onClick={() => setPos({ x: 50, y: 72 })}>Reset</button></div>
              <div className="lbl">Colours: text · highlight · outline{st.box ? ' · box' : ''}</div>
              <div className="f">
                <input type="color" value={st.c1} onChange={(e) => upd('c1', e.target.value)} aria-label="Text colour" />
                <input type="color" value={st.c2} onChange={(e) => upd('c2', e.target.value)} aria-label="Highlight colour" />
                <input type="color" value={st.stroke} onChange={(e) => upd('stroke', e.target.value)} aria-label="Outline colour" />
                {st.box && <input type="color" value={st.box} onChange={(e) => upd('box', e.target.value)} aria-label="Box colour" />}
              </div>
              <div className="chips">
                <label className="chk">Text case <select value={st.textCase ?? (st.upper ? "upper" : "original")} onChange={e => upd("textCase", e.target.value)}><option value="original">Original</option><option value="upper">UPPERCASE</option><option value="lower">lowercase</option></select></label>
                <label className="chk"><input type="checkbox" checked={st.dim} onChange={(e) => upd('dim', e.target.checked)} />Dim other words</label>
                <label className="chk"><input type="checkbox" checked={st.glow} onChange={(e) => upd('glow', e.target.checked)} />Glow</label>
                <label className="chk"><input type="checkbox" checked={!!st.box} onChange={(e) => upd('box', e.target.checked ? '#111111' : null)} />Box</label>
              </div>
              <button className="btn ghost sm" onClick={() => setSt(STYLES.find((s) => s.id === st.id) || STYLES[0])}>Reset style</button>
            </div>
          )}

          {panel === 'frame' && (
            <div className="pbody">
              <div className="lbl">Frame</div>
              <div className="frames">
                {FRAMES.map((f) => (
                  <button key={f.id} className={'frm' + (frameId === f.id ? ' on' : '')} onClick={() => setFrameId(f.id)}>
                    <span className="shape" style={{ aspectRatio: f.w ? f.w / f.h : dims.w / dims.h }} /><b>{f.name}</b><small>{f.sub}</small>
                  </button>
                ))}
              </div>
              <div className="lbl">When the video does not fill the frame</div>
              <div className="chips">{FITS.map(([v, n]) => <button key={v} disabled={!framed} className={'tab' + (fit === v && framed ? ' on' : '')} onClick={() => setFit(v)}>{n}</button>)}</div>
              <div className="lbl">Quality</div>
              <div className="chips">{['original', 720, 1080, 2160].map((q) => <button key={q} className={'tab' + (quality === q ? ' on' : '')} onClick={() => setQuality(q)}>{q === 'original' ? 'Original' : q === 2160 ? '4K' : `${q}p`}</button>)}</div>
              <p className="mute">Output: {out.W}×{out.H} · MP4 · CRF 18 · original audio</p>
              <button className="btn wide" disabled={!caps.length || (!!busy && !exporting)} onClick={() => { if (!exporting) setExportError(''); setExportOpen(true); }}>Export video</button>
              <DonateCard />
            </div>
          )}
        </section>
      </div>
      {dialogs}
    </>
  );
}
