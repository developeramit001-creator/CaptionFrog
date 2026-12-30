// A phone-shaped preview where caption words light up one by one. CSS only, so it also runs on phones.
const WORDS = ['Apni', 'video', 'par', 'captions', 'lagao'];
export default function CaptionReel() {
  return <div className="cr" aria-hidden="true">
    <span className="cr-face" />
    <p>{WORDS.map((w, i) => <b key={w} style={{ '--i': i }}>{w}</b>)}</p>
    <span className="cr-bar" />
  </div>;
}
