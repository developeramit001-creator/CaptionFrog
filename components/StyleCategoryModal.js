'use client';
import useBackClose from '../lib/useBackClose';
import { useEffect, useRef, useState } from 'react';
import { FONTS } from '../lib/styles';
import CaptionStylePreview from './CaptionStylePreview';

const PAGE = 36;

// Home screen: opens a whole caption collection so the person can pick any style in it, then upload a video.
export default function StyleCategoryModal({ category, onClose, onPick }) {
  useBackClose(true, onClose);
  const ref = useRef(null);
  const [limit, setLimit] = useState(PAGE);
  const [q, setQ] = useState('');
  useEffect(() => { const d = ref.current; if (d && !d.open) d.showModal(); }, []);
  const close = () => { ref.current?.close(); onClose(); };
  const needle = q.trim().toLowerCase();
  const list = needle ? category.styles.filter(s => s.name.toLowerCase().includes(needle) || s.font.toLowerCase().includes(needle)) : category.styles;
  const shown = list.slice(0, limit);
  const pickProps = s => ({ role: 'button', tabIndex: 0, 'aria-label': `Use ${s.name}`, onClick: () => onPick(s), onKeyDown: e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); onPick(s); } } });
  return (
    <dialog ref={ref} className="cf-cat-dialog" aria-label={`${category.label} caption styles`}
      onCancel={e => { e.preventDefault(); close(); }}
      onClick={e => { if (e.target === e.currentTarget) close(); }}>
      <div className="cf-cat-body">
        <div className="cf-cat-head">
          <div><h3>{category.label}</h3><p>{category.styles.length} styles. Choose one, then upload your video.</p></div>
          <button type="button" className="btn ghost sm cf-cat-close" aria-label="Close" onClick={close}>✕</button>
        </div>
        {category.styles.length > 12 && <input type="search" className="capin cf-cat-search" aria-label="Search these styles" placeholder="Search styles or fonts…" autoComplete="off" value={q} onChange={e => { setQ(e.target.value); setLimit(PAGE); }} />}
        <div className="cf-cat-scroll">
          {!list.length && <p className="mute">No styles match “{q.trim()}”.</p>}
          <div className="cf-library-grid cf-cat-grid">
            {shown.map(s => (
              <article key={s.id} className="cf-pick" {...pickProps(s)}>
                <div className="cf-library-sample" style={{ fontFamily: `"${s.font}", sans-serif`, fontWeight: FONTS[s.font]?.w, color: s.c1, textTransform: s.upper ? 'uppercase' : 'none' }}>
                  <CaptionStylePreview s={s} hindi={category.hindi} />
                </div>
                <div className="cf-library-label"><strong>{s.name}</strong><span>{s.font}</span></div>
              </article>
            ))}
          </div>
          {list.length > limit && <div className="cf-cat-more"><button type="button" className="btn ghost sm" onClick={() => setLimit(n => n + PAGE)}>Show more styles ({list.length - limit} left)</button></div>}
        </div>
      </div>
    </dialog>
  );
}
