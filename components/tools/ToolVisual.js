// One moving picture per tool, drawn in the theme colours. CSS only.
const many = (n, fn) => Array.from({ length: n }, (_, i) => <i key={i} style={{ '--i': i, '--h': `${25 + ((i * 37) % 70)}%` }}>{fn?.(i)}</i>);

export default function ToolVisual({ id }) {
  return <span className={`tv tv-${id}`} aria-hidden="true">
    {id === 'captions' && <span className="tv-phone"><span className="tv-words">{['Your', 'words', 'pop'].map((w, i) => <b key={w} style={{ '--i': i }}>{w}</b>)}</span></span>}
    {id === 'video-noise' && <><span className="tv-screen"><em /></span><span className="tv-wave tv-clean">{many(12)}</span></>}
    {id === 'audio-noise' && <><span className="tv-wave">{many(26)}</span><span className="tv-scan" /></>}
    {id === 'text' && <><span className="tv-wave tv-mini">{many(7)}</span><span className="tv-doc">{many(4)}</span></>}
    {id === 'mp3' && <><span className="tv-screen"><em /></span><span className="tv-dots">{many(3)}</span><span className="tv-chip">MP3</span></>}
    {id === 'frame' && <span className="tv-box"><em /></span>}
  </span>;
}
