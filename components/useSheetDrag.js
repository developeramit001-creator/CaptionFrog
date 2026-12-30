'use client';

// Drag the grabber of a bottom sheet: down dismisses (or collapses a tall sheet), up expands, a short drag snaps back.
// getEl returns the sheet element; the handlers are meant for the grabber's onPointerDown.
export default function useSheetDrag(getEl, { onDismiss, onExpand, onCollapse, isTall } = {}) {
  return {
    onPointerDown(e) {
      if (!e.isPrimary || (e.pointerType === 'mouse' && e.button !== 0)) return;
      const el = getEl(); if (!el) return;
      const y0 = e.clientY, t0 = Date.now(), h0 = el.offsetHeight; let dy = 0;
      el.style.transition = 'none';
      const move = m => { dy = m.clientY - y0; if (Math.abs(dy) > 4) window.__cfSheetDragAt = Date.now(); el.style.transform = `translateY(${Math.max(0, dy)}px)`; if (onExpand) el.style.height = el.style.maxHeight = dy < 0 ? `${Math.min(window.innerHeight, h0 - dy)}px` : ''; };
      const off = () => { window.removeEventListener('pointermove', move); window.removeEventListener('pointerup', end); window.removeEventListener('pointercancel', end); };
      const end = u => {
        off();
        el.style.height = el.style.maxHeight = '';
        const speed = dy / Math.max(1, Date.now() - t0), tall = isTall?.();
        const down = u.type === 'pointerup' && (dy > 90 || (speed > 0.6 && dy > 30));
        const up = u.type === 'pointerup' && (dy < -40 || (speed < -0.6 && dy < -20));
        if (down && !(tall && onCollapse)) { el.style.setProperty('--drag-dy', `${Math.max(0, dy)}px`); onDismiss?.(); return; }
        el.style.transition = 'transform .22s cubic-bezier(.2,.8,.2,1)'; el.style.transform = '';
        setTimeout(() => { el.style.transition = ''; }, 240);
        if (down) onCollapse?.(); else if (up) onExpand?.();
      };
      window.addEventListener('pointermove', move); window.addEventListener('pointerup', end); window.addEventListener('pointercancel', end);
    }
  };
}
