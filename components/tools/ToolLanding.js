import PublicHeader from '../PublicHeader';
import ToolStart from './ToolStart';
import ToolGrid from './ToolGrid';
import NoiseWave from './NoiseWave';
import './tools.css';

const SITE = 'https://www.captionfrog.com';

export function toolMetadata({ path, title, description, index = true }) {
  return {
    title, description, alternates: { canonical: path },
    openGraph: { title: `${title} | CaptionFrog`, description, url: path, siteName: 'CaptionFrog', type: 'website', images: [{ url: '/captionfrog-social.png', width: 1200, height: 630, alt: 'CaptionFrog' }] },
    twitter: { card: 'summary_large_image', title, description, images: ['/captionfrog-social.png'] },
    ...(index ? {} : { robots: { index: false, follow: true } }),
  };
}

export default function ToolLanding({ path, name, heading, intro, tool, videoOnly, steps, about, faqs, related = [] }) {
  const schema = {
    '@context': 'https://schema.org', '@graph': [
      { '@type': 'WebApplication', name, url: SITE + path, applicationCategory: 'MultimediaApplication', operatingSystem: 'Web browser', offers: { '@type': 'Offer', price: '0', priceCurrency: 'USD' } },
      { '@type': 'BreadcrumbList', itemListElement: [{ '@type': 'ListItem', position: 1, name: 'Tools', item: SITE + '/tools' }, { '@type': 'ListItem', position: 2, name, item: SITE + path }] },
      { '@type': 'FAQPage', mainEntity: faqs.map(([q, a]) => ({ '@type': 'Question', name: q, acceptedAnswer: { '@type': 'Answer', text: a } })) },
    ],
  };
  return <>
    <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(schema).replace(/</g, '\\u003c') }} />
    <PublicHeader current="/tools" />
    <main className="tl-page tl-landing">
      <div className="tl-hero">
        <h1>{heading}</h1>
        <p>{intro}</p>
        <ToolStart tool={tool} videoOnly={videoOnly} audioPage={path === '/audio-noise-remover'} />
        {tool === 'denoise' && <NoiseWave />}
      </div>
      <h2>How to use it</h2>
      <ol className="tl-steps">{steps.map(s => <li key={s}>{s}</li>)}</ol>
      <div className="tl-about">{about.map(([title, text]) => <section key={title}><h2>{title}</h2><p>{text}</p></section>)}</div>
      <h2>Questions</h2>
      {faqs.map(([q, a]) => <details key={q}><summary>{q}</summary><p>{a}</p></details>)}
      {related.length > 0 && <nav aria-label="Related tools" className="tl-related">{related.map(([href, label]) => <a key={href} href={href}>{label}</a>)}</nav>}
      <h2>More tools</h2>
      <ToolGrid skip={path} />
    </main>
  </>;
}
