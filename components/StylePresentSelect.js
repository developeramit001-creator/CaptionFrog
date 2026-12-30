'use client';
import useBackClose from '../lib/useBackClose';
import { useEffect, useMemo, useRef, useState } from 'react';
import { STYLES, STYLE_GROUPS, FONTS, ANIMS, matchesStyleGroup } from '../lib/styles';
import { isPremium } from '../lib/premium-motion';
import CaptionStylePreview from './CaptionStylePreview';
import useProgressive from './useProgressive';
import DriftRow from './DriftRow';
import { toast } from '../lib/toast';
import useSheetDrag from './useSheetDrag';

export function VisualPicker({ kind, value = '', onPick, label, hindi = false }) {
  const [open, setOpen] = useState(false), [group, setGroup] = useState('all');
  const ref = useRef(null), trigger = useRef(null);
  const styles = useMemo(() => STYLES.filter(s => matchesStyleGroup(s, group)), [group]);
  const [shown, more] = useProgressive(styles.length, group, 24, 12);
  useEffect(() => { if (open && ref.current && !ref.current.open) ref.current.showModal(); }, [open]);
  const [closing, setClosing] = useState(false);
  const sheetMode = () => typeof window !== 'undefined' && window.matchMedia('(max-width: 900px)').matches;
  const finish = () => { ref.current?.close(); setOpen(false); setClosing(false); trigger.current?.focus(); };
  // Phone: this picker is a bottom sheet over the editor dialog, so it slides down before it closes.
  const close = () => { if (closing) return; if (sheetMode()) { setClosing(true); setTimeout(finish, 230); } else finish(); };
  useBackClose(open, close);
  const [tall, setTall] = useState(false);
  useEffect(() => { if (!open) setTall(false); }, [open]);
  const drag = useSheetDrag(() => ref.current, { onDismiss: close, onExpand: () => setTall(true), onCollapse: () => setTall(false), isTall: () => tall });
  const [pickedStyle, setPickedStyle] = useState(null);
  const animName = id => ANIMS.find(([a]) => a === id)?.[1];
  const pick = v => {
    onPick(v);
    if (kind === 'style') { setPickedStyle(v); toast(`Style selected: ${v.name}`, 'info'); }
    else if (kind === 'font') toast(v ? `Font selected: ${v}` : 'Font: caption default', 'info');
    else toast(v ? `Animation selected: ${animName(v) || v}` : 'Animation: caption default', 'info');
  };
  const name = kind === 'style' ? (pickedStyle ? pickedStyle.name : 'Choose a style…') : kind === 'font' ? value : animName(value);
  const currentLabel = kind === 'style' ? pickedStyle?.name : kind === 'font' ? value : animName(value);
  return <div className="cf-visual-picker">
    <button ref={trigger} type="button" className="capin cf-picker-trigger" aria-label={label} aria-haspopup="dialog" aria-expanded={open} onClick={() => setOpen(true)}>{name || 'Caption default'} <span aria-hidden="true">⌄</span></button>
    {open && <dialog ref={ref} className={'cf-word-dialog cf-visual-dialog' + (closing ? ' is-closing' : '') + (tall ? ' is-tall' : '')} aria-label={label} onCancel={e => { e.preventDefault(); e.stopPropagation(); close(); }} onClick={e => { if (e.target === e.currentTarget && sheetMode() && Date.now() - (window.__cfSheetDragAt || 0) > 400) close(); }}>
      <div className="cf-sheet-grab" onPointerDown={drag.onPointerDown}><i aria-hidden="true" /></div>
      <div className="cf-word-dialog-body"><div className="cf-word-dialog-header"><strong>{label}</strong><button type="button" className="btn ghost sm" onClick={close}>Done</button></div>
        <div className="cf-picker-current" role="status">{currentLabel ? <>✓ Selected: <b>{currentLabel}</b></> : <>Nothing selected yet. Tap an option below.</>}</div>
        {kind === 'style' ? <><DriftRow className="cf-picker-categories" role="group" aria-label="Style categories">{[['all', 'All'], ...STYLE_GROUPS].map(([id, n]) => <button type="button" key={id} className={'tab' + (group === id ? ' on' : '')} onClick={() => setGroup(id)}>{n}</button>)}</DriftRow><div className="grid style-grid">{styles.slice(0, shown).map(s => <button type="button" key={s.id} className={'sty' + (pickedStyle?.id === s.id ? ' on' : '')} aria-pressed={pickedStyle?.id === s.id} onClick={() => pick(s)} style={{ fontFamily: `'${s.font}', sans-serif`, fontWeight: FONTS[s.font].w, textTransform: s.upper ? 'uppercase' : 'none', fontSize: 17, color: s.c1, background: 'var(--card)', borderRadius: 12 }}><span className="preset-stage"><span className="preset-sample"><CaptionStylePreview s={s} hindi={s.group === 'hindi'} /></span></span><small className="preset-name">{s.name}</small><span className="preset-meta">{s.font} · {ANIMS.find(([id]) => id === s.anim)?.[1]}</span></button>)}</div>{shown < styles.length && <div ref={more} className="cf-list-end" aria-hidden="true" />}</> : <><button type="button" className={'btn ghost sm' + (!value ? ' on' : '')} aria-pressed={!value} onClick={() => pick('')}>{!value ? '✓ ' : ''}Caption default</button>{kind === 'font' ? <div className="font-picker">{Object.entries(FONTS).map(([f, info]) => <button type="button" key={f} disabled={hindi && !info.dev} aria-pressed={value === f} className={'font-choice ' + (value === f ? 'on' : '')} onClick={() => pick(f)}><span className="font-demo" style={{ fontFamily: `"${f}", sans-serif`, fontWeight: info.w }}>{hindi && info.dev ? 'नमस्ते' : 'Aa 123'}</span><small>{f}</small>{hindi && !info.dev && <span className="font-note">Latin only</span>}</button>)}</div> : <div className="motion-picker live-motion is-playing">{ANIMS.filter(([v]) => !isPremium(v)).map(([v, n]) => <button type="button" key={v} aria-pressed={value === v} className={'motion-choice ' + (value === v ? 'on' : '')} onClick={() => pick(v)}><span className="motion-stage" aria-hidden="true">{isPremium(v) ? <CaptionStylePreview s={STYLES.find(s => s.anim === v)} /> : <span className={'mm mm-' + v}><span className="mw mw-a">Make</span><span className="mw mw-b">POP</span></span>}</span><small>{n}</small></button>)}</div>}</>}
      </div>
    </dialog>}
  </div>;
}
export default function StylePresetSelect({ onPick, label = 'Apply a caption style' }) {
  return <div style={{ gridColumn: '1 / -1', display: 'grid', gap: 6, minWidth: 0 }}><span>{label} <small>({STYLES.length} styles)</small></span><VisualPicker kind="style" label={label} onPick={onPick} /></div>;
}
