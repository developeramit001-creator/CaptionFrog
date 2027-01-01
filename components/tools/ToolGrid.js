import { TOOLS } from './catalog';
import ToolVisual from './ToolVisual';
import CaptionsLink from './CaptionsLink';

// Each card carries a small picture of what the tool does; it animates on arrival, including touch devices.
export default function ToolGrid({ skip }) {
  return <ul className="tl-grid">{TOOLS.filter(t => t.href !== skip).map(t => {
    const card = <>
      <ToolVisual id={t.id} />
      <h3>{t.name}</h3>
      <p>{t.hint}</p>
      <span className="tl-go">{t.id === 'captions' ? 'Upload video' : 'Open tool'}</span>
    </>;
    return <li key={t.id} className={`tl-card is-${t.id}`}>{t.id === 'captions' ? <CaptionsLink>{card}</CaptionsLink> : <a href={t.href}>{card}</a>}</li>;
  })}</ul>;
}
