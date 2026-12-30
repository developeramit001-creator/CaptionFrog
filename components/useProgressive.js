'use client';
import { useEffect, useState } from 'react';

// Mounts a long list in small batches: the first batch shows at once, the rest load as the person scrolls near the end.
// Returns [how many items to render, ref callback for an empty marker element placed right after the list].
export default function useProgressive(total, resetKey, step = 30, first = 24) {
  const [n, setN] = useState(first);
  const [marker, setMarker] = useState(null);
  useEffect(() => { setN(first); }, [resetKey, first]);
  const [tick, setTick] = useState(0);
  // After a programmatic jump (section shortcuts) loading may resume, so look at the marker again.
  useEffect(() => { const again = () => setTick(v => v + 1); window.addEventListener('cf-jump-end', again); return () => window.removeEventListener('cf-jump-end', again); }, []);
  useEffect(() => {
    if (!marker || n >= total) return undefined;
    if (typeof IntersectionObserver === 'undefined') { setN(total); return undefined; }
    // Only the lower part of the screen and the space below it count: the list grows as the person scrolls down to it, never while the end of the list is up near the top (a jump to Fonts or Motion lands there, and growing the list would push those sections away).
    const io = new IntersectionObserver(entries => {
      if (!window.__cfJumping && entries.some(e => {
        if (!e.isIntersecting) return false;
        const fonts = marker.closest('.style-body')?.querySelector('#style-fonts');
        if (!fonts) return true;
        const panel = marker.closest('.cf-sheet-body') || marker.closest('.panel');
        const top = panel && /^(auto|scroll)$/.test(getComputedStyle(panel).overflowY) ? Math.max(0, panel.getBoundingClientRect().top) : 0;
        const margin = parseFloat(getComputedStyle(fonts).scrollMarginTop) || 0;
        return fonts.getBoundingClientRect().top > top + margin + 24;
      })) setN(v => Math.min(total, v + step));
    }, { rootMargin: '-35% 0px 600px 0px' });
    io.observe(marker);
    return () => io.disconnect();
  }, [marker, n, total, step, tick]);
  return [Math.min(n, total), setMarker];
}
