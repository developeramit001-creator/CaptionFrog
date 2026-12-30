'use client';
import { useEffect, useRef } from 'react';

// Phone back button closes the top sheet or modal first, like in an app.
const stack = [];
let pushed = 0, path = '', ignoring = false, after = null, timer = 0, listening = false;

function sync() {
  timer = 0;
  if (ignoring) return;
  if (pushed && !window.history.state?.cfBack) pushed = 0; // the page moved on; our entries are behind us
  if (stack.length > pushed) {
    path = window.location.pathname;
    while (pushed < stack.length) { window.history.pushState({ ...window.history.state, cfBack: true }, ''); pushed++; }
  } else if (pushed > stack.length) {
    const extra = pushed - stack.length; pushed = stack.length; ignoring = true; window.history.go(-extra);
  }
}
const schedule = () => { if (!timer) timer = setTimeout(sync, 0); };

function onPop(e) {
  if (ignoring) {
    ignoring = false; e.stopImmediatePropagation();
    const run = after; after = null;
    if (run) run(); else schedule();
    return;
  }
  if (!pushed || window.location.pathname !== path) { pushed = 0; return; }
  pushed--; e.stopImmediatePropagation();
  stack[stack.length - 1]?.close();
  setTimeout(schedule, 80); // if it stayed open (e.g. "discard changes?"), add the entry back
}
function listen() {
  if (listening) return;
  listening = true; window.addEventListener('popstate', onPop, true);
}

// Use before leaving the page with history.back(), so open sheets are not popped instead of the page.
export function leaveOverlays(fn) {
  if (!pushed) { fn(); return; }
  const n = pushed; pushed = 0; ignoring = true;
  after = () => { stack.length = 0; fn(); };
  window.history.go(-n);
}

export default function useBackClose(open, close) {
  const latest = useRef(close);
  latest.current = close;
  useEffect(() => {
    if (!open) return undefined;
    listen();
    const item = { close: () => latest.current?.() };
    stack.push(item); schedule();
    return () => { const i = stack.indexOf(item); if (i >= 0) stack.splice(i, 1); schedule(); };
  }, [open]);
}
