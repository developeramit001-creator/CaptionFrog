'use client';
import useConfirm from './useConfirm';
import { toast } from '../lib/toast';
import { FONTS } from '../lib/styles';
import { useState, useRef, useContext, useEffect } from 'react';
import { BASE_DRAFT, patchOf, useStyleDraft, WordStylePanel, WordsPreview, CaptionWidth } from './WordStyle';
import { positionAt, widthAt } from '../lib/position-timeline';

const DEV = /[\u0900-\u097f]/;
const f2 = v => (Math.round(v * 100) / 100).toFixed(2);

// Time-based styling: pick a start/end, every word spoken in that window gets the chosen style.
// Position (X/Y) is optional and never changes unless "Change position" is on.
export default function PositionTimeline({ st, pos, setPos, t, duration, disabled, expanded = false, caps = [], onCommit, onSuccess }) {
    const [ask, confirmation] = useConfirm();
    const [start, S] = useState(() => f2(t || 0)), [end, E] = useState(() => f2(Math.min(duration || 0, (t || 0) + 3)));
    const [x, X] = useState('50'), [y, Y] = useState('20'), [smooth, M] = useState(true), [usePos, setUsePos] = useState(false);
    const [boxW, setBoxW] = useState(null);
    const widthCap = useContext(CaptionWidth);
    const here = positionAt(pos, t), hereX = String(Math.round(here.x)), hereY = String(Math.round(here.y));
    const [msg, setMsg] = useState(''), [ok, setOk] = useState(''), [editing, setEditing] = useState(null);
    const { draft, setDraft, touched, setTouched, update } = useStyleDraft(true, BASE_DRAFT);
    useEffect(() => { if (editing === null && !usePos) { X(hereX); Y(hereY); } }, [hereX, hereY, editing, usePos]); // eslint-disable-line react-hooks/exhaustive-deps
    const timer = useRef(null);
    const ranges = pos.ranges || [];

    const lo = Number(start), hi = Number(end);
    const valid = start.trim() !== '' && end.trim() !== '' && Number.isFinite(lo) && Number.isFinite(hi) && lo >= 0 && hi <= duration + 1e-6 && hi > lo;
    const inRange = w => valid && w.e > lo && w.s < hi;
    const hit = caps.map((cap, a) => ({ a, n: cap.words.filter(inRange).length })).filter(h => h.n);
    const count = hit.reduce((s, h) => s + h.n, 0);
    const hindi = caps.some(cap => cap.words.some(w => inRange(w) && DEV.test(w.t)));
    const fname = FONTS[st.font] ? st.font : 'Hind';
    const patch = patchOf(draft, touched);
    const rows = hit.slice(0, 3).map(h => ({ words: caps[h.a].words.map(w => { const on = inRange(w); return { t: w.t, on, style: on ? { ...w.style, ...patch } : w.style }; }) }));
    const label = valid ? `Preview · ${f2(lo)}s – ${f2(hi)}s · ${hit.length} caption${hit.length === 1 ? '' : 's'} · ${count} word${count === 1 ? '' : 's'} will be styled` : 'Preview · enter a valid start and end time';

    const Q = text => { setMsg(text); if (text) toast(text, 'warning'); };
    const flash = text => { setOk(text); clearTimeout(timer.current); timer.current = setTimeout(() => setOk(''), 3000); };
    const clearForm = () => { setTouched([]); setDraft({ ...BASE_DRAFT }); setEditing(null); setUsePos(false); setBoxW(null); Q(''); };

    async function apply() {
        Q('');
        if (!valid) { Q('Enter valid start and end seconds within the video.'); return; }
        const wantsStyle = touched.length > 0;
        if (!wantsStyle && !usePos && boxW === null) { Q('Change at least one style option, or turn on “Change position”.'); return; }
        if (wantsStyle && !count) { Q('No words are spoken in this time range. Move the start or end.'); return; }
        const px = Number(x), py = Number(y);
        if (usePos && ([x, y].some(v => !v.trim()) || !Number.isFinite(px) || !Number.isFinite(py) || px < 0 || px > 100 || py < 0 || py > 100)) { Q('Enter valid X/Y percentages within the video.'); return; }
        if (usePos && ranges.some((v, i) => i !== editing && Number.isFinite(v.x) && lo < v.end && hi > v.start)) { Q('Position ranges cannot overlap. Remove or edit the existing one first.'); return; }
        const what = [wantsStyle ? `styling to ${count} word${count === 1 ? '' : 's'}` : '', usePos ? 'a new position' : '', boxW !== null ? `${boxW}% caption width` : ''].filter(Boolean).join(' and ');
        if (!(await ask(`Apply ${what} from ${f2(lo)}s to ${f2(hi)}s?`, 'Apply'))) return;
        if (wantsStyle) onCommit(caps.map(cap => cap.words.some(inRange) ? { ...cap, locked: true, words: cap.words.map(w => inRange(w) ? { ...w, style: { ...w.style, ...patch } } : w) } : cap));
        if (usePos || editing !== null || boxW !== null) {
            const old = editing !== null ? ranges[editing] : null;
            const legacy = old?.style && Object.values(old.style).some(v => v !== undefined) ? old.style : null;
            const r = usePos ? { start: lo, end: hi, x: px, y: py, smooth, style: legacy || {} } : legacy || boxW !== null || old?.w != null ? { start: lo, end: hi, style: legacy || {} } : null;
            if (r && (boxW !== null || old?.w != null)) r.w = boxW ?? old.w;
            setPos(p => ({ ...p, ranges: [...(p.ranges || []).filter((_, i) => i !== editing), ...(r ? [r] : [])].sort((a, b) => a.start - b.start) }));
        }
        const text = [wantsStyle ? `${count} word${count === 1 ? '' : 's'} styled` : '', usePos ? 'position saved' : '', boxW !== null ? 'caption width saved' : ''].filter(Boolean).join(' · ');
        setTouched([]); setDraft({ ...BASE_DRAFT }); setEditing(null); setUsePos(false); setBoxW(null);
        flash(text); onSuccess?.(text.charAt(0).toUpperCase() + text.slice(1) + '.', true);
    }

    return <details open={expanded || undefined} className="cf-position-ranges"><summary>Caption style timeline</summary>{confirmation}
        <p className="mute">Choose a time range. Every word spoken in it gets the style you pick below. Position stays as it is unless you turn it on.</p>
        <fieldset disabled={disabled}>
            <div className="cf-word-fields">
                <label>Start (seconds)<input type="number" step=".01" value={start} onChange={e => S(e.target.value)} /></label>
                <label>End (seconds)<input type="number" step=".01" value={end} onChange={e => E(e.target.value)} /></label>
                <button type="button" className="btn ghost sm" onClick={() => S(f2(t))}>Start = playhead</button>
                <button type="button" className="btn ghost sm" onClick={() => E(f2(t))}>End = playhead</button>
            </div>
            <CaptionWidth.Provider value={widthCap && { ...widthCap, w: boxW ?? widthAt(pos, Number.isFinite(lo) ? lo : t), setW: setBoxW }}><WordsPreview rows={rows} more={hit.length - rows.length} label={label} empty="No words are spoken in this range." st={st} fname={fname} /></CaptionWidth.Provider>
            <div className="cf-word-fields">
                <WordStylePanel draft={draft} update={update} st={st} hindi={hindi} />
                <details className="cf-word-style" open={usePos || editing !== null || undefined}><summary>Change caption position (optional)</summary>
                    <label><input type="checkbox" checked={usePos} onChange={e => setUsePos(e.target.checked)} /> Move captions in this range</label>
                    {usePos && <div className="cf-word-style-grid"><label>X (%)<input type="number" value={x} onChange={e => X(e.target.value)} /></label><label>Y (%)<input type="number" value={y} onChange={e => Y(e.target.value)} /></label><label><input type="checkbox" checked={smooth} onChange={e => M(e.target.checked)} /> Smooth entry</label></div>}
                </details>
                <div className="cf-word-save-actions cf-sticky-actions">
                    {(msg || ok) && <p className="cf-done" role="status">{msg || `✓ ${ok}`}</p>}
                    <button type="button" className="btn ghost sm" onClick={async () => { if (!(touched.length || usePos || editing !== null) || await ask('Clear the style options and position you set here? Nothing has been applied yet.', 'Clear')) clearForm(); }}>Clear</button>
                    <button type="button" className="btn sm" disabled={!valid} onClick={apply}>{editing !== null ? 'Save changes' : count ? `Apply to ${count} word${count === 1 ? '' : 's'}` : 'Apply'}</button>
                </div>
            </div>
            {ranges.length > 0 && <div><small className="mute">Saved position ranges</small>{ranges.map((r, i) => <div className="cf-position-row" key={i}><span>{r.start}–{r.end}s · {Number.isFinite(r.x) ? `X ${r.x}% / Y ${r.y}%` : 'Style (older)'}</span>
                {(Number.isFinite(r.x) || Number.isFinite(r.w)) && <button type="button" className="btn ghost sm" onClick={() => { S(String(r.start)); E(String(r.end)); setUsePos(Number.isFinite(r.x)); X(String(r.x ?? here.x)); Y(String(r.y ?? here.y)); M(r.smooth ?? true); setEditing(i); setBoxW(r.w ?? null); }}>Edit</button>}
                <button type="button" className="btn ghost sm" onClick={async () => { if (await ask('Remove this range? Captions will use their default position and styling there.', 'Remove range')) { setPos(p => ({ ...p, ranges: p.ranges.filter((_, j) => j !== i) })); clearForm(); flash('Range removed'); onSuccess?.('Range removed.', true); } }}>Remove</button></div>)}</div>}
        </fieldset>
    </details>;
}
