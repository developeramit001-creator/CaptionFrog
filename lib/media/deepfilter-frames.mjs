import { audioSettings } from './audio-controls.mjs';

// One stateful model per recording, no resets at chunk boundaries.
// One-hop latency compensation is a test assumption; verify against real model.

export function processPCM(pcm, model, strength, progress = () => { }) {
  const mix = audioSettings(strength).noise / 100;
  if (mix === 0) { progress(1); return pcm; }
  const n = model.frameLength;

  if (!Number.isInteger(n) || n <= 0 || n > 48000) {
    throw new Error('Invalid AI frame size.');
  }


  const frame = new Float32Array(n);
  const length = pcm.length;
  const total = Math.ceil(length / n) + 1;

  for (let k = 0; k < total; k++) {
    frame.fill(0);

    for (let j = 0; j < n && k * n + j < length; j++) {
      frame[j] = pcm[k * n + j] / 32768;
    }

    const out = model.process(frame);

    if (!out || out.length !== n) {
      throw new Error('Invalid AI output frame.');
    }

    if (k > 0) {
      for (let j = 0; j < n && (k - 1) * n + j < length; j++) {
        const i = (k - 1) * n + j;

        if (!Number.isFinite(out[j])) {
          throw new Error('Invalid AI audio sample.');
        }

        const sample =
          out[j] * mix +
          pcm[i] / 32768 * (1 - mix);

        pcm[i] = Math.max(
          -32768,
          Math.min(32767, Math.round(sample * 32768))
        );
      }
    }

    if (k % 100 === 0 || k === total - 1) {
      progress((k + 1) / total);
    }
  }

  return pcm;
}
