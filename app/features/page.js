import PublicFooter from '../../components/PublicFooter';
import CaptionsLink from '../../components/tools/CaptionsLink';
import PublicHeader from '../../components/PublicHeader';
import SmoothAnchors from '../../components/SmoothAnchors';
import { STYLES, FONTS, ANIMS, STYLE_GROUPS } from '../../lib/styles';
import { LANGS } from '../../lib/languages';
import './features.css';

export const metadata = { title: 'AI Caption Generator Features', description: 'Explore automatic subtitles, word-level editing, animated caption styles, timeline controls and MP4 or SRT export in CaptionFrog.', alternates: { canonical: '/features' }, openGraph: { title: 'AI Caption Generator Features | CaptionFrog', description: 'Explore automatic subtitles, animated captions and video export.', url: '/features', siteName: 'CaptionFrog', type: 'website', images: [{ url: '/captionfrog-social.png', width: 1200, height: 630, alt: 'CaptionFrog AI caption generator' }] } };

const W = ({ t }) => t.split(' ').map((w, i) => <span key={i} style={{ '--i': i }}>{w}</span>);

const FEATURES = [
  ['auto', 'Auto captions', 'Your voice becomes captions', 'Upload a video and generate captions timed word by word.', [`${LANGS.length} language options, including Hinglish`, 'Fix any text or timing yourself', 'Split, merge, add, lock or delete captions'], 'Generate and Captions tabs',
    <><div className="fx-wave">{Array.from({ length: 18 }, (_, i) => <i key={i} style={{ '--i': i % 7 }} />)}</div><p className="fx-words"><W t="every word on time" /></p></>],
  ['correct', 'Correction & custom captions', 'Fix mistakes or write your own', 'Correct any word the auto captions got wrong, or add captions yourself.', ['Edit caption text directly', 'Add at the start or at the playhead', 'Split, merge, delete, and undo or redo a single caption'], 'Captions tab',
    <><p className="fx-fix"><s>captain</s> <b>caption</b></p><div className="fx-tools"><span>+ Add</span><span>Split</span><span>Merge ↓</span><span>Delete</span></div></>],
  ['lock', 'Lock captions', 'Keep your fixes safe', 'Lock a caption before you regenerate, so your work stays.', ['Locked captions keep their text and timing', 'Unlocked captions may be replaced', 'Unlock any time'], 'Captions tab → “Lock caption”',
    <><p className="fx-lock">🔒 My perfect line</p><p className="fx-redo">↻ this line can change</p></>],
  ['words', 'Word editing', 'Style one word at a time', 'Make the important word louder than the rest.', ['Change its colour, font, size, background or animation', 'Set when that word starts and ends', 'Add a missing word'], '“Edit words” button on the caption timeline',
    <><p className="fx-big">this is <b className="fx-morph">HUGE</b></p><div className="fx-tools"><span>Color</span><span>Font</span><span>Size</span><span>Animation</span></div></>],
  ['timing', 'Timeline editing', 'Drag to fix the timing', 'See your captions as blocks on a timeline and move them to match the voice.', ['Drag a block to move it', 'Drag its edges to make it longer or shorter', 'Move the playhead, or type exact start and end times'], 'Caption timeline',
    <div className="fx-lane"><span>Hello</span><span className="fx-stretch">friends</span><em /></div>],
  ['timeline', 'Style timeline', 'A new look at any moment', 'Give each time range of your video its own caption style.', ['Pick start and end seconds', 'Set font, size, animation and position for that range', 'Word styles stay on top of range styles'], 'Style tab → “Open style timeline”',
    <><div className="fx-stage"><p className="a">Intro look</p><p className="b">MAIN POINT</p><p className="c">Follow me ✨</p></div><div className="fx-track"><span>0–3s</span><span>3–6s</span><span>6–9s</span><em /></div></>],
  ['styles', 'Styles & animation', `${STYLES.length} looks, ready in one tap`, `${STYLE_GROUPS.length} categories, ${Object.keys(FONTS).length} fonts and ${ANIMS.length - 1} animations, all free.`, ['Word Highlight, Luxury, Retro, Hindi and more', 'Search styles by name', 'Preview on your own video'], 'Style tab',
    <div className="fx-marquee"><div>{[0, 1].map(n => STYLES.filter(s => s.hbox).map(s => <span key={n + s.id} style={{ background: s.hbox, color: s.c2 }}>{s.name}</span>))}</div></div>],
  ['control', 'Text & position', 'Put it exactly where you want', 'Drag the caption on the video and fine-tune how it reads.', ['Outline, shadow, glow, box and colours', 'Text case and dim other words', 'Undo and redo your edits'], 'Style tab, or drag on the preview',
    <div className="fx-screen"><p>Drag me ✥</p></div>],
  ['preview', 'Preview & review', 'Check it before you share', 'Look closely at your captions while you work.', ['Fullscreen preview', 'Type your own sample text to try styles', 'Timing warnings point to captions to check'], 'Video preview and Style tab',
    <><div className="fx-zoom">⛶ Fullscreen</div><p className="fx-warn">⚠ Check timing</p></>],
  ['projects', 'Projects', 'Come back and continue', 'Your recent work is kept in this browser.', ['Open a recent project from My Projects', 'Undo and redo project edits', 'Dark and light mode'], 'My Projects tab',
    <div className="fx-cards"><span>🎬 Reel 1</span><span>🎬 Vlog</span><span>🎬 Podcast</span></div>],
  ['export', 'Export', 'Download and post', 'Choose a frame and quality, then export with captions burned in.', ['MP4 export up to 4K, depending on your video and device', 'SRT subtitle file', 'Recent projects saved on your device'], 'Frame tab, “Export” button; SRT is in “More options”',
    <><div className="fx-bar"><em /></div><div className="fx-tools"><span>MP4</span><span>SRT</span><span>9:16</span></div></>],
];

export default function FeaturesPage() {
  return (<div className="fx">
    <SmoothAnchors />
    <PublicHeader current="/features" />
    <main>
      <section className="fx-hero">
        <small>EVERYTHING INSIDE · FREE</small>
        <h1>CaptionFrog <em>caption generator features.</em></h1>
        <p>Explore automatic subtitles, animated caption styles, word editing and video export in CaptionFrog (Caption Frog), the free AI video caption editor.</p>
        <p className="fx-demo" aria-hidden="true"><W t="MAKE EVERY WORD COUNT" /></p>
        <CaptionsLink className="btn">Start creating →</CaptionsLink>
      </section>
      <nav aria-label="Jump to a feature">{FEATURES.map(([id, name]) => <a key={id} href={'#' + id}>{name}</a>)}</nav>
      {FEATURES.map(([id, name, title, text, points, where, visual], i) => <section className="fx-row" id={id} key={id}>
        <div><small>{String(i + 1).padStart(2, '0')} · {name}</small><h2>{title}</h2><p>{text}</p><ul>{points.map(p => <li key={p}>{p}</li>)}</ul><p className="fx-where">📍 {where}</p></div>
        <div className="fx-visual" aria-hidden="true">{visual}</div>
      </section>)}
      <section className="fx-keys"><h2>Keyboard friendly</h2><dl>{[['← →', 'Move the focused timeline playhead'], ['Enter', 'Apply a typed caption time'], ['Esc', 'Close an open popup'], ['Tab', 'Move between controls']].map(([k, d]) => <div key={k}><dt><kbd>{k}</kbd></dt><dd>{d}</dd></div>)}</dl></section>
      <section className="fx-hero" id="audio-tools"><h2>Free audio tools</h2><p>Also in your browser: <a href="/video-to-mp3">video to MP3</a>, <a href="/video-noise-remover">video noise remover</a> and <a href="/audio-noise-remover">audio noise remover</a>. <a href="/tools">See all tools</a>.</p></section>
      <section className="fx-hero"><h2>Ready to try it?</h2><p>Upload a video and make your first caption.</p><CaptionsLink className="btn">Upload a video →</CaptionsLink><p><a href="/about">About CaptionFrog</a></p></section>
    </main>
    <PublicFooter />
  </div>);
}
