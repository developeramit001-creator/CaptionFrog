'use client';
import { useRef } from 'react';

// Caption blocks on a time axis: click = jump, drag the middle = move, drag the edges = change start / end.
export default function Timeline({ caps, duration, t, sel, onSelect, onSeek, onEdit }) {
    const track = useRef(null);
    if (!duration) return null;
    const scrub = e => {
        const r = track.current.getBoundingClientRect();
        onSeek(Math.max(0, Math.min(duration, ((e.clientX - r.left) / r.width) * duration)));
    };
    const startScrub = e => {
        if (e.button !== 0) return;
        e.preventDefault(); e.currentTarget.setPointerCapture(e.pointerId); scrub(e);
    };
    const pct = (v) => `${(v / duration) * 100}%`;

    const drag = (e, i, mode) => {
        e.preventDefault(); e.stopPropagation(); onSelect(i);
        const W = track.current.getBoundingClientRect().width, x0 = e.clientX, g = 'tl' + Date.now();
        const mv = (m) => onEdit(i, mode, ((m.clientX - x0) / W) * duration, g);
        const up = () => { window.removeEventListener('pointermove', mv); window.removeEventListener('pointerup', up); window.removeEventListener('pointercancel', up); };
        window.addEventListener('pointermove', mv); window.addEventListener('pointerup', up); window.addEventListener('pointercancel', up);
    };

    return (
        <div className="tl" ref={track}
            onPointerDown={startScrub} onPointerMove={e => { if (e.currentTarget.hasPointerCapture(e.pointerId)) scrub(e); }}>
            {caps.map((c, i) => (
                <div key={i} className={'tlb' + (i === sel ? ' on' : '') + (c.words.some(w => w.uncertain) ? ' needs-review' : '')} style={{ left: pct(c.start), width: pct(c.end - c.start) }}
                    onPointerDown={e => { onSelect(i); if (e.shiftKey) drag(e, i, 'm'); }} title={c.words.map((w) => w.t).join(' ')}>
                    <span className="tlh l" onPointerDown={(e) => drag(e, i, 'l')} />
                    <span className="tl-move" title="Drag to move caption" onPointerDown={e => drag(e, i, 'm')}>⋮</span><span className="tlt">{c.words.map((w) => w.t).join(' ')}</span>
                    <span className="tlh r" onPointerDown={(e) => drag(e, i, 'r')} />
                </div>
            ))}
            <div className="tlp" style={{ left: pct(Math.min(t, duration)) }}>
                <span className="tl-playhead-grip" role="slider" tabIndex={0} aria-label="Video playhead" aria-valuemin={0} aria-valuemax={duration} aria-valuenow={Math.min(t, duration)} onPointerDown={e => { e.stopPropagation(); startScrub(e); }} onPointerMove={e => { if (e.currentTarget.hasPointerCapture(e.pointerId)) { e.stopPropagation(); scrub(e); } }} onKeyDown={e => { if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') { e.preventDefault(); onSeek(Math.max(0, Math.min(duration, t + (e.key === 'ArrowLeft' ? -1 : 1)))); } }} />
            </div>
        </div>
    );
}
