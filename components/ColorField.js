'use client';
import { useState, useEffect, useRef } from 'react';

// Colour picker + editable hex box with Copy / Paste icons, so colours from other apps can be dropped in.
export const normHex = v => {
    const m = /^#?([0-9a-f]{3}|[0-9a-f]{6})$/i.exec(String(v ?? '').trim());
    if (!m) return null;
    let h = m[1].toLowerCase();
    if (h.length === 3) h = h.split('').map(c => c + c).join('');
    return '#' + h;
};

const Icon = ({ children }) => <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" focusable="false">{children}</svg>;
const CopyIcon = () => <Icon><rect x="9" y="9" width="11" height="11" rx="3" /><path d="M5 15V6a2 2 0 0 1 2-2h9" /></Icon>;
const PasteIcon = () => <Icon><path d="M9 4h6a1 1 0 0 1 1 1v2H8V5a1 1 0 0 1 1-1Z" /><path d="M8 5.5H6.5A2.5 2.5 0 0 0 4 8v10.5A2.5 2.5 0 0 0 6.5 21h11a2.5 2.5 0 0 0 2.5-2.5V8a2.5 2.5 0 0 0-2.5-2.5H16" /><path d="M9 14l2 2 4-4" /></Icon>;
const CheckIcon = () => <Icon><path d="M5 12.5l4.5 4.5L19 7.5" /></Icon>;
const WarnIcon = () => <Icon><path d="M12 8v5" /><path d="M12 16.5h.01" /><circle cx="12" cy="12" r="9" /></Icon>;

export default function ColorField({ value, onChange, label = 'Colour', showLabel = false, paste: showPaste = true }) {
    const [text, setText] = useState(normHex(value) || String(value || ''));
    const [bad, setBad] = useState(false);
    const [done, setDone] = useState(''); // 'copy' | 'paste' | 'bad' while the icon shows its result
    const [note, setNote] = useState('');
    const timer = useRef(0);
    useEffect(() => { setText(normHex(value) || String(value || '')); setBad(false); }, [value]);
    useEffect(() => () => clearTimeout(timer.current), []);
    const flash = (kind, msg) => { setDone(kind); setNote(msg); clearTimeout(timer.current); timer.current = setTimeout(() => { setDone(''); setNote(''); setBad(false); }, 1400); };
    const commit = raw => {
        const h = normHex(raw);
        if (!h) { setBad(true); return false; }
        setBad(false); setText(h);
        if (h !== normHex(value)) onChange(h);
        return true;
    };
    const copy = async () => {
        const h = normHex(value) || text;
        try { await navigator.clipboard.writeText(h); flash('copy', `${label} copied`); }
        catch { flash('bad', 'Copy is blocked. Press Ctrl+C in the hex box.'); }
    };
    const pasteColour = async () => {
        try { const ok = commit(await navigator.clipboard.readText()); flash(ok ? 'paste' : 'bad', ok ? `${label} pasted` : 'Not a hex colour'); }
        catch { flash('bad', 'Paste is blocked. Press Ctrl+V in the hex box.'); }
    };
    const iconFor = (kind, Idle) => done === kind ? <CheckIcon /> : done === 'bad' ? <WarnIcon /> : <Idle />;
    return (
        <span className={'cf-color-field' + (showLabel ? ' cf-color-row' : '')}>
            {showLabel && <span className="cf-color-name">{label.replace(/ colour$/i, '')}</span>}
            <input type="color" className="cf-swatch" value={normHex(value) || '#ffffff'} onChange={e => onChange(e.target.value)} aria-label={label} />
            <input type="text" className={'capin cf-hex' + (bad ? ' is-bad' : '')} inputMode="text" autoComplete="off" spellCheck={false} maxLength={9}
                value={text} placeholder="#RRGGBB" aria-label={`${label} hex code`} aria-invalid={bad} title={bad ? 'Use a hex code like #FF9900' : undefined}
                onChange={e => { setText(e.target.value); setBad(false); if (/^#?([0-9a-f]{6})$/i.test(e.target.value.trim())) commit(e.target.value); }}
                onPaste={e => { const t = e.clipboardData?.getData('text'); if (t) { e.preventDefault(); const ok = commit(t); flash(ok ? 'paste' : 'bad', ok ? `${label} pasted` : 'Not a hex colour'); } }}
                onBlur={() => { if (!commit(text)) { setText(normHex(value) || ''); setBad(false); } }}
                onKeyDown={e => { if (e.key === 'Enter') { e.preventDefault(); commit(text); } }} />
            <button type="button" className={'cf-icon-btn' + (done === 'copy' ? ' is-done' : '')} onClick={copy} aria-label={`Copy ${label} hex code`} title="Copy hex code">{iconFor('copy', CopyIcon)}</button>
            {showPaste && (<button type="button" className={'cf-icon-btn' + (done === 'paste' ? ' is-done' : done === 'bad' ? ' is-bad' : '')} onClick={pasteColour} aria-label={`Paste ${label} hex code`} title="Paste hex code">{iconFor('paste', PasteIcon)}</button>)}
            <span className="cf-sr" role="status" aria-live="polite">{note}</span>
        </span>
    );
}
