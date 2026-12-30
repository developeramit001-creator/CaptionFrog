export default function PublicNav({ current }) {
  return <nav className="cf-public-nav" aria-label="Main navigation">{[['/', 'Home'], ['/tools', 'Tools'], ['/features', 'Features'], ['/about', 'About Us']].map(([href, label]) => <a key={href} href={href} className="btn ghost sm" aria-current={current === href ? 'page' : undefined}>{label}</a>)}</nav>;
}
