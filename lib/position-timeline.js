// Caption box width at a time: a saved timeline range wins over the video-wide width.
export function widthAt(base, time) {
    const r = (base.ranges || []).find(v => Number.isFinite(v.w) && time >= v.start && time < v.end);
    return r ? r.w : base.w ?? 75;
}
export function positionAt(base, time) {
    const ranges = (base.ranges || []).filter(v => Number.isFinite(v.x) && Number.isFinite(v.y)); const r = ranges.find(v => time >= v.start && time < v.end);
    if (!r) return { x: base.x, y: base.y };
    const prev = ranges.find(v => Math.abs(v.end - r.start) < .001) || base;
    const f = r.smooth ? Math.min(1, Math.max(0, (time - r.start) / .25)) : 1;
    return { x: prev.x + (r.x - prev.x) * f, y: prev.y + (r.y - prev.y) * f };
}
export function positionCuts(base, start, end) { const cuts = []; for (const r of base.ranges || []) { for (const v of [r.start, r.end]) if (v > start && v < end) cuts.push(v); if (r.smooth && Number.isFinite(r.x)) for (let i = 1; i <= 13; i++) { const v = r.start + Math.min(.25, i * .02); if (v > start && v < end && v < r.end) cuts.push(v); } } return cuts; }
