'use client';
// One tool per page: choose a file, set one or two options, get the result. The file follows you to other tools and the editor.
import { useEffect, useRef, useState } from 'react';
import { ACCEPT_MEDIA, ACCEPT_VIDEO, DEFAULT_BITRATE, DENOISE_PRESETS, FITS, FRAMES, MP3_BITRATES, baseName, clock, fileSize, frameSize, hasTimes, mediaKind, toSegmentSRT, toTXT, toVTT } from '../../lib/media/format';
import { MAX_DENOISE_SECONDS, extractAudio, noiseNote, reframe, removeNoise } from '../../lib/media/jobs';
import { clearStored, getResult, loadSource, newMediaId, putResult, putSource, saveSource } from '../../lib/media/store';
import { LANGUAGES, LOCAL_TRANSCRIPTION, savedTranscript, transcribeLocally } from '../../lib/media/transcribe';
import { getLocal } from '../../lib/project-db';
import { AudioResult, Choice, Compare, Icon, JobStatus, save, useBlobUrl, useJob } from './ui';
import { TOOLS } from './catalog';
import AdvancedAudio from './AdvancedAudio';
import { noiseSource } from '../../lib/media/noise-source.mjs';
import { defaults } from '../../lib/media/audio-controls.mjs';
import './tools.css';

const MAX_BYTES = 1024 * 1048576;

// The video of the project that is open in the caption editor, if any.
async function editorVideo() {
  const id = window.localStorage.getItem('captionfrog-active-project');
  if (!id) return null;
  const [project, media] = await Promise.all([getLocal('projects', id), getLocal('media', id)]);
  return project && media ? new File([media], project.name, { type: media.type }) : null;
}

export default function ToolWorkspace({ tool, videoOnly = false, audioOnly = false }) {
  const [source, setSource] = useState(null); // the version being worked on, with older versions in .trail
  const [ready, setReady] = useState(false);
  const [done, setDone] = useState(null);
  const [meta, setMeta] = useState({});
  const [drag, setDrag] = useState(false);
  const [fromEditor, setFromEditor] = useState(null);
  const [captions, setCaptions] = useState(undefined);
  const state = useJob();
  const { busy, setError, setNotice } = state;
  const input = useRef(null);
  const sourceId = useRef(null);
  const stored = useRef(true);
  const saved = useRef(new Set());
  const file = source?.file;
  const url = useBlobUrl(file);
  const kind = file ? mediaKind(file) : null;
  const previous = source?.trail?.at(-1);

  useEffect(() => {
    loadSource().then(record => {
      if (record?.file && !(videoOnly && mediaKind(record.file) !== 'video') && !(audioOnly && mediaKind(record.file) !== 'audio') && sourceId.current === null) { sourceId.current = record.id; setSource(record); }
    }).catch(() => { }).finally(() => setReady(true));
    editorVideo().then(setFromEditor).catch(() => { });
  }, [videoOnly, audioOnly]);

  useEffect(() => {
    setCaptions(undefined);
    if (!source) return undefined;
    let live = true;
    savedTranscript(source.file).then(v => live && setCaptions(v)).catch(() => live && setCaptions(null));
    return () => { live = false; };
  }, [source]);

  const unsaved = () => Boolean(previous) && !saved.current.has(source.id);
  const download = () => { saved.current.add(source.id); save(source.file, source.name); };
  const reset = () => { setError(null); setNotice(''); setMeta({}); setDone(null); };

  async function choose(next) {
    if (!next || busy) return;
    const nextKind = mediaKind(next);
    if (audioOnly && nextKind !== 'audio') return setError({ message: 'Please choose an audio file.' });
    if (!nextKind || (videoOnly && nextKind !== 'video')) return setError({ message: videoOnly ? 'Please choose a video file (MP4, MOV, WebM or MKV).' : 'Please choose a video or audio file.' });
    if (!next.size) return setError({ message: 'This file is empty. Download it to your device and select it again.' });
    if (next.size > MAX_BYTES) return setError({ message: `This file is ${fileSize(next.size)}. Browser processing is limited to 1 GB.` });
    if (source && unsaved() && !window.confirm('Change file? The changes you have not downloaded will be lost.')) return;
    reset();
    const id = newMediaId(next);
    const record = { id, file: next, name: next.name, type: next.type, label: 'Original', trail: [] };
    sourceId.current = id;
    setSource(record);
    stored.current = true;
    try { await saveSource(next, id); await putSource(record); }
    catch { stored.current = false; setNotice('This file could not be saved on your device, so it will be forgotten if you leave or refresh this page.'); }
  }

  async function remove() {
    if (busy || (unsaved() && !window.confirm('Remove this file? The changes you have not downloaded will be lost.'))) return;
    reset(); sourceId.current = null; setSource(null);
    await clearStored().catch(() => setNotice('Stored files could not be cleared. Clear this site’s data in your browser settings.'));
  }

  // A changed video or audio becomes the current file, so the next tool and the editor use it.
  async function show(record) {
    sourceId.current = record.id;
    reset();
    setSource(record);
    stored.current = true;
    try { await putSource(record); }
    catch { stored.current = false; setNotice('Device storage is full. Download this file before leaving the page.'); }
  }
  async function advance(out, label, info) {
    const next = new File([out.blob], out.name, { type: out.blob.type });
    const { trail: older = [], ...current } = source;
    let history = label === 'Noise removed' && current.label === 'Noise removed' ? older.slice(0, older.findIndex(v => v.id === noiseSource(source).id) + 1) : [...older, current];
    if (history.length > 4) history = [history[0], ...history.slice(-3)]; // keep storage use bounded
    await show({ id: newMediaId(next), file: next, name: out.name, type: next.type, label, trail: history, ...(info.settings ? { noiseSettings: info.settings } : {}) });
    setDone(info);
  }
  const undo = () => {
    if (busy || !previous || (unsaved() && !window.confirm('Undo? The new version has not been downloaded and will be removed.'))) return;
    show({ ...previous, trail: source.trail.slice(0, -1) });
  };

  const openEditor = () => {
    if (!stored.current) return setError({ message: 'Your device is out of storage, so the editor cannot open this file. Download it, then upload it from the Home page.' });
    saved.current.add(source.id);
    window.location.assign('/editor?open=captions'); // the editor reads the stored file
  };

  const onMeta = e => { const m = e.currentTarget; setMeta({ duration: m.duration, width: m.videoWidth, height: m.videoHeight }); };
  const offerEditor = !audioOnly && fromEditor && (!source || fromEditor.size !== file.size) && !busy;
  const shared = { source, kind, url, meta, state, advance, captions, openEditor };

  return <div className="cft cft-card">
    <input ref={input} type="file" hidden accept={audioOnly ? 'audio/*,.mp3,.wav,.m4a,.flac,.ogg,.aac' : videoOnly ? ACCEPT_VIDEO : ACCEPT_MEDIA} onChange={e => { const f = e.target.files[0]; e.target.value = ''; choose(f); }} />
    {!source ? <div className={'cft-drop' + (drag ? ' on' : '')} onDragOver={e => { e.preventDefault(); setDrag(true); }} onDragLeave={() => setDrag(false)} onDrop={e => { e.preventDefault(); setDrag(false); choose(e.dataTransfer.files[0]); }}>
      <span className="cft-tile big"><Icon name="upload" size={26} /></span>
      <button type="button" className="btn cft-btn" disabled={!ready} onClick={() => input.current.click()}>{audioOnly ? 'Choose audio' : videoOnly ? 'Choose video' : 'Choose video or audio'}</button>
      <p className="cft-help">or drop it here · up to 1 GB</p>
    </div> : <div className="cft-file">
      <span className="cft-tile"><Icon name={kind === 'video' ? 'video' : 'music'} /></span>
      <span className="cft-tool-title"><strong title={source.name}>{source.name}</strong>
        <small>{[Number.isFinite(meta.duration) && clock(meta.duration), meta.width > 0 && `${meta.width}×${meta.height}`, fileSize(file.size), previous && source.label].filter(Boolean).join(' · ')}</small></span>
      <button type="button" className="btn ghost sm" disabled={busy} onClick={() => input.current.click()}>Change</button>
      <button type="button" className="btn ghost sm" disabled={busy} onClick={remove}>Remove</button>
    </div>}
    {offerEditor && <button type="button" className="btn ghost cft-btn" onClick={() => choose(fromEditor)}><Icon name="video" /><span className="cft-clip">Use my editor video: {fromEditor.name}</span></button>}

    {source && <>
      {url && (kind === 'video'
        ? <video className="cft-preview" key={url} src={url} controls playsInline preload="metadata" onLoadedMetadata={onMeta} />
        : <audio key={url} src={url} controls preload="metadata" onLoadedMetadata={onMeta} />)}
      {file.size > 500 * 1048576 && <p className="cft-note">Large file: older phones may run out of memory. A computer is more reliable.</p>}
      {(done || (tool === 'denoise' && source.label === 'Noise removed')) ? <div className="cft-done" role="status">
        <h2><Icon name="check" />{done?.message || 'Noise removed. Listen to the difference'}</h2>
        {(done?.compare || (tool === 'denoise' && source.label === 'Noise removed')) && previous && <Compare key={source.id} original={source.label === 'Noise removed' ? noiseSource(source).file : previous.file} cleaned={file} />}
        {done?.note && <p className="cft-note">{done.note}</p>}
        <button type="button" className="btn cft-btn" onClick={download}><Icon name="download" />Download {kind === 'video' ? 'video' : 'audio'} · {fileSize(file.size)}</button>
        <button type="button" className="btn ghost cft-btn" disabled={busy} onClick={undo}><Icon name="undo" />Undo this change</button>
      </div> : <div key={source.id}>
        {tool === 'mp3' && <Mp3Panel {...shared} />}
        {tool === 'denoise' && <DenoisePanel {...shared} />}
        {tool === 'frame' && <FramePanel {...shared} />}
        {tool === 'text' && <TextPanel {...shared} />}
      </div>}
      {tool === 'denoise' && (done || source.label === 'Noise removed') && <DenoisePanel key={source.id} {...shared} />}
    </>}
    <JobStatus state={state} />
    {source && kind === 'video' && <div className="cft-next">
      <button type="button" className="btn ghost cft-btn" disabled={busy} onClick={openEditor}><Icon name="captions" />Open in caption editor</button>
      <p className="cft-help">Add captions and use every tool on one screen.</p>
      <nav aria-label="Use this file in another tool">{TOOLS.filter(t => !['captions', 'audio-noise'].includes(t.id)).filter(t => (t.id === 'video-noise' ? 'denoise' : t.id) !== tool).map(t => <a key={t.id} href={t.href} aria-disabled={busy} onClick={e => { if (busy) e.preventDefault(); }}><Icon name={t.icon} size={18} />{t.name}</a>)}</nav>
    </div>}
  </div>;
}

function Mp3Panel({ source, state }) {
  const [quality, setQuality] = useState(String(DEFAULT_BITRATE));
  const [results, setResults] = useState({});
  const key = `audio:${quality}`;
  const result = results[key];
  const name = result && `${baseName(source.name)}${quality === 'copy' ? '-audio' : `-${quality}kbps`}.${result.ext}`;
  useEffect(() => {
    let live = true;
    getResult(source.id, key).then(v => v && live && setResults(r => ({ ...r, [key]: v }))).catch(() => { });
    return () => { live = false; };
  }, [key, source.id]);
  const start = () => state.run(ctx => extractAudio(source.file, quality, ctx), async out => {
    setResults(r => ({ ...r, [key]: out }));
    await putResult(source.id, key, out).catch(() => state.setNotice('Storage is full. Download your result before leaving this page.'));
  });
  return <section>
    <Choice label="Quality" name="quality" value={quality} onChange={setQuality} disabled={state.busy} options={[...MP3_BITRATES.map(b => [String(b), String(b), 'kbps']), ['copy', 'Original', 'no re-encoding']]} />
    {result ? <AudioResult result={{ ...result, name }} /> : <button type="button" className="btn cft-btn" disabled={state.busy} onClick={start}><Icon name="music" />Extract audio</button>}
  </section>;
}

function DenoisePanel({ source, kind, meta, state, advance }) {
  const [strength, setStrength] = useState(source.noiseSettings?.preset || 'studio');
  const [audioControls, setAudioControls] = useState(() => source.noiseSettings || defaults('studio'));
  const selectStrength = value => { setStrength(value); setAudioControls(defaults(value)); };
  const tooLong = meta.duration > MAX_DENOISE_SECONDS;
  const original = noiseSource(source);
  const again = source.label === 'Noise removed';
  const start = () => state.run(ctx => removeNoise(original.file, kind, { ...audioControls, preset: strength }, ctx), out => advance(out, 'Noise removed', { compare: true, message: 'Noise removed. Listen to the difference', note: noiseNote(out), settings: { ...audioControls, preset: strength } }));
  return <section>
    <Choice label="Strength" name="strength" value={strength} onChange={selectStrength} disabled={state.busy} options={Object.entries(DENOISE_PRESETS).map(([id, p]) => [id, p.label, id === 'studio' ? 'Noise cleanup + voice polish' : undefined])} />
    <AdvancedAudio preset={strength} value={audioControls} onChange={setAudioControls} disabled={state.busy} />
    {tooLong && <p className="cft-note">Noise removal is limited to 30 minutes per file.</p>}
    {again && <p className="cft-note">Adjust settings and apply again from the original audio. Your current result stays until the new one is ready.</p>}
    <button type="button" className="btn cft-btn" disabled={state.busy || tooLong} onClick={start}><Icon name="noise" />{again ? 'Apply new settings' : strength === 'studio' ? 'Enhance voice' : 'Remove noise'}</button>
    <p className="cft-help">Made for speech: reduces fan, AC, hiss and most background noise. It cannot remove other voices, and music will be affected.</p>
  </section>;
}

function FramePanel({ source, url, meta, state, advance }) {
  const [ratio, setRatio] = useState('9:16');
  const [fit, setFit] = useState('blur');
  const [width, height] = frameSize(ratio, meta.width, meta.height);
  const start = () => state.run(ctx => reframe(source.file, { ratio, width, height, fit }, ctx), out => advance(out, `${ratio} frame`, { message: `Your video is now ${ratio}` }));
  return <section>
    <Choice label="Size" name="ratio" value={ratio} onChange={setRatio} disabled={state.busy} options={FRAMES.map(([id, label]) => [id, id, label])} />
    <Choice label="Empty space" name="fit" value={fit} onChange={setFit} disabled={state.busy} options={FITS} />
    <div className={'cft-frame ' + fit} style={{ aspectRatio: ratio.replace(':', ' / '), width: `min(100%, ${Math.round(240 * width / height)}px)` }} aria-label="Preview of the new frame">
      {fit === 'blur' && <video src={url && `${url}#t=0.1`} muted playsInline preload="auto" className="bg" aria-hidden="true" />}
      <video src={url && `${url}#t=0.1`} muted playsInline preload="auto" className="fg" />
    </div>
    <button type="button" className="btn cft-btn" disabled={state.busy} onClick={start}><Icon name="frame" />Create {ratio} video</button>
  </section>;
}

function TextPanel({ source, kind, state, captions: fromCaptions, openEditor }) {
  const [language, setLanguage] = useState('hi');
  const [copied, setCopied] = useState('');
  const [edited, setEdited] = useState(undefined); // undefined = still loading
  useEffect(() => { getResult(source.id, 'transcript').then(v => setEdited(v || null)).catch(() => setEdited(null)); }, [source.id]);
  const segments = edited || fromCaptions;
  const keep = value => { setEdited(value); putResult(source.id, 'transcript', value).catch(() => { }); };
  const base = baseName(source.name);
  const file = (text, ext, type) => save(new Blob([text], { type: `${type};charset=utf-8` }), `${base}.${ext}`);
  const copy = () => navigator.clipboard.writeText(toTXT(segments)).then(() => setCopied('Copied'), () => setCopied('Copy was blocked. Use TXT.'));
  const transcribe = () => state.run(ctx => transcribeLocally({ file: source.file, language, ...ctx }), async out => keep(out));

  if (edited === undefined || (!edited && fromCaptions === undefined)) return <p className="cft-help" role="status">Checking for captions…</p>;
  if (segments) return <section>
    <div className="cft-grid">
      <button type="button" className="btn cft-format" onClick={copy}><Icon name="copy" size={18} /><span><b>{copied || 'Copy'}</b></span></button>
      <button type="button" className="btn ghost cft-format" onClick={() => file(toTXT(segments), 'txt', 'text/plain')}><Icon name="download" size={18} /><span><b>TXT</b></span></button>
      {hasTimes(segments) && <button type="button" className="btn ghost cft-format" onClick={() => file(toSegmentSRT(segments), 'srt', 'application/x-subrip')}><Icon name="download" size={18} /><span><b>SRT</b></span></button>}
      {hasTimes(segments) && <button type="button" className="btn ghost cft-format" onClick={() => file(toVTT(segments), 'vtt', 'text/vtt')}><Icon name="download" size={18} /><span><b>VTT</b></span></button>}
    </div>
    <p className="cft-help">Speech recognition makes mistakes. Edit any line below. For other languages, open the video in the caption editor.</p>
    <ol className="cft-lines">{segments.map((s, i) => <li key={i}>
      <span className="tnum">{clock(s.start)}</span>
      <textarea rows="2" value={s.text} aria-label={`Text at ${clock(s.start)}`} onChange={e => keep(segments.map((x, j) => (j === i ? { ...x, text: e.target.value } : x)))} />
    </li>)}</ol>
    {edited && fromCaptions && <button type="button" className="cft-link" onClick={() => { if (window.confirm('Discard your edits to this transcript?')) keep(fromCaptions); }}>Undo all edits</button>}
  </section>;

  if (LOCAL_TRANSCRIPTION) return <section>
    <Choice label="Spoken language" name="language" value={language} onChange={setLanguage} disabled={state.busy} options={LANGUAGES.map(([id, name]) => [id, name.replace(/ \(.*\)/, '')])} />
    <button type="button" className="btn cft-btn" disabled={state.busy} onClick={transcribe}><Icon name="text" />Get text</button>
    <p className="cft-help">Runs on your device. The first use downloads a speech model.</p>
  </section>;
  if (kind !== 'video') return <p className="cft-note">Text is available for videos right now. Choose the video version of this recording.</p>;
  return <section>
    <button type="button" className="btn cft-btn" onClick={openEditor}><Icon name="captions" />Generate captions to get the text</button>
    <p className="cft-help">Opens the editor with this video. After generating, download the text under “Text and subtitles”. Captions are made by our transcription provider, so the audio is sent to it.</p>
  </section>;
}
