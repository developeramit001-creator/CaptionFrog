import PublicFooter from '../../components/PublicFooter';
import PublicHeader from '../../components/PublicHeader';
import { toolMetadata } from '../../components/tools/ToolLanding';
import ToolStart from '../../components/tools/ToolStart';
import ToolGrid from '../../components/tools/ToolGrid';
import { TOOLS } from '../../components/tools/catalog';
import '../../components/tools/tools.css';

export const metadata = toolMetadata({ path: '/tools', title: 'Free Video Tools for Content Creators', description: 'Free tools for creators: AI captions in Hindi, English and Hinglish, noise removal, video to MP3, transcripts and Reels resizing.' });

const FAQS = [
  ['Are these tools free?', 'Yes. There is no sign-up needed to use them.'],
  ['Which tool should I use for Reels?', 'Start with AI captions. If the voice is noisy, clean it first, then use Resize video to get a 9:16 frame.'],
  ['Are my files uploaded?', 'Noise removal, MP3 and resizing run in your browser. Caption generation sends the audio to our transcription provider.'],
];

const schema = { '@context': 'https://schema.org', '@type': 'ItemList', itemListElement: TOOLS.map((t, i) => ({ '@type': 'ListItem', position: i + 1, name: t.name, url: 'https://www.captionfrog.com' + (t.href === '/' ? '' : t.href) })) };

export default function ToolsPage() {
  return <>
    <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(schema) }} />
    <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify({ '@context': 'https://schema.org', '@type': 'FAQPage', mainEntity: FAQS.map(([q, a]) => ({ '@type': 'Question', name: q, acceptedAnswer: { '@type': 'Answer', text: a } })) }) }} />
    <PublicHeader current="/tools" />
    <main className="tl-page tl-hub">
      <div className="tl-hero">
        <h1>Free video tools for content creators</h1>
        <p>{TOOLS.length} tools for your videos and audio. Pick one to start.</p>
      </div>
      <ToolGrid />
      <h2>Have a video ready?</h2>
      <div className="tl-hero"><ToolStart tool="captions" videoOnly /></div>
      <h2>One place for your whole video workflow</h2>
      <p>CaptionFrog helps YouTubers, Instagram creators and teachers add captions in Hindi, English and Hinglish, reduce background noise, save audio as MP3, get a transcript and resize videos for Reels and Shorts.</p>
      <h2>Questions</h2>
      {FAQS.map(([q, a]) => <details key={q}><summary>{q}</summary><p>{a}</p></details>)}
    </main>
    <PublicFooter />
  </>;
}
