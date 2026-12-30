import PublicHeader from '../../components/PublicHeader';
import { toolMetadata } from '../../components/tools/ToolLanding';
import NoiseWave from '../../components/tools/NoiseWave';
import ToolStart from '../../components/tools/ToolStart';
import ToolGrid from '../../components/tools/ToolGrid';
import { TOOLS } from '../../components/tools/catalog';
import '../../components/tools/tools.css';

export const metadata = toolMetadata({ path: '/tools', title: 'Free Video and Audio Tools for Creators', description: 'Free tools from CaptionFrog: AI captions, noise removal, video to MP3, transcripts and video resizing.' });

const schema = { '@context': 'https://schema.org', '@type': 'ItemList', itemListElement: TOOLS.map((t, i) => ({ '@type': 'ListItem', position: i + 1, name: t.name, url: 'https://www.captionfrog.com' + (t.href === '/' ? '' : t.href) })) };

export default function ToolsPage() {
  return <>
    <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(schema) }} />
    <PublicHeader current="/tools" />
    <main className="tl-page tl-hub">
      <div className="tl-hero">
        <h1>Every video tool you need, in one editor</h1>
        <p>Add captions, clean up noisy audio, save an MP3, get the transcript or resize for Reels. Upload once and switch tools without starting over.</p>
        <ToolStart tool="captions" videoOnly />
        <NoiseWave />
      </div>
      <h2>Video and audio tools</h2>
      <ToolGrid />
    </main>
  </>;
}
