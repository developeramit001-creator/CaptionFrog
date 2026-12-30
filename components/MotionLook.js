'use client';
import { useState, useMemo } from 'react';
import { PREMIUM, EMOJIS, EMOJI_GROUPS, EMOJI_POS, emojiParts, premiumIndex } from '../lib/premium-motion';
import { toast } from '../lib/toast';
import ColorField from './ColorField';

const EMOJI_NAME = Object.fromEntries(EMOJIS.map(e => [e[0], e[1]]));
const Field = ({ label, full, children }) => <label className={'cf-field' + (full ? ' full' : '')}><span className="cf-field-label">{label}</span>{children}</label>;

// The exact vector artwork used in the video, so the picker shows what the export will contain.
export const EmojiIcon = ({ id, size = 26 }) => <svg width={size} height={size} viewBox="-1.1 -1.1 2.2 2.2" aria-hidden="true" focusable="false">{emojiParts(id).map(([pts, c], i) => <polygon key={i} points={pts.map(p => p.join(',')).join(' ')} fill={c} />)}</svg>;

// Shared "Motion graphic + Emoji" controls.
//  value:    current style/word values { pmA, pmB, pmArt, emoji, emojiSize, emojiPos, emojiColor }
//  onPatch:  (partialValues) => void    (a value of undefined = back to the style's own look)
//  animId:   the premium id whose default colours are shown (null when the animation is not a motion graphic)
//  word:     true in word/timeline editing, which adds a "Style default" emoji choice
export default function MotionLook({ value, onPatch, animId, highlight, word = false }) {
  const onChange = (k, val) => onPatch({ [k]: val });
  const idx = animId ? premiumIndex(animId) : -1, base = idx >= 0 ? PREMIUM[idx] : null;
  const v = value || {}, emoji = v.emoji, art = v.pmArt ?? 100;
  // Emoji keyboard: category tabs + search. Opens on the category of the emoji already in use.
  const [cat, setCat] = useState(() => EMOJI_GROUPS.find(g => g.ids.includes(emoji))?.id || EMOJI_GROUPS[0].id);
  const [query, setQuery] = useState('');
  const q = query.trim().toLowerCase();
  const shown = useMemo(() => {
    if (q) return EMOJIS.filter(([id, name]) => name.toLowerCase().includes(q) || id.includes(q) || EMOJI_GROUPS.some(g => g.ids.includes(id) && g.label.toLowerCase().includes(q))).map(e => e[0]);
    return (EMOJI_GROUPS.find(g => g.id === cat) || EMOJI_GROUPS[0]).ids;
  }, [q, cat]);
  const pickEmoji = (id, name) => { onChange('emoji', id); toast(id === undefined ? 'Emoji: style default' : id === '' ? 'Emoji removed' : `Emoji selected: ${name}`, 'info'); };
  const choice = (id, label, name, body) => <button type="button" key={label} className={'cf-emoji-choice' + (emoji === id ? ' on' : '')} aria-pressed={emoji === id} aria-label={label} title={label} onClick={() => pickEmoji(id, name || label)}>{body}</button>;
  return <>
    {base && <details open className="cf-word-style"><summary>Motion graphic colours</summary><div className="cf-word-style-grid">
      <Field label="Graphic colour 1" full><div className="cf-color-line"><ColorField label="Graphic colour 1" paste={false} value={v.pmA || base[2]} onChange={c => onChange('pmA', c)} /></div></Field>
      <Field label="Graphic colour 2" full><div className="cf-color-line"><ColorField label="Graphic colour 2" paste={false} value={v.pmB || base[3]} onChange={c => onChange('pmB', c)} /></div></Field>
      <Field label={`Graphic strength (${art}%)`} full><input type="range" min="0" max="100" step="5" value={art} onChange={e => onChange('pmArt', +e.target.value)} /></Field>
      <div className="cf-fx-row">
        {highlight && <button type="button" className="btn ghost sm" onClick={() => { onChange('pmA', highlight); toast('Graphic colour 1 now matches the highlight colour', 'info'); }}>Match highlight colour</button>}
        <button type="button" className="btn ghost sm" disabled={!v.pmA && !v.pmB && art === 100} onClick={() => { onPatch({ pmA: undefined, pmB: undefined, pmArt: undefined }); toast('Original graphic colours restored', 'info'); }}>Original colours</button>
      </div>
    </div></details>}
    <details open className="cf-word-style"><summary>Emoji sticker</summary><div className="cf-word-style-grid">
      <div className="cf-field full"><span className="cf-field-label">Emoji (appears with each spoken word)</span>
        <input type="search" className="capin cf-emoji-search" placeholder={`Search ${EMOJIS.length} emoji…`} aria-label="Search emoji" autoComplete="off" spellCheck={false} maxLength={30} value={query} onChange={e => setQuery(e.target.value)} />
        <div className="cf-emoji-tabs" role="group" aria-label="Emoji categories">{EMOJI_GROUPS.map(g => <button type="button" key={g.id} className={'cf-emoji-tab' + (!q && cat === g.id ? ' on' : '')} aria-pressed={!q && cat === g.id} onClick={() => { setQuery(''); setCat(g.id); }}><EmojiIcon id={g.ids[0]} size={16} /><span>{g.label}</span></button>)}</div>
        {emoji && <div className="cf-emoji-current" role="status">Selected: <b>{EMOJI_NAME[emoji] || 'Emoji'}</b></div>}
        <div className="cf-emoji-grid" role="group" aria-label="Emoji sticker">
          {word && choice(undefined, 'Style default', 'Style default', <span className="cf-emoji-txt">Default</span>)}
          {choice('', 'No emoji', 'None', <span className="cf-emoji-txt">None</span>)}
          {shown.map(id => choice(id, EMOJI_NAME[id], EMOJI_NAME[id], <EmojiIcon id={id} />))}
        </div>
        {q && !shown.length && <p className="mute cf-emoji-empty">No emoji found. Try another word, or pick a category.</p>}
      </div>
      {emoji && <>
        <Field label={`Emoji size (${v.emojiSize ?? 100}%)`}><input type="range" min="50" max="220" step="5" value={v.emojiSize ?? 100} onChange={e => onChange('emojiSize', +e.target.value)} /></Field>
        <Field label="Emoji position"><select className="capin" value={v.emojiPos || 'top'} onChange={e => { onChange('emojiPos', e.target.value); toast(`Emoji position: ${EMOJI_POS.find(p => p[0] === e.target.value)?.[1]}`, 'info'); }}>{EMOJI_POS.map(([id, n]) => <option key={id} value={id}>{n}</option>)}</select></Field>
        <Field label="Emoji colour tint (optional)" full><div className="cf-color-line cf-wrap"><ColorField label="Emoji colour" value={v.emojiColor || '#ffd43b'} onChange={c => onChange('emojiColor', c)} /><button type="button" className="btn ghost sm" disabled={!v.emojiColor} onClick={() => { onChange('emojiColor', undefined); toast('Emoji original colours restored', 'info'); }}>Original</button></div></Field>
      </>}
    </div></details>
  </>;
}
