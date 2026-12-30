'use client';
import { useEffect, useRef, useState } from 'react';

// One toast at a time. It uses the browser top layer (popover) so it stays visible above open dialogs
// such as "Edit words" and "Caption style timeline"; browsers without popover fall back to a fixed bar.
export default function ToastHost() {
  const [item, setItem] = useState(null);
  const el = useRef(null), timer = useRef(0), seq = useRef(0);
  useEffect(() => {
    const on = e => {
      const { message, kind } = e.detail || {};
      if (!message) return;
      clearTimeout(timer.current);
      setItem({ message, kind: kind || 'ok', id: ++seq.current });
      timer.current = setTimeout(() => setItem(null), kind === 'error' || kind === 'warning' ? 4200 : 2300);
    };
    window.addEventListener('cf-toast', on);
    return () => { window.removeEventListener('cf-toast', on); clearTimeout(timer.current); };
  }, []);
  useEffect(() => {
    const node = el.current; if (!node || !node.showPopover) return;
    try { if (item) { if (node.matches(':popover-open')) node.hidePopover(); node.showPopover(); } else if (node.matches(':popover-open')) node.hidePopover(); } catch { /* fallback styling still shows it */ }
  }, [item]);
  return <div ref={el} popover="manual" className={'cf-toast' + (item ? ' is-on ' + (item.kind === 'error' ? 'is-error' : item.kind === 'warning' ? 'is-warning' : item.kind === 'info' ? 'is-info' : 'is-ok') : '')} role={item && (item.kind === 'error' || item.kind === 'warning') ? 'alert' : 'status'} aria-live={item && (item.kind === 'error' || item.kind === 'warning') ? 'assertive' : 'polite'} aria-atomic="true">
    {item && <><span aria-hidden="true">{item.kind === 'error' ? '×' : item.kind === 'warning' ? '!' : item.kind === 'info' ? 'i' : '✓'}</span><b key={item.id}>{item.message}</b></>}
  </div>;
}
