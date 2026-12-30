export const defaults = preset => ({ noise: ({ light: 65, balanced: 90, strong: 100, studio: 100 })[preset] ?? 90, echo: 0, clarity: preset === 'studio' ? 15 : 0, volume: 100 });
const clamp = (v, fallback, max = 100) => Number.isFinite(v) ? Math.max(0, Math.min(max, v)) : fallback;
export function audioSettings(value) {
  const preset = typeof value === 'string' ? value : value?.preset;
  const d = defaults(preset);
  return { noise: clamp(value?.noise, d.noise), echo: clamp(value?.echo, 0), clarity: clamp(value?.clarity, d.clarity), volume: clamp(value?.volume, 100, 150) };
}
// Optional gentle downward expansion of quiet room tails, not full dereverberation.
export function polishPCM(pcm, settings) {
  const { echo, clarity, volume } = audioSettings(settings);
  if (!echo && !clarity && volume === 100) return pcm;
  let envelope = 0, gain = 1, low = 0;
  const a = 1 - Math.exp(-2 * Math.PI * 1800 / 48000);
  for (let i = 0; i < pcm.length; i++) {
    const x = pcm[i] / 32768;
    let y = x;
    if (echo) {
      const abs = Math.abs(x);
      envelope += (abs - envelope) * (abs > envelope ? 0.02 : 0.0008);
      const target = 1 - (echo / 100) * 0.75 * (1 - Math.min(1, envelope / 0.025));
      gain += (target - gain) * (target > gain ? 0.02 : 0.001);
      y *= gain;
    }
    if (clarity) { low += a * (y - low); y += (y - low) * 0.35 * clarity / 100; }
    y *= volume / 100;
    // Soft peak protection only when optional polish would exceed full scale.
    const magnitude = Math.abs(y);
    if (magnitude > 0.9) y = Math.sign(y) * (0.9 + 0.1 * Math.tanh((magnitude - 0.9) / 0.1));
    pcm[i] = Math.max(-32768, Math.min(32767, Math.round(y * 32768)));
  }
  return pcm;
}
