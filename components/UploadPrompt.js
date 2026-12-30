'use client';
import useBackClose from '../lib/useBackClose';
import { useEffect, useRef } from 'react';

// Asks for a video after a style or font is picked on the Home screen. The Upload button opens the file picker straight from the click.
export default function UploadPrompt({ choice, busy, error, onCancel, onUpload }) {
  const ref = useRef(null);
  useEffect(() => { const d = ref.current; if (d && !d.open) d.showModal(); }, []);
  const cancel = () => { if (busy) return; ref.current?.close(); onCancel(); };
  const what = choice.kind === 'font' ? 'font' : 'caption style';
  useBackClose(true, () => { if (!busy) cancel(); });
  return (
    <dialog ref={ref} className="cf-word-dialog cf-confirm-dialog" aria-label="Upload a video" onCancel={e => { e.preventDefault(); cancel(); }}>
      <div className="cf-word-dialog-body">
        <div className="cf-word-dialog-header"><h3>Upload your video</h3><button type="button" className="btn ghost sm" aria-label="Close" disabled={!!busy} onClick={cancel}>× Close</button></div>
        <p>Upload a video to start with the “{choice.label}” {what} already selected. You can change it any time in the Style tab.</p>
        {error && <p role="alert">{error}</p>}
        <div className="cf-word-save-actions"><button type="button" className="btn ghost sm" disabled={!!busy} onClick={cancel}>Cancel</button><button type="button" className="btn sm" autoFocus disabled={!!busy} onClick={onUpload}>{busy || 'Upload video'}</button></div>
      </div>
    </dialog>
  );
}
