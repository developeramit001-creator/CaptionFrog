'use client';
import useBackClose from '../lib/useBackClose';
import { useEffect, useRef, useState } from 'react';
import useSheetDrag from './useSheetDrag';

// Phone-only bottom sheet. It is not modal: the video above stays visible and playable.
// Slides up and down, drag the grabber (down = close, up = taller), Escape closes, focus returns to the button that opened it.
export default function BottomSheet({ open, onClose, label, tabs, bodyKey, className = '', backClose = true, children }) {
  const [mounted, setMounted] = useState(open), [closing, setClosing] = useState(false), [tall, setTall] = useState(false);
  const ref = useRef(null), returnTo = useRef(null);
  useBackClose(open && backClose, onClose);
  useEffect(() => {
    if (open) { returnTo.current = document.activeElement; setClosing(false); setMounted(true); return undefined; }
    if (!mounted) return undefined;
    setClosing(true);
    const id = setTimeout(() => {
      setMounted(false); setClosing(false); setTall(false);
      const back = returnTo.current; if (back && back.isConnected && back.focus) back.focus({ preventScroll: true });
    }, 240);
    return () => clearTimeout(id);
  }, [open]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { if (mounted && open) ref.current?.focus({ preventScroll: true }); }, [mounted, open]);
  const drag = useSheetDrag(() => ref.current, { onDismiss: onClose, onExpand: () => setTall(true), onCollapse: () => setTall(false), isTall: () => tall });
  // While sliding down, keep showing what was on screen (the parent clears its section as soon as it closes).
  const last = useRef(null);
  if (open) last.current = { tabs, bodyKey, children };
  if (!mounted) return null;
  const view = open || !last.current ? { tabs, bodyKey, children } : last.current;
  return (
    <div ref={ref} role="dialog" aria-modal="false" aria-label={label} tabIndex={-1} className={'cf-sheet ' + className + (tall ? ' is-tall' : '') + (closing ? ' is-closing' : '')}
      onKeyDown={e => { if (e.key === 'Escape') { e.stopPropagation(); onClose(); } }}>
      <div className="cf-sheet-head" onPointerDown={e => { if (!e.target.closest('button')) drag.onPointerDown(e); }}>
        <div className="cf-sheet-grab" onDoubleClick={() => setTall(v => !v)}><i aria-hidden="true" /></div>
        <div className="cf-sheet-bar">{view.tabs}<button type="button" className="cf-sheet-close" aria-label={'Close ' + label} onClick={onClose}>×</button></div>
      </div>
      <div className="cf-sheet-body" key={view.bodyKey}>{view.children}</div>
    </div>
  );
}
