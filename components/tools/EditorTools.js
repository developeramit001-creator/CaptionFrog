'use client';
// Every tool, inside the caption editor. Nothing here navigates away from the project.
import { useEffect, useRef, useState } from 'react';
import { LANGS } from '../../lib/languages';
import { FONTS } from '../../lib/styles';
import { capText, toSRT } from '../../lib/captions';
import { setText } from '../../lib/editing';
import { rangeFonts, wordFonts } from '../../lib/caption-render';
import { buildASS, ensureFonts, makeMeasure } from '../../lib/export';
import { DEFAULT_BITRATE, DENOISE_PRESETS, MP3_BITRATES, baseName, toTXT, toVTT } from '../../lib/media/format';
import { MAX_DENOISE_SECONDS, extractAudio, noiseNote, removeNoise } from '../../lib/media/jobs';
import { AudioResult, Choice, Compare, Icon, JobStatus, save, useJob } from './ui';
import BottomSheet from '../BottomSheet';
import AdvancedAudio from './AdvancedAudio';
import { defaults } from '../../lib/media/audio-controls.mjs';
import './tools.css';

const langName = id => (LANGS.find(l => l[0] === id)?.[1] || 'Original').replace(/ \(.*\)/, '');

// Translated copies of the captions, used only for downloads. The captions in the editor are never changed.
async function translateCaptions(caps, target) {
  const hinglish = target === 'hinglish';
  const body = hinglish
    ? { target, words: caps.flatMap(c => c.words.map(w => ({ text: w.t, timestamp: [w.s, w.e] }))) }
    : { target, segments: caps.map(capText) };
  const response = await fetch('/api/translate', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
  const result = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(result.error || 'Translation failed. Please retry.');
  let at = 0;
  const texts = hinglish
    ? caps.map(c => result.words.slice(at, at += c.words.length).map(w => w.text).join(' '))
    : result.texts;
  if (texts?.length !== caps.length || texts.some(t => !t?.trim())) throw new Error('Translation came back incomplete. Please retry.');
  return caps.map((c, i) => (texts[i] === capText(c) ? c : setText(c, texts[i])));
}

const TABS = [['noise', 'noise', 'Clean audio'], ['text', 'text', 'Text'], ['audio', 'music', 'MP3'], ['frame', 'frame', 'Resize']];
const TITLES = { noise: 'Remove background noise', text: 'Text and subtitles', audio: 'Download audio', frame: 'Resize and export' };

export default function EditorTools({ file, caps, captionLang, look, duration, busy, cleaned, lock, onProgress, registerCancel, onUseVideo, onUseOriginal, onRecaption, onGenerate, frameControls, status, getOriginal, compact, visible, request, onRequestDone }) {
  const [open, setOpen] = useState(null);
  const state = useJob({ lock: stage => { const ok = lock(stage); registerCancel(stage ? () => state.cancel() : null); return ok; }, onProgress });
  const disabled = busy || state.busy;
  const [strength, setStrength] = useState('studio');
  const [audioControls, setAudioControls] = useState(() => defaults('studio'));
  const selectStrength = value => { setStrength(value); setAudioControls(defaults(value)); };
  const [noise, setNoise] = useState(null);
  const [quality, setQuality] = useState(String(DEFAULT_BITRATE));
  const [audio, setAudio] = useState({});
  const [target, setTarget] = useState('shown');
  const [copied, setCopied] = useState('');
  const translations = useRef({});
  useEffect(() => { if (request) { setOpen(request); onRequestDone(); } }, [request]); // eslint-disable-line react-hooks/exhaustive-deps
  const tooLong = duration > MAX_DENOISE_SECONDS;

  // Captions in the chosen language (translated once, then reused until the captions change).
  const inTarget = use => {
    if (target === 'shown') return use(caps);
    const key = target + '|' + JSON.stringify(caps.map(c => [c.start, c.end, capText(c)]));
    if (translations.current[key]) return use(translations.current[key]);
    return state.run(async ctx => { ctx.onStage(`Translating to ${langName(target)}…`); return translateCaptions(caps, target); },
      async result => { translations.current[key] = result; await use(result); });
  };
  const base = () => baseName(file.name) + (target === 'shown' ? '' : `-${target}`);
  const segments = list => list.map(c => ({ start: c.start, end: c.end, text: capText(c) }));
  const textFile = (text, ext, type) => save(new Blob([text], { type: `${type};charset=utf-8` }), `${base()}.${ext}`);

  const download = format => inTarget(async list => {
    setCopied('');
    try {
      if (format === 'txt') textFile(toTXT(segments(list)), 'txt', 'text/plain');
      if (format === 'srt') textFile(toSRT(list), 'srt', 'application/x-subrip');
      if (format === 'vtt') textFile(toVTT(segments(list)), 'vtt', 'text/vtt');
      if (format === 'ass') {
        const { st, pos, scale, W, H } = look;
        const dev = list.some(c => c.words.some(w => /[\u0900-\u097f]/.test(w.t)));
        const fname = dev && !FONTS[st.font].dev ? 'Hind' : st.font;
        await ensureFonts([...new Set([...wordFonts(list, fname), ...rangeFonts(pos), 'Hind'])]);
        textFile(buildASS(list, st, { ...pos, scale }, W, H, dev, makeMeasure()), 'ass', 'text/x-ssa');
      }
      if (format === 'copy') { await navigator.clipboard.writeText(toTXT(segments(list))); setCopied('Text copied'); }
    } catch { setCopied('The browser blocked that. Use the TXT button.'); }
  });

  const cleanUp = () => state.run(ctx => removeNoise(file, 'video', { preset: strength, ...audioControls }, ctx), async out => {
    setNoise({ ...out, file: new File([out.blob], out.name, { type: out.blob.type }) });
  });
  // Always starts from the untouched video, so trying again never filters already filtered audio.
  const cleanAgain = () => {
    let source;
    return state.run(async ctx => {
      const media = await getOriginal();
      if (!media) throw new Error('The original video is no longer saved on this device. Upload it again.');
      source = new File([media], file.name, { type: media.type });
      return removeNoise(source, 'video', { preset: strength, ...audioControls }, ctx);
    }, async out => setNoise({ ...out, source, file: new File([out.blob], out.name, { type: out.blob.type }) }));
  };
  const getAudio = () => state.run(ctx => extractAudio(file, quality, ctx), async out => setAudio(a => ({ ...a, [quality]: out })));

  const pickTool = id => setOpen(open === id && !compact ? null : id);
  const switcher = className => <div className={className} role="group" aria-label="Video tools">{TABS.map(([id, icon, label]) =>
    <button key={id} type="button" aria-pressed={open === id} onClick={() => pickTool(id)}><Icon name={icon} size={20} /><span>{label}</span>{id === 'noise' && cleaned && <i aria-label="applied" />}</button>)}</div>;
  const sheet = Boolean(compact && visible && open);
  const panel = <>
    {open === 'noise' && <>
      {cleaned && <div className="cft-applied"><Icon name="check" /><span>This project is using the clean audio.</span></div>}
      {cleaned && !noise && <>
        <p className="cft-help">Voice sounds cut or thin? Try Light. Still noisy? Try Strong.</p>
        <Choice label="Strength" name="cft-strength" value={strength} onChange={selectStrength} disabled={disabled} options={Object.entries(DENOISE_PRESETS).map(([id, p]) => [id, p.label, id === 'studio' ? 'Noise cleanup + voice polish' : undefined])} />
        <AdvancedAudio preset={strength} value={audioControls} onChange={setAudioControls} disabled={disabled} />
        <button type="button" className="btn cft-btn" disabled={disabled || tooLong} onClick={cleanAgain}><Icon name="noise" />Clean again from original</button>
        {caps.length > 0 && <button type="button" className="btn cft-btn" disabled={disabled} onClick={onRecaption}><Icon name="captions" />Make captions again from clean audio</button>}
        <button type="button" className="btn ghost cft-btn" disabled={disabled} onClick={() => save(file, file.name)}><Icon name="download" />{caps.length ? 'Download clean video without captions' : 'Download clean video'}</button>
        <button type="button" className="btn ghost cft-btn" disabled={disabled} onClick={() => onUseOriginal()}><Icon name="undo" />Go back to original audio</button>
      </>}
      {!cleaned && !noise && <>
        <Choice label="Strength" name="cft-strength" value={strength} onChange={selectStrength} disabled={disabled} options={Object.entries(DENOISE_PRESETS).map(([id, p]) => [id, p.label, id === 'studio' ? 'Noise cleanup + voice polish' : undefined])} />
        <AdvancedAudio preset={strength} value={audioControls} onChange={setAudioControls} disabled={disabled} />
        {tooLong && <p className="cft-note">Noise removal is limited to 30 minutes per video.</p>}
        <button type="button" className="btn cft-btn" disabled={disabled || tooLong} onClick={cleanUp}><Icon name="noise" />{strength === 'studio' ? 'Enhance voice' : 'Remove noise'}</button>
        <p className="cft-help">{caps.length ? 'Your captions, style and timing stay as they are.' : 'Do this first for better captions on a noisy video.'}</p>
      </>}
      {noise && <>
        <p className="cft-help">Listen to both, then choose.</p>
        <Compare key={noise.file.name + noise.file.lastModified} original={noise.source || file} cleaned={noise.file} />
        <Choice label="Strength" name="cft-strength" value={strength} onChange={selectStrength} disabled={disabled} options={Object.entries(DENOISE_PRESETS).map(([id, p]) => [id, p.label])} />
        <AdvancedAudio preset={strength} value={audioControls} onChange={setAudioControls} disabled={disabled} />
        <button type="button" className="btn cft-btn" disabled={disabled || tooLong} onClick={cleaned ? cleanAgain : cleanUp}>Apply new settings from original</button>
        <p className="cft-help">The preview and download use the last completed enhancement until you apply new settings.</p>
        {noiseNote(noise) && <p className="cft-note">{noiseNote(noise)}</p>}
        <button type="button" className="btn cft-btn" disabled={disabled} onClick={() => onUseVideo(noise.file)}><Icon name="check" />Use clean audio in this project</button>
        {caps.length > 0 && <p className="cft-help">To get the video with captions, use the clean audio here, then press Export.</p>}
        <button type="button" className="btn ghost cft-btn" disabled={disabled} onClick={() => save(noise.blob, noise.name)}><Icon name="download" />{caps.length ? 'Download clean video without captions' : 'Download clean video'}</button>
        <button type="button" className="cft-link" disabled={disabled} onClick={() => setNoise(null)}>Try another strength</button>
      </>}
    </>}

    {open === 'text' && <>
      {!caps.length ? <>
        <p className="cft-help">Generate captions first. Then you can download their text here.</p>
        <button type="button" className="btn cft-btn" disabled={disabled} onClick={onGenerate}><Icon name="captions" />Generate captions</button>
      </> : <>
        <label className="cft-field">Language
          <select value={target} disabled={disabled} onChange={e => { setTarget(e.target.value); setCopied(''); }}>
            <option value="shown">As shown on the video ({langName(captionLang)})</option>
            {LANGS.filter(([id]) => id !== 'original' && id !== captionLang).map(([id, name]) => <option key={id} value={id}>Translate to {name}</option>)}
          </select>
        </label>
        <div className="cft-grid">
          {[['txt', 'TXT', 'Plain text'], ['srt', 'SRT', 'Subtitles'], ['vtt', 'VTT', 'Web subtitles'], ['ass', 'ASS', 'With your style']].map(([id, label, small]) =>
            <button key={id} type="button" className="btn ghost cft-format" disabled={disabled} onClick={() => download(id)}><Icon name="download" size={18} /><span><b>{label}</b><small>{small}</small></span></button>)}
        </div>
        <button type="button" className="btn ghost cft-btn" disabled={disabled} onClick={() => download('copy')}><Icon name="copy" />Copy text</button>
        <p className="cft-help" role="status">{copied || 'ASS keeps your font, colours and position (the player needs the font installed). TXT, SRT and VTT are plain text.'}</p>
      </>}
    </>}

    {open === 'audio' && <>
      <Choice label="Quality" name="cft-quality" value={quality} onChange={setQuality} disabled={disabled} options={MP3_BITRATES.map(b => [String(b), `${b}`, 'kbps'])} />
      {audio[quality] ? <AudioResult result={audio[quality]} /> : <button type="button" className="btn cft-btn" disabled={disabled} onClick={getAudio}><Icon name="music" />Create MP3</button>}
    </>}
    {open === 'frame' && frameControls}
  </>;

  return <div className="cft cft-editor" id="editor-tools">
    <div className="cft-heading">More for this video</div>
    {switcher('cft-switch')}

    {status && !state.busy && <p className="cft-note" role="status">{status}</p>}
    {!sheet && open && <div className="cft-panel" key={open}><strong>{TITLES[open]}</strong>{panel}<JobStatus state={state} /></div>}
    {(sheet || !open) && <JobStatus state={state} />}
    {compact && <BottomSheet backClose={false} open={sheet} onClose={() => setOpen(null)} label={TITLES[open] || 'Tools'} bodyKey={open || ''} className="cf-caps-sheet" tabs={switcher('cft-switch in-sheet')}>
      <div className="cft cft-panel in-sheet"><strong>{TITLES[open]}</strong>{status && !state.busy && <p className="cft-note" role="status">{status}</p>}{panel}<JobStatus state={state} /></div>
    </BottomSheet>}
  </div>;
}
