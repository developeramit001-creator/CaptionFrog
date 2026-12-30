import { TOOLS } from './catalog';
import { Icon } from './ui';

// Each card carries a small picture of what the tool does; it animates on arrival, including touch devices.
export default function ToolGrid({ skip }) {
  return <ul className="tl-grid">{TOOLS.filter(t => t.href !== skip).map(t => <li key={t.id} className={`tl-card is-${t.id}`}>
    <a href={t.href}>
      <span className="tl-art" aria-hidden="true">{Array.from({ length: 9 }, (_, i) => <i key={i} style={{ '--i': i, '--h': `${18 + (i * 29) % 52}px`, '--w': `${18 + (i * 17) % 30}px`, '--l': `${35 + (i * 19) % 40}%` }} />)}</span>
      <span className="cft-tile"><Icon name={t.icon} size={22} /></span>
      <h3>{t.name}</h3>
      <p>{t.hint}</p>
    </a>
  </li>)}</ul>;
}
