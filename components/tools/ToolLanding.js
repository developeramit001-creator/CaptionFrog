import PublicFooter from '../PublicFooter';
import PublicHeader from '../PublicHeader';
import ToolStart from './ToolStart';
import ToolGrid from './ToolGrid';
import NoiseWave from './NoiseWave';
import { TOOLS } from './catalog';
import { SEO } from './seo';
import ToolMotion from './ToolMotion';
import CaptionsLink from './CaptionsLink';
import './tools.css';

const SITE = 'https://www.captionfrog.com';

export function toolMetadata({ path, title, description, index = true }) {
  const image = `/social/${path.slice(1)}.png`;
  return {
    title, description, alternates: { canonical: path },
    openGraph: { title: `${title} | CaptionFrog`, description, url: path, siteName: 'CaptionFrog', type: 'website', images: [{ url: image, width: 1200, height: 630, alt: title }] },
    twitter: { card: 'summary_large_image', title, description, images: [image] },
    ...(index ? {} : { robots: { index: false, follow: true } }),
  };
}

export default function ToolLanding({ path, name, heading, intro, tool, videoOnly, steps, about, faqs, related = [] }) {
  const id = TOOLS.find(t => t.href === path)?.id;
  const { uses = [], faqs: more = [] } = SEO[path] || {};
  const questions = [...faqs, ...more];
  const schema = {
    '@context': 'https://schema.org', '@graph': [
      { '@type': 'WebApplication', name, url: SITE + path, applicationCategory: 'MultimediaApplication', operatingSystem: 'Web browser', offers: { '@type': 'Offer', price: '0', priceCurrency: 'USD' } },
      { '@type': 'BreadcrumbList', itemListElement: [{ '@type': 'ListItem', position: 1, name: 'Home', item: SITE + '/' }, { '@type': 'ListItem', position: 2, name: 'Tools', item: SITE + '/tools' }, { '@type': 'ListItem', position: 3, name, item: SITE + path }] },
      { '@type': 'FAQPage', mainEntity: questions.map(([q, a]) => ({ '@type': 'Question', name: q, acceptedAnswer: { '@type': 'Answer', text: a } })) },
    ],
  };
  return <>
    <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(schema).replace(/</g, '\\u003c') }} />
    <PublicHeader current="/tools" />
    <main className="tl-page tl-landing">
      <nav className="cf-breadcrumb" aria-label="Breadcrumb"><a href="/">Home</a><span aria-hidden="true">/</span><a href="/tools">Tools</a><span aria-hidden="true">/</span><span aria-current="page">{name}</span></nav>
      <nav className="tl-switch" aria-label="Choose a tool">{TOOLS.map(t => t.id === 'captions' ? <CaptionsLink key={t.id}>{t.name}</CaptionsLink> : <a key={t.id} href={t.href} aria-current={t.href === path ? 'page' : undefined}>{t.name}</a>)}</nav>
      <div className="tl-hero">
        <h1>{heading}</h1>
        <p>{intro}</p>
        <ToolStart tool={tool} videoOnly={videoOnly} audioPage={path === '/audio-noise-remover'} />
        {path === '/audio-noise-remover' ? <NoiseWave /> : <ToolMotion id={id} />}
      </div>
      <h2>How to use it</h2>
      <ol className="tl-steps">{steps.map(s => <li key={s}>{s}</li>)}</ol>
      <div className="tl-about">{about.map(([title, text]) => <section key={title}><h2>{title}</h2><p>{text}</p></section>)}</div>
      {uses.length > 0 && <><h2>What creators use it for</h2><div className="tl-uses">{uses.map(([title, text]) => <section key={title}><h3>{title}</h3><p>{text}</p></section>)}</div></>}
      <h2>Questions</h2>
      {questions.map(([q, a]) => <details key={q}><summary>{q}</summary><p>{a}</p></details>)}
      {related.length > 0 && <nav aria-label="Related tools" className="tl-related">{related.map(([href, label]) => href === '/' ? <CaptionsLink key={href}>{label}</CaptionsLink> : <a key={href} href={href}>{label}</a>)}</nav>}
      <h2>More tools</h2>
      <ToolGrid skip={path} />
    </main>
    <PublicFooter />
  </>;
}
