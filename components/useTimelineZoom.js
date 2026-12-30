'use client';
import { useEffect, useRef, useState } from 'react';
// Long videos need a lot of zoom: at 256x a one-hour video shows about 14 seconds across the timeline.
export const MAX_ZOOM = 256;
export default function useTimelineZoom() {
  const ref = useRef(null), current = useRef(1), anchor = useRef(null);
  const [zoom, setZoom] = useState(1);
  const change = (factor, x) => {
    const el = ref.current; if (!el) return;
    const offset = x == null ? el.clientWidth / 2 : x - el.getBoundingClientRect().left;
    const next = Math.max(1, Math.min(MAX_ZOOM, current.current * factor));
    if (next === current.current) return;
    anchor.current = { position: (el.scrollLeft + offset) / current.current, offset };
    current.current = next; setZoom(next);
  };
  useEffect(() => { const el = ref.current; if (el && anchor.current) { el.scrollLeft = anchor.current.position * zoom - anchor.current.offset; anchor.current = null; } }, [zoom]);
  useEffect(() => {
    const el = ref.current; if (!el) return;
    let distance = 0;
    const wheel = e => { if (Math.abs(e.deltaX) > Math.abs(e.deltaY) && !e.ctrlKey) return; e.preventDefault(); if (e.shiftKey && !e.ctrlKey) { el.scrollLeft += e.deltaY || e.deltaX; return; } change(Math.exp(-e.deltaY * .003), e.clientX); };
    const pinch = e => { if (e.touches.length !== 2) { distance = 0; return; } const [a, b] = e.touches; const d = Math.hypot(a.clientX - b.clientX, a.clientY - b.clientY); if (e.cancelable) e.preventDefault(); if (distance > 0 && d > 0) change(d / distance, (a.clientX + b.clientX) / 2); distance = d; };
    const end = () => { distance = 0; };
    el.addEventListener('wheel', wheel, { passive: false }); el.addEventListener('touchstart', pinch, { passive: false }); el.addEventListener('touchmove', pinch, { passive: false }); el.addEventListener('touchend', end); el.addEventListener('touchcancel', end);
    return () => { el.removeEventListener('wheel', wheel); el.removeEventListener('touchstart', pinch); el.removeEventListener('touchmove', pinch); el.removeEventListener('touchend', end); el.removeEventListener('touchcancel', end); };
  }, []);
  return { ref, zoom, change };
}
