import './caption-motion.css';

// AI captions at work: the voice is heard, each word gets a time, then it appears on the video. CSS only, decorative.
const LINES = [
  { look: 'box', words: ['Apni', 'video', 'viral', 'karo'] },
  { look: 'bold', words: ['MAKE', 'IT', 'POP'] },
  { look: 'glow', words: ['हर', 'शब्द', 'ज़रूरी', 'है'] },
];
const at = (n, i = 0) => ({ '--n': n, '--i': i });
const STEPS = ['AI listens', 'Times every word', 'Ready to export'];

export default function CaptionMotion() {
  return <figure className="aim">
    <div className="aim-stage" aria-hidden="true">
      <div className="aim-phone">
        <span className="aim-person" />
        <span className="aim-scan" />
        <span className="aim-badge">✦ AI</span>
        {LINES.map((line, n) => <p key={line.look} className={`aim-line aim-${line.look}`} style={at(n)}>
          {line.words.map((w, i) => <b key={w} style={at(n, i)}>{w}</b>)}
        </p>)}
        <span className="aim-progress" />
      </div>
      <div className="aim-panel">
        <div className="aim-step" style={at(0)}>
          <small>{STEPS[0]}</small>
          <span className="aim-wave">{Array.from({ length: 24 }, (_, i) => <i key={i} style={{ '--i': i, '--h': `${24 + ((i * 41) % 76)}%` }} />)}</span>
        </div>
        <div className="aim-step" style={at(1)}>
          <small>{STEPS[1]}</small>
          <span className="aim-times">{LINES.map((line, n) => <span key={line.look} className="aim-line" style={at(n)}>
            {line.words.slice(0, 3).map((w, i) => <span key={w} style={at(n, i)}><em>0:0{n * 3 + i}</em>{w}</span>)}
          </span>)}</span>
        </div>
        <div className="aim-step" style={at(2)}>
          <small>{STEPS[2]}</small>
          <span className="aim-out"><b>MP4</b><b>SRT</b></span>
        </div>
      </div>
    </div>
    <figcaption>AI listens to your video, times each word and puts it on screen in the style you pick.</figcaption>
  </figure>;
}

const LOOKS = [['box', 'Word highlight', 'Apni story'], ['bold', 'Bold pop', 'BIG NEWS'], ['glow', 'Hindi glow', 'नमस्ते दोस्तों'], ['clean', 'Clean subtitle', 'See you soon']];

export function CaptionLooks({ count }) {
  return <section className="aim-looks" aria-labelledby="aim-looks-title">
    <h2 id="aim-looks-title">Pick a look that fits your video</h2>
    <ul>{LOOKS.map(([look, name, text], n) => <li key={look}>
      <span className={`aim-sample aim-${look}`} aria-hidden="true">{text.split(' ').map((w, i) => <b key={w} style={at(n, i)}>{w}</b>)}</span>
      <span>{name}</span>
    </li>)}</ul>
    <p>The editor has {count} caption styles. Change the font, colour, animation and position, or style a single word.</p>
  </section>;
}
