'use client';
import { useEffect } from 'react';

// Smooth, eased scrolling for the in-page links on the Features page. It runs in JS, so it also works on devices
// where the browser turns native smooth scrolling off. Any wheel, touch or key press by the person stops it at once.
export default function SmoothAnchors({ duration = 650 }) {
  useEffect(() => {
    let raf = 0;
    const root = document.scrollingElement || document.documentElement;
    const stop = () => cancelAnimationFrame(raf);
    const go = (el, hash) => {
      const margin = parseFloat(getComputedStyle(el).scrollMarginTop) || 0;
      const from = root.scrollTop;
      const to = Math.max(0, Math.min(root.scrollHeight - root.clientHeight, from + el.getBoundingClientRect().top - margin));
      stop();
      const prev = root.style.scrollBehavior; root.style.scrollBehavior = 'auto';
      const done = () => { root.style.scrollBehavior = prev; };
      if (Math.abs(to - from) < 2) { done(); return; }
      let t0 = 0;
      const step = now => {
        t0 ||= now;
        const p = Math.min(1, (now - t0) / duration);
        root.scrollTop = from + (to - from) * (p < .5 ? 4 * p * p * p : 1 - ((-2 * p + 2) ** 3) / 2);
        if (p < 1) raf = requestAnimationFrame(step);
        else { done(); try { el.setAttribute('tabindex', '-1'); el.focus({ preventScroll: true }); } catch (e) { /* focus is optional */ } if (hash) history.replaceState(null, '', hash); }
      };
      raf = requestAnimationFrame(step);
    };
    const onClick = e => {
      if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
      const a = e.target.closest?.('a[href^="#"]');
      if (!a) return;
      const id = decodeURIComponent(a.getAttribute('href').slice(1));
      const el = id && document.getElementById(id);
      if (!el) return;
      e.preventDefault(); go(el, '#' + id);
    };
    const interrupt = ['wheel', 'touchstart', 'keydown'];
    document.addEventListener('click', onClick);
    interrupt.forEach(n => window.addEventListener(n, stop, { passive: true }));
    return () => { stop(); document.removeEventListener('click', onClick); interrupt.forEach(n => window.removeEventListener(n, stop)); };
  }, [duration]);
  return null;
}
