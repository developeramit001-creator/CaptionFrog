// Picture of the noise remover: a line sweeps across a noisy recording and leaves a clean voice behind. CSS only.
const BARS = 64;
const r = n => Math.round(n * 10) / 10;
// Fixed formulas (no Math.random), so server and browser draw the same bars.
const voice = i => r(Math.max(6, Math.abs(Math.sin(i * 0.42)) * Math.abs(Math.sin(i * 0.11 + 0.6)) * 92));
const noisy = i => r(Math.min(96, voice(i) * 0.7 + 22 + ((i * 37) % 29)));

const Row = ({ kind, height }) => <div className={'nw-row ' + kind}>
  {Array.from({ length: BARS }, (_, i) => <i key={i} style={{ height: `${height(i)}%`, animationDelay: `${-((i * 7) % 13) / 10}s` }} />)}
</div>;

export default function NoiseWave() {
  return <div className="nw" aria-hidden="true">
    <div className="nw-stage"><Row kind="noisy" height={noisy} /><Row kind="clean" height={voice} /><span className="nw-line" /></div>
    <div className="nw-legend"><span className="is-clean">Clean voice</span><span>Background noise</span></div>
  </div>;
}
