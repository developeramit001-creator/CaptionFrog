'use client';
import { defaults } from '../../lib/media/audio-controls.mjs';
export default function AdvancedAudio({ preset, value, onChange, disabled }) {
  const fields = [['noise', 'Noise reduction', 100], ['echo', 'Echo tail reduction (experimental)', 100], ['clarity', 'Voice clarity', 100], ['volume', 'Voice volume', 150]];
  return <details open className="cft-advanced-audio">
    <summary>Advanced audio controls</summary>
    {fields.map(([key, label, max]) => <label key={key}>
      <span>{label}<output>{value[key]}%</output></span>
      <input type="range" min={0} max={max} step={1} value={value[key]} disabled={disabled} onChange={e => onChange({ ...value, [key]: Number(e.target.value) })} />
    </label>)}
    <button type="button" className="cft-link" disabled={disabled} onClick={() => onChange(defaults(preset))}>Reset to preset</button>
    <p className="cft-help">Echo tail reduction softens quiet room reflections; it cannot fully remove overlapping echo. Move a slider, then press the enhancement or Apply new settings button to hear the change.</p>
  </details>;
}
