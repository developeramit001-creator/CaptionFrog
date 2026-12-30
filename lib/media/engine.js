// One lazy FFmpeg.wasm instance for the free tools. Nothing here loads until a user starts a job.
// The caption editor's export (lib/export.js) is separate and unchanged.
import { analysisArgs, isSilent, parseProbe, parseTime } from './format';

const CORE = 'https://unpkg.com/@ffmpeg/core@0.12.6/dist/umd';
let instance = null;
let running = false;

export const isBusy = () => running;
const cancelled = () => new DOMException('Cancelled', 'AbortError');

function dispose() {
  if (instance) { try { instance.terminate(); } catch { /* already gone */ } instance = null; }
}

async function load(onStage) {
  if (instance) return instance;
  onStage?.('Downloading the media engine (about 30 MB, first time only)…');
  const { FFmpeg } = await import('@ffmpeg/ffmpeg');
  const { toBlobURL } = await import('@ffmpeg/util');
  const ff = new FFmpeg();
  instance = ff;
  const urls = [];
  try {
    urls.push(await toBlobURL(`${CORE}/ffmpeg-core.js`, 'text/javascript'));
    urls.push(await toBlobURL(`${CORE}/ffmpeg-core.wasm`, 'application/wasm'));
    if (instance !== ff) throw cancelled(); // cancelled during the download: do not start a worker
    await ff.load({ coreURL: urls[0], wasmURL: urls[1] });
  } catch (e) {
    dispose();
    throw new Error('The media engine could not start. Check your internet connection and retry.', { cause: e });
  } finally { urls.forEach(u => URL.revokeObjectURL(u)); }
  return ff;
}

// Runs `job(context)` with the source file readable at context.input. Only one job runs at a time.
export async function withEngine({ file, signal, onStage, onProgress }, job) {
  if (running) throw new Error('Another task is still processing. Wait for it to finish or cancel it.');
  running = true;
  const abort = () => dispose();
  signal?.addEventListener('abort', abort, { once: true });
  const temp = [];
  let mounted = false;
  try {
    signal?.throwIfAborted();
    const ff = await load(onStage);
    signal?.throwIfAborted();
    let input = '/in/input';
    onStage?.('Reading your file…');
    try {
      // WORKERFS reads the file in place instead of copying it into memory.
      await ff.createDir('/in').catch(() => { });
      await ff.mount('WORKERFS', { blobs: [{ name: 'input', data: file }] }, '/in');
      mounted = true;
    } catch {
      input = 'input'; temp.push(input);
      await ff.writeFile(input, new Uint8Array(await file.arrayBuffer()));
    }
    const context = {
      input, signal,
      progress: value => onProgress?.(value),
      temp: name => { temp.push(name); return name; },
      stage: text => onStage?.(text),
      async exec(args, duration) {
        signal?.throwIfAborted();
        let log = '';
        const listen = ({ message }) => {
          log = (log + message + '\n').slice(-20000);
          const t = parseTime(message);
          if (t !== null && duration > 0) onProgress?.(Math.min(0.99, t / duration));
        };
        ff.on('log', listen);
        try { const code = await ff.exec(args); signal?.throwIfAborted(); return { code, log }; }
        finally { ff.off('log', listen); }
      },
      async read(name) { const data = await ff.readFile(name); signal?.throwIfAborted(); return data; },
      async write(name, data) { temp.push(name); await ff.writeFile(name, data); },
      async remove(name) { await ff.deleteFile(name).catch(() => { }); },
    };
    return await job(context);
  } catch (e) {
    if (signal?.aborted) throw cancelled();
    // A crashed or out-of-memory core cannot be reused.
    if (/memory|allocation|out of bounds|RuntimeError|abort/i.test(String(e?.message || e))) { dispose(); throw new Error('Your device ran out of memory for this file. Try a shorter or smaller file.'); }
    throw e;
  } finally {
    signal?.removeEventListener('abort', abort);
    if (instance) {
      for (const name of temp) await instance.deleteFile(name).catch(() => { });
      if (mounted) await instance.unmount('/in').catch(() => { });
    }
    running = false;
  }
}

export async function probe(context, { needAudio = true } = {}) {
  const { log } = await context.exec(['-hide_banner', '-i', context.input]); // exits non-zero by design
  const info = parseProbe(log);
  if (!info.audioCodec && !info.videoCodec) throw new Error('This file could not be read. It may be damaged or in an unsupported format.');
  if (needAudio && !info.audioCodec) throw new Error('This video has no audio track, so there is nothing to process.');
  return info;
}

const asInt16 = bytes => new Int16Array(bytes.buffer, bytes.byteOffset, bytes.byteLength >> 1);

export async function produce(context, args, output, duration) {
  const { code } = await context.exec(['-y', ...args], duration);
  if (code !== 0) return null;
  const data = await context.read(output);
  await context.remove(output);
  return data.length ? data : null;
}

export async function denoise(context, info, strength) {
  context.stage('Checking the audio…');
  const pcm = await produce(context, analysisArgs(context.input, context.temp('analysis.pcm')), 'analysis.pcm', info.duration);
  if (!pcm) throw new Error('The audio track could not be decoded.');
  if (isSilent(asInt16(pcm))) throw new Error('This audio is silent or almost silent, so there is nothing to clean.');
  context.stage('Preparing audio for local AI enhancement…');
  const raw = await produce(context, ['-i', context.input, '-map', '0:a:0', '-vn', '-af', 'aresample=async=1:first_pts=0', '-ac', '1', '-ar', '48000', '-f', 's16le', context.temp('speech.pcm')], 'speech.pcm', info.duration);
  if (!raw || raw.byteLength % 2) throw new Error('Could not prepare speech audio.');
  const { enhanceLocal } = await import('./local-enhance');
  context.stage('Loading browser AI model…');
  const clean = await enhanceLocal(raw, strength, context);
  await context.write('enhanced.pcm', clean);
  context.stage('Saving enhanced speech…');
  const flac = await produce(context, ['-f', 's16le', '-ar', '48000', '-ac', '1', '-i', 'enhanced.pcm', '-c:a', 'flac', context.temp('enhanced.flac')], 'enhanced.flac', info.duration);
  await context.remove('enhanced.pcm');
  if (!flac) throw new Error('Could not save enhanced speech.');
  return flac;
}
