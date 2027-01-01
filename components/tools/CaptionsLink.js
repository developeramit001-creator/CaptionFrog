'use client';
// Looks like a normal link (search engines still follow it to Home), but a tap opens the file picker and goes straight to the editor.
import { useRef, useState } from 'react';
import { ACCEPT_VIDEO, mediaKind } from '../../lib/media/format';
import { saveSource } from '../../lib/media/store';

export default function CaptionsLink({ children, ...props }) {
  const input = useRef(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const open = e => {
    if (e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    e.preventDefault();
    if (!busy) input.current.click();
  };
  async function choose(file) {
    if (!file) return;
    if (mediaKind(file) !== 'video') return setError('Please choose a video file (MP4, MOV, WebM or MKV).');
    if (!file.size || file.size > 1024 * 1048576) return setError('Choose a video between 1 byte and 1 GB.');
    setError(''); setBusy(true);
    try { await saveSource(file); window.location.assign('/editor?open=captions'); }
    catch { setError('Your device could not store this file. Free some space and try again.'); }
    setBusy(false);
  }

  return <>
    <a href="/" {...props} onClick={open} aria-busy={busy}>{children}</a>
    <input ref={input} type="file" hidden accept={ACCEPT_VIDEO} onChange={e => { choose(e.target.files[0]); e.target.value = ''; }} />
    {error && <span role="alert" className="cl-error">{error}</span>}
  </>;
}
