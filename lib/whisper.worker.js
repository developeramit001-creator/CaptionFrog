import { pipeline, env } from '@huggingface/transformers';
env.allowLocalModels = false;
let asr = null, key = '';

// Fallback when a model has no cross-attentions: segment timestamps, split evenly into words
const fromSegments = (segs) => segs.flatMap((seg) => {
  const words = seg.text.trim().split(/\s+/).filter(Boolean);
  if (!words.length) return [];
  const s = seg.timestamp[0] ?? 0, e = seg.timestamp[1] ?? s + words.length * 0.4, d = (e - s) / words.length;
  return words.map((text, i) => ({ text, timestamp: [s + i * d, s + (i + 1) * d] }));
});

self.onmessage = async (e) => {
  const { audio, model, language } = e.data;
  try {
    if (!asr || key !== model) {
      const progress_callback = (p) => self.postMessage({ type: 'progress', p });
      if (model.includes('large')) {
        if (!self.navigator?.gpu) throw new Error('Large model needs WebGPU (use Chrome/Edge desktop).');
        asr = await pipeline('automatic-speech-recognition', model, { device: 'webgpu', dtype: { encoder_model: 'fp16', decoder_model_merged: 'q4' }, progress_callback });
      } else asr = await pipeline('automatic-speech-recognition', model, { progress_callback });
      key = model;
    }
    self.postMessage({ type: 'status', msg: 'Transcribing…' });
    const opts = { language, task: 'transcribe', chunk_length_s: 29, stride_length_s: 5 };
    let chunks;
    try {
      chunks = (await asr(audio, { ...opts, return_timestamps: 'word' })).chunks;
    } catch (err) {
      if (!/cross attention/i.test(String(err?.message || err))) throw err;
      self.postMessage({ type: 'status', msg: 'Model has no word timing, using segment timing…' });
      chunks = fromSegments((await asr(audio, { ...opts, return_timestamps: true })).chunks);
    }
    self.postMessage({ type: 'done', chunks });
  } catch (err) {
    self.postMessage({ type: 'error', msg: String(err?.message || err) });
  }
};
