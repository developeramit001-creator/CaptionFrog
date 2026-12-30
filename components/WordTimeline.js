'use client';
import useConfirm from './useConfirm';
import { toast } from '../lib/toast';
import { useState, useRef, useContext } from 'react';
import { editWord, insertWord, fmt } from '../lib/editing';
import ColorField from './ColorField';
import { BASE_DRAFT, toWordStyle, patchOf, useStyleDraft, WordStylePanel, WordsPreview, CaptionWidth } from './WordStyle';

const DEV = /[\u0900-\u097f]/;
const key = (a, b) => a + ':' + b;
const isStyled = s => Object.entries(s || {}).some(([k, x]) => x !== undefined && x !== null && x !== '' && (k === 'gap' || k === 'lineGap' ? x !== 100 : x !== 0 && !(k === 'size' && x === 100)));

export default function WordTimeline({ caps, duration, t, onSeek, onCommit, disabled, st, fname, onSuccess, onOpenCaption }) {
    const [ask, confirmation] = useConfirm();
    const [selected, setSelected] = useState(null), [newWord, setNewWord] = useState(''), [done, setDone] = useState('');
    const [multi, setMulti] = useState(false), [picked, setPicked] = useState([]), [perWord, setPerWord] = useState({});
    const { draft, setDraft, touched, setTouched, update } = useStyleDraft(multi);
    const [i, j] = selected || [-1, -1]; const c = caps[i], w = c?.words[j];
    const initialDraft = useRef(null), lastPick = useRef(null), doneTimer = useRef(null);
    const flat = caps.flatMap((cap, a) => cap.words.map((_, b) => [a, b]));
    const pickedKeys = new Set(picked.map(([a, b]) => key(a, b)));
    const hindi = multi ? picked.some(([a, b]) => DEV.test(caps[a]?.words[b]?.t || '')) : DEV.test(draft.text || '');
    const dirty = () => selected && (JSON.stringify(draft) !== initialDraft.current || newWord.trim());
    const setMessage = message => { if (message) toast(message, 'warning'); };
    const flash = text => { setDone(text); clearTimeout(doneTimer.current); doneTimer.current = setTimeout(() => setDone(''), 2500); };

    const choose = async (a, b, ev) => {
        if (multi) { pick(a, b, ev); return; }
        if (a === i && b === j) return;
        if (dirty() && !(await ask('Switch words and discard unsaved changes?', 'Switch word'))) return;
        const v = caps[a].words[b]; setSelected([a, b]); setNewWord('');
        const nextDraft = { ...v.style, text: v.t, start: String(v.s), end: String(v.e), color: v.style?.color || '', font: v.style?.font || '', size: v.style?.size || 100, shadow: v.style?.shadow ?? null, textCase: v.style?.textCase || '' };
        initialDraft.current = JSON.stringify(nextDraft); setDraft(nextDraft); setMessage(''); onSeek(v.s);
    };
    const pick = (a, b, ev) => {
        const idx = flat.findIndex(([x, y]) => x === a && y === b);
        if (ev?.shiftKey && lastPick.current != null) {
            const lo = Math.min(lastPick.current, idx), hi = Math.max(lastPick.current, idx);
            setPicked(p => { const m = new Map(p.map(v => [v.join(':'), v])); flat.slice(lo, hi + 1).forEach(v => m.set(v.join(':'), v)); return [...m.values()]; });
        } else {
            lastPick.current = idx;
            setPicked(p => p.some(([x, y]) => x === a && y === b) ? p.filter(([x, y]) => !(x === a && y === b)) : [...p, [a, b]]);
            onSeek(caps[a].words[b].s);
        }
    };
    const discard = () => { initialDraft.current = null; setSelected(null); setDraft({}); setNewWord(''); setMessage(''); };
    const resetMulti = () => { setTouched([]); setPerWord({}); setDraft({ ...BASE_DRAFT }); };
    const setMode = async next => {
        if (next === multi) return;
        if (!multi && dirty() && !(await ask('Switch to multiple words and discard unsaved changes?', 'Switch'))) return;
        if (multi && (touched.length || Object.keys(perWord).length) && !(await ask('Switch to one word and discard style changes you have not applied?', 'Switch'))) return;
        initialDraft.current = null; lastPick.current = null; setSelected(null); setNewWord(''); setMessage(''); setPicked([]); setTouched([]); setPerWord({}); setDone('');
        setDraft(next ? { ...BASE_DRAFT } : {}); setMulti(next);
    };

    const apply = () => {
        if (!w || disabled) return;
        if (!String(draft.start).trim() || !String(draft.end).trim()) { setMessage('Enter both start and end times.'); return; }
        const next = editWord(caps, i, j, draft.text, Number(draft.start), Number(draft.end));
        if (next === caps) { setMessage('Use one word and valid times within the neighbouring word boundaries. Shorten or move adjacent words first.'); return; }
        const style = { ...w.style, ...toWordStyle(draft), boxW: w.style?.boxW };
        onCommit(next.map((cap, a) => a === i ? { ...cap, words: cap.words.map((word, b) => b === j ? { ...word, style } : word) } : cap));
        discard(); onSuccess?.('Word updated successfully.');
    };
    const applyMany = async () => {
        if (disabled || !picked.length) return;
        if (!touched.length && !Object.keys(perWord).length) { setMessage('Change at least one style option (or a word colour) first, then apply.'); return; }
        const patch = patchOf(draft, touched);
        if (!(await ask(`Apply this style to ${picked.length} word${picked.length > 1 ? 's' : ''}?`, 'Apply'))) return;
        const next = caps.map((cap, a) => cap.words.some((_, b) => pickedKeys.has(key(a, b))) ? { ...cap, locked: true, words: cap.words.map((word, b) => { const k = key(a, b); return pickedKeys.has(k) ? { ...word, style: { ...word.style, ...patch, ...(perWord[k] ? { color: perWord[k] } : {}) } } : word; }) } : cap);
        const n = picked.length;
        onCommit(next); resetMulti();
        flash(`${n} word${n > 1 ? 's' : ''} styled`); onSuccess?.(`${n} word${n > 1 ? 's' : ''} styled successfully.`, true);
    };
    const add = async () => {
        if (disabled) return;
        const next = insertWord(caps, i, j, newWord, duration);
        if (next === caps) { setMessage('Enter one word. If there is no gap, shorten this word’s end or move the next word’s start to leave at least 0.05 seconds.'); return; }
        if (!(await ask(`Insert “${newWord}” after the selected word?`, 'Add word'))) return;
        onCommit(next); discard(); onSuccess?.('Word added successfully.');
    };

    // Live preview: the sentence(s) of the selected word(s), with the pending style applied to them.
    const picks = multi ? [...picked].sort((p, q) => p[0] - q[0] || p[1] - q[1]) : (w ? [[i, j]] : []);
    const capIdx = [...new Set(picks.map(([a]) => a))];
    const patch = multi ? patchOf(draft, touched) : null;
    const widthCap = useContext(CaptionWidth);
    const ownW = draft.wordWidth ?? (multi ? 100 : w?.style?.wordWidth ?? 100);
    const editWidth = widthCap && { ...widthCap, w: ownW ?? widthCap.w, label: 'selected words', setW: value => update({ ...draft, wordWidth: value }, ['wordWidth']), wordOnly: true };
    const rows = capIdx.slice(0, 3).map(a => ({
        words: caps[a].words.map((v, b) => {
            const on = multi ? pickedKeys.has(key(a, b)) : (a === i && b === j), k = key(a, b);
            if (!on) return { t: v.t, on, style: v.style };
            return multi ? { t: v.t, on, style: { ...v.style, ...patch, ...(perWord[k] ? { color: perWord[k] } : {}) } } : { t: draft.text || v.t, on, style: toWordStyle(draft) };
        })
    }));
    const label = multi ? `Preview · ${picked.length} word${picked.length === 1 ? '' : 's'} selected` : 'Preview · selected word';
    const sortedPicks = [...picks];

    return <div className="cf-word-editor">{confirmation}
        <div className="mute">{multi ? 'Tap words to select them (Shift + tap selects a range). Your style is applied to all selected words.' : 'Tap a word to edit its text, timing and style. Sentence grouping stays unchanged.'}</div>
        <div className="cf-mode-switch" role="group" aria-label="Selection mode">
            <button type="button" className={'btn sm' + (multi ? ' ghost' : '')} aria-pressed={!multi} onClick={() => setMode(false)}>One word</button>
            <button type="button" className={'btn sm' + (multi ? '' : ' ghost')} aria-pressed={multi} onClick={() => setMode(true)}>Multiple words</button>
            {multi && <><button type="button" className="btn ghost sm" onClick={() => { setPicked(flat); lastPick.current = null; }}>Select all</button><button type="button" className="btn ghost sm" disabled={!picked.length} onClick={() => { setPicked([]); lastPick.current = null; }}>Clear</button></>}
        </div>
        <div className="cf-word-track" aria-label="Individual word timeline">{caps.map((cap, a) => cap.words.map((v, b) => { const on = (a === i && b === j) || pickedKeys.has(key(a, b)); return <button type="button" key={key(a, b)} className={'btn ghost sm' + (on ? ' cf-word-selected' : '') + (isStyled(v.style) ? ' cf-word-styled' : '')} title={isStyled(v.style) ? 'Custom style added' : undefined} aria-pressed={on} onClick={e => choose(a, b, e)}>{v.t}<small>{fmt(v.s)} – {fmt(v.e)}</small></button>; }))}</div>

        {(multi ? picked.length > 0 : !!w) && <CaptionWidth.Provider value={editWidth}><WordsPreview rows={rows} more={capIdx.length - rows.length} label={label} st={st} fname={fname} /></CaptionWidth.Provider>}
        {multi && picked.length === 0 && <p className="mute">Select one or more words above to start styling.</p>}

        {multi && picked.length > 0 && <div className="cf-word-fields">
            <details className="cf-word-style"><summary>Different colour for each word (optional)</summary>
                <div style={{ display: 'grid', gap: 8, maxHeight: 180, overflowY: 'auto' }}>{sortedPicks.map(([a, b]) => { const k = key(a, b), wd = caps[a]?.words[b]; if (!wd) return null; return <label key={k} style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}><span style={{ minWidth: 64 }}>{wd.t}</span><ColorField label={`Colour for ${wd.t}`} value={perWord[k] || wd.style?.color || st.c2 || '#ffffff'} onChange={v => setPerWord(p => ({ ...p, [k]: v }))} /></label>; })}</div>
            </details>
            <WordStylePanel draft={draft} update={update} st={st} hindi={hindi} />
            <div className="cf-word-save-actions cf-sticky-actions">{done && <p className="cf-done" role="status">✓ {done}</p>}<button type="button" className="btn ghost sm" onClick={async () => { if (!(touched.length || Object.keys(perWord).length) || await ask('Discard the style changes you have not applied yet?', 'Discard changes')) resetMulti(); }}>Undo changes</button><button type="button" className="btn sm" disabled={disabled} onClick={applyMany}>Apply to {picked.length} word{picked.length > 1 ? 's' : ''}</button></div>
        </div>}

        {!multi && w && <div className="cf-word-fields" key={`${i}:${j}`}>
            <button type="button" className="btn ghost sm" onClick={async () => { if (!dirty() || await ask('Open caption and discard unsaved word changes?', 'Open caption')) onOpenCaption?.(i, j); }}>Open caption editor</button><label>Word<input className="capin" value={draft.text} onChange={e => setDraft({ ...draft, text: e.target.value })} /></label>
            <label>Start (sec)<input className="capin" type="number" step="0.01" value={draft.start} onChange={e => setDraft({ ...draft, start: e.target.value })} /></label>
            <label>End (sec)<input className="capin" type="number" step="0.01" value={draft.end} onChange={e => setDraft({ ...draft, end: e.target.value })} /></label>
            <WordStylePanel draft={draft} update={update} st={st} hindi={hindi} />
            <details className="cf-word-style"><summary>Add a word after this one</summary>
                <label>Insert after<input className="capin" value={newWord} onChange={e => setNewWord(e.target.value)} /></label>
                <button className="btn ghost sm" disabled={disabled} onClick={add}>+ Add word</button>
            </details>
            <div className="cf-word-save-actions cf-sticky-actions"><button type="button" className="btn ghost sm" onClick={async () => { if (!dirty() || await ask('Discard your unsaved changes to this word?', 'Discard changes')) discard(); }}>Don’t save</button><button type="button" className="btn sm" disabled={disabled} onClick={apply}>Save word</button></div>
        </div>}

    </div>;
}