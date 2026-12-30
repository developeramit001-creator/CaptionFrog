'use client';
// Small pieces shared by the editor tools and the tool pages: one icon set, one job runner, one look.
import { useEffect, useRef, useState } from 'react';

// 24×24 line icons, all drawn with the same stroke so they sit together.
const PATHS = {
  captions: <><rect x="3" y="5" width="18" height="14" rx="2.5" /><path d="M7 15h4M15 15h2M7 11h2M13 11h4" /></>,
  noise: <path d="M3 10v4M7 6v12M11 3v18M15 8v8M19 5v14M22.5 10v4" />,
  text: <><path d="M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8z" /><path d="M14 3v5h5M9 13h6M9 17h6" /></>,
  music: <><path d="M9 18V5l11-2v13" /><circle cx="6" cy="18" r="3" /><circle cx="17" cy="16" r="3" /></>,
  frame: <><path d="M6 2v14a2 2 0 0 0 2 2h14" /><path d="M18 22V8a2 2 0 0 0-2-2H2" /></>,
  download: <path d="M12 3v12M7 11l5 5 5-5M5 21h14" />,
  upload: <path d="M12 16V4M7 9l5-5 5 5M5 20h14" />,
  copy: <><rect x="9" y="9" width="12" height="12" rx="2" /><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1" /></>,
  chevron: <path d="m6 9 6 6 6-6" />,
  arrow: <path d="M5 12h14M13 6l6 6-6 6" />,
  check: <path d="M20 6 9 17l-5-5" />,
  undo: <><path d="M9 14 4 9l5-5" /><path d="M4 9h11a5 5 0 0 1 0 10h-4" /></>,
  video: <><rect x="2" y="6" width="14" height="12" rx="2" /><path d="m16 11 6-4v10l-6-4z" /></>,
};
export const Icon = ({ name, size = 20 }) => <svg className="cft-icon" width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{PATHS[name]}</svg>;

export function save(blob, name) {
  const a = document.createElement('a'), url = URL.createObjectURL(blob);
  a.href = url; a.download = name; document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 60000);
}

export function useBlobUrl(blob) {
  const [url, setUrl] = useState('');
  useEffect(() => {
    if (!blob) { setUrl(''); return undefined; }
    const next = URL.createObjectURL(blob);
    setUrl(next);
    return () => URL.revokeObjectURL(next);
  }, [blob]);
  return url || undefined; // never render src=""
}

// One job at a time, with progress, cancel and retry. lock(stage) may return false to refuse, and is released with lock(null).
export function useJob({ lock, onProgress } = {}) {
  const [job, setJob] = useState(null);
  const [error, setError] = useState(null);
  const [notice, setNotice] = useState('');
  const controller = useRef(null);
  const outer = useRef({}); outer.current = { lock, onProgress };
  useEffect(() => () => controller.current?.abort(), []);
  useEffect(() => {
    if (!job) return undefined;
    const warn = e => { e.preventDefault(); e.returnValue = ''; };
    window.addEventListener('beforeunload', warn);
    return () => window.removeEventListener('beforeunload', warn);
  }, [job]);
  async function run(work, then) {
    if (controller.current) return;
    if (outer.current.lock?.('Starting…') === false) return;
    const abort = new AbortController();
    controller.current = abort;
    setError(null); setNotice(''); setJob({ stage: 'Starting…', progress: null });
    const update = patch => {
      if (abort.signal.aborted) return;
      setJob(j => j && { ...j, ...patch });
      if (patch.stage) outer.current.lock?.(patch.stage);
      if ('progress' in patch) outer.current.onProgress?.(patch.progress || 0);
    };
    try {
      const value = await work({ signal: abort.signal, onStage: stage => update({ stage, progress: null }), onProgress: progress => update({ progress }) });
      abort.signal.throwIfAborted();
      await then(value);
    } catch (e) {
      if (e.name === 'AbortError' || abort.signal.aborted) setNotice('Cancelled. Nothing was changed.');
      else setError({ message: e.message || 'Something went wrong. Please retry.', retry: () => run(work, then) });
    } finally { controller.current = null; setJob(null); outer.current.lock?.(null); outer.current.onProgress?.(0); }
  }
  const cancel = () => controller.current?.abort();
  return { job, error, notice, busy: Boolean(job), run, cancel, setError, setNotice };
}

export function JobStatus({ state }) {
  const { job, error, notice, cancel } = state;
  return <>
    {job && <div className="cft-job" role="status" aria-live="polite">
      <div className="cft-job-line"><span>{job.stage}</span>{job.progress !== null && <span className="tnum">{Math.round(job.progress * 100)}%</span>}</div>
      {job.progress === null ? <progress aria-label={job.stage} /> : <progress value={job.progress} max="1" aria-label={job.stage} />}
      <button type="button" className="btn ghost sm" onClick={cancel}>Cancel</button>
      <small>Keep this tab open. Phones may stop processing in the background.</small>
    </div>}
    {error && <div className="cft-error" role="alert"><span>{error.message}</span>{error.retry && <button type="button" className="btn sm" onClick={error.retry}>Retry</button>}</div>}
    {notice && <p className="cft-note" role="status">{notice}</p>}
  </>;
}

// Segmented choice. options: [[value, label, small?]]
export function Choice({ label, name, value, onChange, options, disabled }) {
  return <fieldset className="cft-choice" disabled={disabled}><legend>{label}</legend>
    <div>{options.map(([id, text, small]) => <label key={id}>
      <input type="radio" name={name} checked={value === id} onChange={() => onChange(id)} />
      <span><b>{text}</b>{small && <small>{small}</small>}</span>
    </label>)}</div>
  </fieldset>;
}

export function Compare({ original, cleaned }) {
  const originalUrl = useBlobUrl(original), cleanedUrl = useBlobUrl(cleaned);
  const a = useRef(null), b = useRef(null);
  const [side, setSide] = useState('cleaned');
  const swap = next => {
    if (next === side) return;
    const from = side === 'original' ? a.current : b.current, to = next === 'original' ? a.current : b.current;
    if (!from || !to) return;
    const playing = !from.paused;
    from.pause();
    const time = from.currentTime;
    if (to.readyState >= 1) to.currentTime = Math.min(time, Number.isFinite(to.duration) ? to.duration : time);
    else to.addEventListener('loadedmetadata', () => { to.currentTime = Math.min(time, Number.isFinite(to.duration) ? to.duration : time); }, { once: true });
    setSide(next);
    if (playing) to.play().catch(() => { });
  };
  return <div className="cft-compare">
    <div className="cft-switch" role="group" aria-label="Before and after">
      {[['original', 'Before'], ['cleaned', 'After']].map(([id, label]) => <button key={id} type="button" aria-pressed={side === id} onClick={() => swap(id)}>{label}</button>)}
    </div>
    <audio ref={a} src={originalUrl} controls preload="metadata" hidden={side !== 'original'} aria-label="Original audio" />
    <audio ref={b} src={cleanedUrl} controls preload="metadata" hidden={side !== 'cleaned'} aria-label="Cleaned audio" />
  </div>;
}

export function AudioResult({ result }) {
  const url = useBlobUrl(result.blob);
  return <div className="cft-result">
    <audio src={url} controls preload="metadata" />
    <button type="button" className="btn cft-btn" onClick={() => save(result.blob, result.name)}><Icon name="download" />Download {result.ext.toUpperCase()} · {(result.blob.size / 1048576).toFixed(1)} MB</button>
  </div>;
}
