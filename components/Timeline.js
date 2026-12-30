'use client';
import { useEffect, useRef } from 'react';
import useTimelineZoom, { MAX_ZOOM } from './useTimelineZoom';

// Caption blocks on a time axis: click = jump, drag the middle = move, drag the edges = change start / end.
export default function Timeline({ caps, duration, t, sel, onSelect, onSeek, onEdit, onOpen, leftActions, rightActions }) {
    const track = useRef(null);
    const { ref: scroll, zoom, change } = useTimelineZoom();
    // With the scrollbar hidden, keep the playhead in view while zoomed in (playback or seeking).
    useEffect(() => {
        const el = scroll.current; if (!el || !duration || el.scrollWidth <= el.clientWidth + 1) return;
        const x = (Math.min(t, duration) / duration) * el.scrollWidth;
        if (x < el.scrollLeft + 12 || x > el.scrollLeft + el.clientWidth - 12) el.scrollLeft = x - el.clientWidth / 2;
    }, [t, duration]); // eslint-disable-line react-hooks/exhaustive-deps
    if (!duration) return null;
    const scrub = e => {
        const r = track.current.getBoundingClientRect();
        onSeek(Math.max(0, Math.min(duration, ((e.clientX - r.left) / r.width) * duration)));
    };
    const startScrub = e => {
        if (e.button !== 0 || !e.isPrimary) return;
        if (e.pointerType === 'touch' && e.currentTarget === track.current && zoom > 1) return;
        e.preventDefault(); e.currentTarget.setPointerCapture(e.pointerId); scrub(e);
    };
    const tap = (e, i, j) => {
        if (!e.isPrimary || e.button !== 0) return;
        const pointer = e.pointerId;
        const x = e.clientX, y = e.clientY;
        const done = u => { if (u.pointerId !== pointer) return; window.removeEventListener('pointerup', done); window.removeEventListener('pointercancel', done); if (u.type === 'pointerup' && Math.hypot(u.clientX - x, u.clientY - y) < 6) setTimeout(() => onOpen?.(i, j)); };
        window.addEventListener('pointerup', done); window.addEventListener('pointercancel', done);
    };
    const pct = (v) => `${(v / duration) * 100}%`;

    const drag = (e, i, mode) => {
        if (!e.isPrimary || e.button !== 0) return;
        e.preventDefault(); e.stopPropagation(); onSelect(i);
        const W = track.current.getBoundingClientRect().width, x0 = e.clientX, y0 = e.clientY, g = 'tl' + Date.now(), t0 = Date.now();
        let moved = false;
        const mv = (m) => { if (m.pointerId !== e.pointerId) return; if (!moved && Math.hypot(m.clientX - x0, m.clientY - y0) >= 6) { if (m.pointerType === 'touch' && Math.abs(m.clientY - y0) > Math.abs(m.clientX - x0)) { up({ pointerId: m.pointerId, type: 'pointercancel' }); return; } moved = true; } if (moved) onEdit(i, mode, ((m.clientX - x0) / W) * duration, g); };
        // A short click or touch without movement is a tap, not a drag: open the caption (same as tapping the caption text).
        const up = u => { if (u.pointerId !== e.pointerId) return; window.removeEventListener('pointermove', mv); window.removeEventListener('pointerup', up); window.removeEventListener('pointercancel', up); if (!moved && u.type === 'pointerup' && Date.now() - t0 < 600) setTimeout(() => onOpen?.(i)); };
        window.addEventListener('pointermove', mv); window.addEventListener('pointerup', up); window.addEventListener('pointercancel', up);
    };

    return (
        <div className="cf-tlz">
            <div className={'cf-tlz-bar' + (leftActions || rightActions ? ' with-actions' : '')} role="group" aria-label="Timeline zoom">{(leftActions || rightActions) && <div className="cf-tlz-side left">{leftActions}</div>}<div className="cf-tlz-zoom"><button type="button" className="btn ghost sm" aria-label="Zoom out" disabled={zoom <= 1} onClick={() => change(0.5)}>−</button><span className="mute">{zoom < 10 ? zoom.toFixed(1) : Math.round(zoom)}×</span><button type="button" className="btn ghost sm" aria-label="Zoom in" disabled={zoom >= MAX_ZOOM} onClick={() => change(2)}>+</button></div>{(leftActions || rightActions) && <div className="cf-tlz-side right">{rightActions}</div>}</div>
            <div className="cf-tlz-scroll" ref={scroll}>
                <div className={'tl' + (zoom > 1 ? ' zoomed' : '')} style={{ width: `${zoom * 100}%` }} ref={track}
                    onPointerDown={startScrub} onPointerMove={e => { if (e.currentTarget.hasPointerCapture(e.pointerId)) scrub(e); }}>
                    {caps.map((c, i) => (
                        <div key={i} className={'tlb' + (i === sel ? ' on' : '') + (c.words.some(w => w.uncertain) ? ' needs-review' : '')} style={{ left: pct(c.start), width: pct(c.end - c.start) }}
                            onPointerDown={e => { e.stopPropagation(); if (!e.isPrimary || e.button !== 0) return; if (e.shiftKey) drag(e, i, 'm'); else tap(e, i); }} title={c.words.map((w) => w.t).join(' ')}>
                            <span className="tlh l" onPointerDown={(e) => drag(e, i, 'l')} />
                            <span className="tl-move" title="Drag to move caption" onPointerDown={e => drag(e, i, 'm')}>⋮</span><span className="tlt">{c.words.map((w, j) => <span key={j} onPointerDown={e => { if (e.shiftKey) return; e.stopPropagation(); tap(e, i, j); }}>{w.t}{j < c.words.length - 1 ? " " : ""}</span>)}</span>
                            <span className="tlh r" onPointerDown={(e) => drag(e, i, 'r')} />
                        </div>
                    ))}
                    <div className="tlp" style={{ left: pct(Math.min(t, duration)) }}>
                        <span className="tl-playhead-grip" role="slider" tabIndex={0} aria-label="Video playhead" aria-valuemin={0} aria-valuemax={duration} aria-valuenow={Math.min(t, duration)} onPointerDown={e => { e.stopPropagation(); startScrub(e); }} onPointerMove={e => { if (e.currentTarget.hasPointerCapture(e.pointerId)) { e.stopPropagation(); scrub(e); } }} onKeyDown={e => { if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') { e.preventDefault(); onSeek(Math.max(0, Math.min(duration, t + (e.key === 'ArrowLeft' ? -1 : 1)))); } }} />
                    </div>
                </div>
            </div>
        </div>
    );
}
