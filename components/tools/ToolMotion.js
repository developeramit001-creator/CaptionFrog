// A looping picture of what each tool does: file in, work, result out. CSS only, decorative.
const bars = (n, cls = '') => <span className={'tm-bars ' + cls}>{Array.from({ length: n }, (_, i) => <i key={i} style={{ '--i': i, '--h': `${22 + ((i * 41) % 76)}%` }} />)}</span>;
const video = extra => <span className="tm-video"><em /><b />{extra}</span>;

const SCENES = {
  'video-noise': ['Noisy sound goes in, the voice comes out cleaner, the picture is preserved when the video stream can be copied', <>
    {video()}
    <span className="tm-clean">{bars(22, 'tm-noisy')}{bars(22, 'tm-voice')}<span className="tm-sweep" /></span>
  </>],
  text: ['Speech in your video becomes a timed transcript', <>
    {video(bars(9))}
    <span className="tm-flow"><i /><i /><i /></span>
    <span className="tm-doc">{['00:01', '00:04', '00:07', '00:09'].map((t, i) => <span key={t} style={{ '--i': i }}><small>{t}</small><u /></span>)}<span className="tm-tags"><b>TXT</b><b>SRT</b><b>VTT</b></span></span>
  </>],
  mp3: ['The sound is lifted out of the video and saved as MP3', <>
    {video(bars(9))}
    <span className="tm-flow"><i /><i /><i /></span>
    <span className="tm-file">{bars(9)}<b>MP3</b></span>
  </>],
  frame: ['One video reshaped for Reels, square and YouTube', <>
    <span className="tm-resize"><em /><b /></span>
    <span className="tm-sizes"><b>16:9</b><b>9:16</b><b>1:1</b></span>
  </>],
};

export default function ToolMotion({ id }) {
  const scene = SCENES[id];
  if (!scene) return null;
  return <figure className={`tm tm-${id}`}>
    <div className="tm-stage" aria-hidden="true">{scene[1]}</div>
    <figcaption>{scene[0]}</figcaption>
  </figure>;
}
