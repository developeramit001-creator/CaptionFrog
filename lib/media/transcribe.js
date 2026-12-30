import { decodeAudio } from '../captions';
import { toHinglishFull } from '../translit';
import { splitAtPauses, wordsToSegments } from './format';
import { fingerprint, getLocal } from '../project-db';

export const LOCAL_TRANSCRIPTION = process.env.NEXT_PUBLIC_ENABLE_LOCAL_TRANSCRIPTION === 'true';
const MODEL = process.env.NEXT_PUBLIC_WHISPER_MODEL || 'onnx-community/whisper-base';
export const LANGUAGES = [['hi', 'Hindi'], ['en', 'English'], ['hinglish', 'Hinglish (Roman script)']];

// Captions already made in the editor for this exact file (read only). No processing, no API call.
export async function savedTranscript(file) {
  if (file.size > 500 * 1048576) return null;
  const id = await fingerprint(file);
  const project = await getLocal('projects', id);
  const caps = project?.hist?.cur;
  if (caps?.length) return caps.map(c => ({ start: c.start, end: c.end, text: c.words.map(w => w.t).join(' ') }));
  const words = (await getLocal('cache', id))?.original?.words;
  return words?.length ? wordsToSegments(words.map(w => ({ t: w.text, s: w.timestamp[0], e: w.timestamp[1] }))) : null;
}

export async function transcribeLocally({ file, language, signal, onStage, onProgress }) {
  onStage('Reading audio…');
  const audio = await decodeAudio(file);
  signal.throwIfAborted();
  if (!audio.some(v => Math.abs(v) > 0.003)) throw new Error('No speech found: this audio is silent.');
  const pieces = splitAtPauses(audio).map(([from, to]) => ({ samples: audio.slice(from, to), offset: from / 16000 }));
  const worker = new Worker(new URL('./whisper.worker.js', import.meta.url), { type: 'module' });
  let abort;
  try {
    const segments = await new Promise((resolve, reject) => {
      abort = () => reject(new DOMException('Cancelled', 'AbortError'));
      signal.addEventListener('abort', abort, { once: true });
      worker.onerror = () => reject(new Error('The speech model could not run in this browser.'));
      worker.onmessage = ({ data }) => {
        if (data.type === 'download') { onStage(`Downloading the speech model (first time only)… ${(data.loaded / 1048576).toFixed(0)} of ${(data.total / 1048576).toFixed(0)} MB`); onProgress(data.loaded / data.total); }
        else if (data.type === 'progress') { onStage(`Transcribing part ${data.done + 1} of ${data.total}…`); onProgress(data.done / data.total); }
        else if (data.type === 'done') resolve(data.segments);
        else reject(new Error(/memory|allocation/i.test(data.message) ? 'Your device ran out of memory. Try a shorter file.' : /fetch|network|load/i.test(data.message) ? 'The speech model could not be downloaded. Check your connection and retry.' : 'The speech model could not run in this browser.'));
      };
      worker.postMessage({ pieces, language: language === 'en' ? 'english' : 'hindi', model: MODEL }, pieces.map(p => p.samples.buffer));
    });
    if (!segments.length) throw new Error('No speech was detected.');
    return language === 'hinglish' ? segments.map(s => ({ ...s, text: toHinglishFull(s.text) || s.text })) : segments;
  } finally { signal.removeEventListener('abort', abort); worker.terminate(); }
}
