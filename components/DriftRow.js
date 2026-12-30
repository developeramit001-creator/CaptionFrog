'use client';
import { useEffect, useRef } from 'react';

// A sideways-scrolling row that drifts slowly to show there are more items, and pauses while the person hovers, focuses or touches it.
export default function DriftRow({ children, ...props }) {
  const ref = useRef(null);
  useEffect(() => {
    const el = ref.current; if (!el) return undefined;
    let raf = 0, pos = el.scrollLeft, dir = 1, hold = 90, paused = false, prev = 0;
    const pause = () => { paused = true; };
    const resume = () => { pos = el.scrollLeft; hold = 60; paused = false; };
    const tick = t => {
      const dt = Math.min(t - (prev || t), 50); prev = t;
      const max = el.scrollWidth - el.clientWidth;
      if (!paused && max > 4) {
        if (hold > 0) hold -= 1;
        else {
          pos += dir * 0.028 * dt;
          if (pos >= max) { pos = max; dir = -1; hold = 100; } else if (pos <= 0) { pos = 0; dir = 1; hold = 100; }
          el.scrollLeft = pos;
        }
      }
      raf = requestAnimationFrame(tick);
    };
    const evs = [['pointerenter', pause], ['pointerleave', resume], ['focusin', pause], ['focusout', resume], ['touchstart', pause], ['touchend', resume], ['touchcancel', resume]];
    evs.forEach(([n, f]) => el.addEventListener(n, f));
    raf = requestAnimationFrame(tick);
    return () => { cancelAnimationFrame(raf); evs.forEach(([n, f]) => el.removeEventListener(n, f)); };
  }, []);
  return <div {...props} ref={ref}>{children}</div>;
}
