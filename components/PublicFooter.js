import { TOOLS } from './tools/catalog';
export default function PublicFooter() {
  return <footer className="cf-public-footer" aria-label="CaptionFrog information">
    <div><strong>CaptionFrog</strong><p>Every word matters.</p></div>
    <nav aria-label="Video and audio tools">{TOOLS.map(t => <a key={t.id} href={t.href}>{t.name}</a>)}</nav>
    <nav aria-label="Information"><a href="/tools">All tools</a><a href="/features">Features</a><a href="/about">About</a><a href="/privacy-policy">Privacy Policy</a><a href="/terms">Terms &amp; Conditions</a></nav>
  </footer>;
}
