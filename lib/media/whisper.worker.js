// On-device Whisper. Loaded only when the local transcription flag is on and a user starts it.
// The library and model are downloaded from public CDNs; the audio never leaves this worker.
const LIBRARY = 'https://cdn.jsdelivr.net/npm/@huggingface/transformers@3.8.0';

self.onmessage = async ({ data: { pieces, language, model } }) => {
  try {
    const { pipeline } = await import(/* webpackIgnore: true */ LIBRARY);
    const files = new Map();
    const transcriber = await pipeline('automatic-speech-recognition', model, {
      device: 'wasm',
      dtype: 'q8',
      progress_callback: p => {
        if (p.status !== 'progress' || !p.total) return;
        files.set(p.file, [p.loaded, p.total]);
        const all = [...files.values()];
        self.postMessage({ type: 'download', loaded: all.reduce((n, f) => n + f[0], 0), total: all.reduce((n, f) => n + f[1], 0) });
      },
    });
    const segments = [];
    for (let i = 0; i < pieces.length; i++) {
      self.postMessage({ type: 'progress', done: i, total: pieces.length });
      const { samples, offset } = pieces[i];
      const length = samples.length / 16000;
      const out = await transcriber(samples, { language, task: 'transcribe', return_timestamps: true });
      for (const chunk of out.chunks || []) {
        const [start, end] = chunk.timestamp;
        const text = chunk.text.trim();
        if (text) segments.push({ start: offset + Math.min(start, length), end: offset + Math.min(end ?? length, length), text });
      }
    }
    self.postMessage({ type: 'done', segments });
  } catch (error) {
    self.postMessage({ type: 'error', message: String(error?.message || error) });
  }
};
