'use client';
import { useEffect } from 'react';

// Touch screens: a slider moves only on a clear sideways drag. Taps and vertical scrolls never change it.
export default function SliderGuard() {
  useEffect(() => {
    if (!window.matchMedia('(pointer: coarse)').matches) return;
    const root = document.documentElement;
    root.classList.add('cf-slider-guard');
    const setValue = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set;
    let g = null;
    const start = e => {
      g = null;
      if (e.touches.length !== 1) return;
      const { clientX: x, clientY: y } = e.touches[0];
      // Sliders ignore pointer events, so find the one under the finger. The contains() check skips covered sliders.
      const el = [...document.querySelectorAll('input[type="range"]:not([data-tap])')].find(n => {
        const r = n.getBoundingClientRect();
        return !n.disabled && r.width && x >= r.left && x <= r.right && y >= r.top - 6 && y <= r.bottom + 6 && e.target.contains(n);
      });
      if (el) g = { el, x, y, from: +el.value, active: false };
    };
    const move = e => {
      if (!g) return;
      const dx = e.touches[0].clientX - g.x, dy = e.touches[0].clientY - g.y;
      if (!g.active) {
        if (Math.max(Math.abs(dx), Math.abs(dy)) < 8) return;
        if (!e.cancelable || Math.abs(dx) < Math.abs(dy) * 1.2) { g = null; return; } // it's a scroll
        g.active = true; g.x += dx; return;
      }
      if (e.cancelable) e.preventDefault();
      const { el } = g, min = +(el.min || 0), max = +(el.max || 100);
      const next = g.from + ((e.touches[0].clientX - g.x) / el.getBoundingClientRect().width) * (max - min);
      const before = el.value;
      setValue.call(el, String(Math.min(max, Math.max(min, next))));
      if (el.value !== before) {
        // Restore, then set through the native setter so React notices the change.
        const now = el.value;
        el.value = before;
        setValue.call(el, now);
        el.dispatchEvent(new Event('input', { bubbles: true }));
      }
    };
    const end = () => { if (g?.active) g.el.dispatchEvent(new Event('change', { bubbles: true })); g = null; };
    document.addEventListener('touchstart', start, { passive: true });
    document.addEventListener('touchmove', move, { passive: false });
    document.addEventListener('touchend', end);
    document.addEventListener('touchcancel', end);
    return () => {
      root.classList.remove('cf-slider-guard');
      document.removeEventListener('touchstart', start);
      document.removeEventListener('touchmove', move);
      document.removeEventListener('touchend', end);
      document.removeEventListener('touchcancel', end);
    };
  }, []);
  return null;
}
