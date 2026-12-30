'use client';
import { createContext, useContext, useState, useEffect, useMemo, useRef } from 'react';
import { isPremium, premiumForWord, wordArtShapes } from '../lib/premium-motion';
import { toast } from '../lib/toast';
import MotionLook from './MotionLook';
import { FONTS, ANIMS } from '../lib/styles';
import { wordFont, wordText, wordDecoration, individualMotion, wordFx, wordFxCss } from '../lib/caption-render';
import { ensureFonts } from '../lib/export';
import StylePresetSelect, { VisualPicker } from './StylePresentSelect';
import ColorField from './ColorField';
import useConfirm from './useConfirm';

// Shared by "Edit words" (one / many words) and "Style timeline" (all words in a time range).
export const BASE_DRAFT = { color: '', font: '', size: 100, shadow: null, textCase: '', rotate: 0 };

export const toWordStyle = d => ({
    ...Object.fromEntries(['animation', 'background', 'borderColor', 'borderWidth', 'padding', 'radius'].map(k => [k, d[k]])),
    wordWidth: d.wordWidth, boxW: d.boxW, color: d.color || undefined, font: d.font || undefined, size: Number(d.size) || 100, rotate: Number(d.rotate) || 0,
    shadow: d.shadow ?? undefined, textCase: d.textCase || undefined,
    italic: d.italic, underline: d.underline, strike: d.strike, spacing: d.spacing, gap: d.gap, lineGap: d.lineGap,
    pmA: d.pmA, pmB: d.pmB, pmArt: d.pmArt, emoji: d.emoji, emojiSize: d.emojiSize, emojiPos: d.emojiPos, emojiColor: d.emojiColor
});
// Only the options the user actually touched, so words keep the rest of their own styling.
export const patchOf = (d, keys) => { const full = toWordStyle(d); return Object.fromEntries(keys.filter(k => k in full).map(k => [k, full[k]])); };

export function useStyleDraft(track, initial = {}) {
    const [draft, setDraft] = useState({ ...initial }), [touched, setTouched] = useState([]);
    const update = (next, mark) => {
        if (track) {
            const keys = mark || Object.keys(next).filter(k => next[k] !== draft[k]);
            if (keys.length) setTouched(t => [...new Set([...t, ...keys])]);
        }
        setDraft(next);
    };
    return { draft, setDraft, touched, setTouched, update };
}

const Field = ({ label, full, children }) => <label className={'cf-field' + (full ? ' full' : '')}><span className="cf-field-label">{label}</span>{children}</label>;

export function WordStylePanel({ draft, update, st, hindi }) {
    const [ask, confirmation] = useConfirm();
    const set = (k, v) => update({ ...draft, [k]: v });
    const shadow = draft.shadow ?? st.shadow ?? 0, spacing = draft.spacing ?? st.spacing ?? 0;
    const RESET = { wordWidth: 100, rotate: 0, animation: '', background: '', borderWidth: 0, borderColor: '', padding: 0, radius: 0, color: '', font: '', size: 100, shadow: null, textCase: '', italic: undefined, underline: undefined, strike: undefined, spacing: undefined, gap: undefined, lineGap: undefined, pmA: undefined, pmB: undefined, pmArt: undefined, emoji: undefined, emojiSize: undefined, emojiPos: undefined, emojiColor: undefined };
    const custom = Object.keys(RESET).some(k => { const v = draft[k]; return v !== undefined && v !== null && v !== '' && v !== RESET[k]; });
    const gap = draft.gap ?? st.wordGap ?? 100;
    return (
        <div className="cf-style-panel" style={{ gridColumn: '1 / -1', display: 'grid', gap: 8, minWidth: 0 }}>
            <StylePresetSelect label="Quick style" onPick={async s => {
                if (custom && !(await ask('Applying this quick style will replace the font, colours, motion and other style options you set here.', 'Apply style'))) return;
                const bg = s.hbox || s.box || '';
                const patch = { font: hindi && !FONTS[s.font]?.dev ? draft.font : s.font, color: s.box ? s.c1 : s.c2, textCase: s.upper ? 'upper' : 'original', animation: s.anim && s.anim !== 'none' ? s.anim : '', background: bg, padding: bg ? (s.hbox ? 8 : 6) : 0, radius: bg ? (s.hbox ? 20 : 10) : 0, shadow: s.shadow ?? 0 };
                update({ ...draft, ...patch }, Object.keys(patch));
                toast(`Quick style selected: ${s.name}`, 'info');
            }} />
            <details open className="cf-word-style"><summary>Text</summary><div className="cf-word-style-grid">
                <Field label="Color" full><ColorField label="Text colour" value={draft.color || st.c2 || '#ffffff'} onChange={v => set('color', v)} /></Field>
                <div className="cf-field"><span className="cf-field-label">Font</span><VisualPicker kind="font" label="Font" value={draft.font || ''} onPick={v => set('font', v)} hindi={hindi} /></div>
                <Field label="Text case"><select className="capin" value={draft.textCase || ''} onChange={e => set('textCase', e.target.value)}><option value="">Caption default</option><option value="original">Original</option><option value="upper">UPPERCASE</option><option value="lower">lowercase</option></select></Field>
                <Field label={`Word width (${draft.wordWidth ?? 100}%)`}><input type="range" min="0" max="100" value={draft.wordWidth ?? 100} onChange={e => set('wordWidth', +e.target.value)} /></Field>
                <Field label={`Zoom (${draft.size || 100}%)`}><input type="range" min="50" max="200" step="5" value={draft.size || 100} onChange={e => set('size', +e.target.value)} /></Field>
                <Field label={`Rotate (${draft.rotate || 0}°)`}><input type="range" min="0" max="360" step="1" value={draft.rotate === 360 ? 360 : ((draft.rotate || 0) % 360 + 360) % 360} onChange={e => set('rotate', +e.target.value)} /></Field>
                <Field label={`Letter spacing (${spacing}%)`}><input type="range" min="-100" max="100" value={spacing} onChange={e => set('spacing', +e.target.value)} /></Field>
                <Field label={`Word spacing (${gap - 100}%)`}><input type="range" min="-100" max="100" step="5" value={gap - 100} onChange={e => set('gap', 100 + +e.target.value)} /></Field>
                <Field label={`Line spacing (${(draft.lineGap ?? st.lineGap ?? 100) - 100}%)`}><input type="range" min="-100" max="100" step="5" value={(draft.lineGap ?? st.lineGap ?? 100) - 100} onChange={e => set('lineGap', 100 + +e.target.value)} /></Field>
                <div className="cf-fx-row">{[['italic', 'Italic'], ['underline', 'Underline'], ['strike', 'Strikethrough']].map(([k, l]) => <label key={k} className="cf-inline"><input type="checkbox" checked={!!(draft[k] ?? st[k])} onChange={e => set(k, e.target.checked)} />{l}</label>)}</div>
            </div></details>
            <details open className="cf-word-style"><summary>Motion &amp; shadow</summary><div className="cf-word-style-grid">
                {isPremium(st.anim) ? <p className="mute">This graphic style has its own motion, so animation is locked.</p> : <div className="cf-field"><span className="cf-field-label">Animation</span><VisualPicker kind="motion" label="Animation" value={draft.animation || ''} onPick={v => set('animation', v)} hindi={hindi} /></div>}
                <Field label={`Shadow (${Math.round(shadow * 100)}%)`}><input type="range" min="0" max="30" value={Math.round(shadow * 100)} onChange={e => set('shadow', +e.target.value / 100)} /></Field>
            </div></details>
            <MotionLook word value={draft} animId={isPremium(draft.animation) ? draft.animation : isPremium(st.graphicAnim || st.anim) ? (st.graphicAnim || st.anim) : null} highlight={draft.color || st.c2} onPatch={o => update({ ...draft, ...o }, Object.keys(o))} />
            <details className="cf-word-style"><summary>Background &amp; border</summary><div className="cf-word-style-grid">
                <Field label="Background" full><div className="cf-color-line"><ColorField label="Background colour" value={draft.background || '#000000'} onChange={v => set('background', v)} /><button type="button" className="btn ghost sm" onClick={() => set('background', '')}>Clear</button></div></Field>
                <Field label="Border color" full><ColorField label="Border colour" value={draft.borderColor || '#ffffff'} onChange={v => set('borderColor', v)} /></Field>
                {[['borderWidth', 'Border width', 15], ['padding', 'Padding', 40], ['radius', 'Radius', 50]].map(([k, label, max]) => <Field key={k} label={label}><input type="range" min="0" max={max} value={draft[k] || 0} onChange={e => set(k, +e.target.value)} /></Field>)}
            </div></details>
            <button type="button" className="btn ghost sm" onClick={async () => { if (await ask('Reset all style options shown here (font, colours, motion, spacing, background and border)? Nothing is saved until you apply.', 'Reset style')) update({ ...draft, ...RESET }, Object.keys(RESET)); }}>Reset style</button>
            {confirmation}
        </div>
    );
}

// rows: [{ words: [{ t, on, style }] }]. Words with on=true are the ones being edited; the rest are dimmed context.
// One preview loop: a short pause on the first frame, then the motion plays and holds.
const LOOP_MS = 2800, MOTION_AT = .45;
// The video's caption width, shared with the Edit words and Style timeline previews.
export const CaptionWidth = createContext(null);
const clampW = w => Math.round(Math.min(100, Math.max(0, w)));

function WidthBox({ children }) {
    const cap = useContext(CaptionWidth);
    const screen = useRef(null);
    const [screenW, setScreenW] = useState(0);
    useEffect(() => {
        if (!screen.current) return undefined;
        const seen = new ResizeObserver(([e]) => setScreenW(e.contentRect.width));
        seen.observe(screen.current);
        return () => seen.disconnect();
    }, []);
    if (!cap) return children(22);
    const drag = side => e => {
        if (e.pointerType === 'mouse' && e.button !== 0) return;
        e.preventDefault(); e.stopPropagation();
        const el = e.currentTarget, x = e.clientX, y = e.clientY; let sideways = e.pointerType === 'touch' ? null : true; // null = direction not decided yet
        const start = cap.w, full = screen.current.getBoundingClientRect().width;
        el.setPointerCapture(e.pointerId);
        const move = m => { if (sideways === null && Math.hypot(m.clientX - x, m.clientY - y) >= 6) sideways = Math.abs(m.clientX - x) > Math.abs(m.clientY - y); if (sideways && m.pointerId === e.pointerId && full > 0) cap.setW(clampW(start + side * (m.clientX - x) / full * 200)); };
        const up = m => { if (m.pointerId !== e.pointerId) return; el.removeEventListener('pointermove', move); el.removeEventListener('pointerup', up); el.removeEventListener('pointercancel', up); el.removeEventListener('lostpointercapture', up); };
        el.addEventListener('pointermove', move); el.addEventListener('pointerup', up); el.addEventListener('pointercancel', up); el.addEventListener('lostpointercapture', up);
    };
    return (<>
        <div className="cf-wbox-tools" role="group" aria-label="Caption width">
            <small>Width {cap.w}% · {cap.label || 'all captions'}</small><input aria-label="Width percentage" type="range" min="0" max="100" value={cap.w} onChange={e => cap.setW(+e.target.value)} />
            {[[55, 'Narrow'], [75, 'Medium'], [90, 'Wide']].map(([w, n]) => <button type="button" key={w} className="btn ghost sm" aria-pressed={cap.w === w} onClick={() => cap.setW(w)}>{n}</button>)}
        </div>
        <div className="cf-wbox-screen" ref={screen}>
            <div className="cf-wbox" style={{ width: `${Math.max(1, cap.wordOnly ? 100 : cap.w)}%` }}>
                {[-1, 1].map(side => <span key={side} className={'cf-wbox-handle ' + (side < 0 ? 'left' : 'right')} title="Drag to set caption width" onPointerDown={drag(side)} />)}
                <div className="cf-wbox-rows">{children(screenW ? Math.max(12, Math.min(30, screenW * cap.ratio)) : 22)}</div>
            </div>
        </div>
    </>);
}

export function WordsPreview({ rows, more = 0, label, empty, st, fname }) {
    const [elapsed, setElapsed] = useState(0);
    const origin = useRef(null);
    // Restart the loop whenever the pending style changes, so the person sees the new font, motion or style play from the start.
    const sig = useMemo(() => JSON.stringify(rows), [rows]);
    useEffect(() => { origin.current = null; }, [sig]);
    useEffect(() => { let id; const tick = now => { origin.current ??= now; setElapsed(((now - origin.current) % LOOP_MS) / 1000); id = requestAnimationFrame(tick); }; id = requestAnimationFrame(tick); return () => cancelAnimationFrame(id); }, []);
    const fk = JSON.stringify([...new Set(rows.flatMap(r => r.words.map(w => wordFont({ t: w.t, style: w.style || {} }, fname))))]);
    useEffect(() => { ensureFonts(JSON.parse(fk)).catch(() => { }); }, [fk]);
    return (
        <div className="cf-word-live cf-sticky-preview" aria-label="Live preview">
            <small>{label}</small>
            {!rows.length && <div className="cf-prev-row"><small>{empty}</small></div>}
            <WidthBox>{px => rows.map((r, n) => (
                <div className="cf-prev-row" key={n} style={{ background: st.box || 'transparent', borderRadius: st.box ? 8 : 0, padding: st.box ? '3px 8px' : 0 }}>
                    {r.words.map((w, k) => {
                        const ws = { t: w.t, style: w.style || {} }, font = wordFont(ws, fname), size = px * (ws.style.size || 100) / 100;
                        const m = w.on ? individualMotion({ s: MOTION_AT, e: 2.8, style: ws.style }, st, Math.max(elapsed, MOTION_AT)) : { scale: 1, opacity: 1, dx: 0, dy: 0 };
                        const d = wordDecoration(ws, size, st, w.on), sh = ws.style.shadow ?? st.shadow ?? 0;
                        const width = Math.max(size, wordText(ws, st).length * size * .55), art = w.on ? wordArtShapes(ws, st, Math.max(0, elapsed - MOTION_AT), 0, 0, width, size * 1.15, size) : [];
                        return <span key={k} style={{ display: 'inline-block', position: 'relative', isolation: 'isolate', marginLeft: k ? `${.25 * Math.max(0, Math.min(400, Number(w.style?.gap ?? st.wordGap ?? 100))) / 100}em` : 0, fontFamily: `"${font}", Hind, sans-serif`, fontWeight: FONTS[font]?.w, ...wordFxCss(wordFx(ws, st), size), fontSize: size, color: ws.style.color || (w.on ? st.c2 : st.c1), opacity: (w.on ? 1 : .5) * (m.opacity ?? 1), transform: `translate(${(m.dx || 0) * size}px,${(m.dy || 0) * size}px) scale(${m.scale}) rotate(${w.style?.rotate || 0}deg) scaleX(${(w.style?.wordWidth ?? 100) / 100})`, background: d.background, padding: d.padding, border: `${d.border}px solid ${d.borderColor}`, borderRadius: d.radius, WebkitTextStroke: st.sw ? `${size * st.sw}px ${st.stroke}` : undefined, paintOrder: 'stroke fill', textShadow: sh ? `0 ${size * sh}px ${size * sh * .6}px #0009` : 'none', outline: w.on ? '1px dashed #ffffff88' : undefined, outlineOffset: 3 }}>{art.length > 0 && <svg aria-hidden="true" viewBox={`${-width / 2} ${-size * .575} ${width} ${size * 1.15}`} style={{ position: 'absolute', inset: 0, width: '100%', height: '100%', overflow: 'visible', zIndex: -1, pointerEvents: 'none' }}>{art.map((a, j) => <polygon key={j} points={a.points.map(p => p.join(',')).join(' ')} fill={a.color} opacity={a.opacity} />)}</svg>}{wordText(ws, st)}</span>;
                    })}
                </div>
            ))}</WidthBox>
            {more > 0 && <small>+{more} more caption{more > 1 ? 's' : ''}</small>}
        </div>
    );
}
