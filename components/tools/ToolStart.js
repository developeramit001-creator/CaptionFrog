'use client';
// Tool pages only take the file. Video work happens in the caption editor; audio files stay here, because the editor is video only.
import { useRef, useState } from 'react';
import { ACCEPT_MEDIA, ACCEPT_VIDEO, mediaKind } from '../../lib/media/format';
import { saveSource } from '../../lib/media/store';
import ToolWorkspace from './ToolWorkspace';
import { Icon } from './ui';

const EDITOR_TOOL = { denoise: 'noise', text: 'text', mp3: 'audio', frame: 'frame' };

export default function ToolStart({ tool, videoOnly, audioPage }) {
  const [audio, setAudio] = useState(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [drag, setDrag] = useState(false);
  const input = useRef(null);
  const opening = useRef(false);
  if (audioPage) return <ToolWorkspace tool={tool} audioOnly />;

  async function choose(file) {
    if (!file || opening.current) return;
    const kind = mediaKind(file);
    if (!kind || (videoOnly && kind !== 'video')) return setError(videoOnly ? 'Please choose a video file (MP4, MOV, WebM or MKV).' : 'Please choose a video or audio file.');
    if (file.size > 1024 * 1048576) return setError('Browser processing is limited to 1 GB. Choose a smaller file.');
    if (!file.size) return setError('This file is empty. Download it to your device and select it again.');
    opening.current = true; setError(''); setBusy(true);
    try {
      await saveSource(file);
      if (kind === 'video') return window.location.assign(`/editor?open=captions${EDITOR_TOOL[tool] ? `&tool=${EDITOR_TOOL[tool]}` : ''}`);
      setAudio(`${file.name}-${file.size}-${file.lastModified}`);
    } catch { setError('Your device could not store this file. Free some space, or upload it from the Home page.'); }
    opening.current = false; setBusy(false);
  }

  return <>
    <div className={'cft tl-drop' + (drag ? ' drag' : '')} onDragOver={e => { e.preventDefault(); setDrag(true); }} onDragLeave={() => setDrag(false)} onDrop={e => { e.preventDefault(); setDrag(false); choose(e.dataTransfer.files[0]); }}>
      <input ref={input} type="file" hidden accept={videoOnly ? ACCEPT_VIDEO : ACCEPT_MEDIA} onChange={e => { choose(e.target.files[0]); e.target.value = ''; }} />
      <button type="button" className="btn cft-btn" disabled={busy} onClick={() => input.current.click()}><Icon name="video" />{busy ? 'Opening…' : videoOnly ? 'Upload video' : 'Upload video or audio'}</button>
      <small>{videoOnly ? 'Opens in the editor, with every tool in one place.' : 'Video opens in the editor. Audio is handled on this page.'}</small>
      {error && <p className="cft-note" role="alert">{error}</p>}
    </div>
    {audio && <ToolWorkspace key={audio} tool={tool} videoOnly={videoOnly} />}
  </>;
}
