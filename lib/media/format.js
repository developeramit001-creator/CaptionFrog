// Pure helpers for the free tools: no browser APIs, so they run under `node --test`.

export const MP3_BITRATES = [128, 192, 320];
export const DEFAULT_BITRATE = 192;

// RNNoise (a small neural network trained to keep speech and drop everything else).
// mix = how much of the cleaned signal is used, passes = how many times it runs.
export const DENOISE_PRESETS = {
  light: { label: 'Light', mix: 0.75, passes: 1 },
  balanced: { label: 'Balanced', mix: 1, passes: 1 },
  strong: { label: 'Strong', mix: 1, passes: 2 },
  studio: { label: 'Studio Voice', mix: 1, passes: 1, mastering: true },
};
export const DENOISE_RATE = 48000; // the model only works at 48 kHz
export const DENOISE_MODEL = 'voice.rnnn';
const DENOISE_DELAY = 480; // samples of latency each pass adds

export const baseName = name => String(name || 'media').replace(/\.[^.]+$/, '').replace(/[\\/:*?"<>|\u0000-\u001f]+/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 80) || 'media';

const AUDIO_EXT = /\.(mp3|wav|m4a|aac|ogg|oga|opus|flac)$/i;
const VIDEO_EXT = /\.(mp4|mov|m4v|webm|mkv|3gp|avi)$/i;
export const ACCEPT_VIDEO = 'video/*,.mp4,.mov,.m4v,.webm,.mkv,.3gp';
export const ACCEPT_MEDIA = ACCEPT_VIDEO + ',audio/*,.mp3,.wav,.m4a,.aac,.ogg,.opus,.flac';
export function mediaKind(file) {
  const type = file?.type || '', name = file?.name || '';
  if (type.startsWith('video/') || VIDEO_EXT.test(name)) return 'video';
  if (type.startsWith('audio/') || AUDIO_EXT.test(name)) return 'audio';
  return null;
}

export function clock(seconds) {
  if (!Number.isFinite(seconds) || seconds < 0) return '–';
  const t = Math.floor(seconds), h = Math.floor(t / 3600), m = Math.floor(t % 3600 / 60), s = String(t % 60).padStart(2, '0');
  return h ? `${h}:${String(m).padStart(2, '0')}:${s}` : `${m}:${s}`;
}
export const fileSize = bytes => bytes >= 1048576 ? `${(bytes / 1048576).toFixed(1)} MB` : `${Math.max(1, Math.round(bytes / 1024))} KB`;

// Reads what `ffmpeg -i file` prints.
export function parseProbe(log) {
  const d = /Duration:\s*(\d+):(\d\d):(\d\d(?:\.\d+)?)/.exec(log);
  const audio = /Stream #\d+:\d+[^\n]*?: Audio: ([a-z0-9_]+)[^\n]*/i.exec(log);
  const video = [...log.matchAll(/Stream #\d+:\d+[^\n]*?: Video: ([a-z0-9_]+)([^\n]*)/gi)].find(m => !/attached pic/.test(m[2]));
  const rate = audio && /(\d+) Hz/.exec(audio[0]);
  return {
    duration: d ? +d[1] * 3600 + +d[2] * 60 + +d[3] : NaN,
    audioCodec: audio ? audio[1].toLowerCase() : null,
    sampleRate: rate ? +rate[1] : null,
    videoCodec: video ? video[1].toLowerCase() : null,
  };
}

export function parseTime(line) {
  const m = /time=\s*(\d+):(\d\d):(\d\d(?:\.\d+)?)/.exec(line);
  return m ? +m[1] * 3600 + +m[2] * 60 + +m[3] : null;
}

// Container that can hold the audio stream exactly as recorded. null = not offered.
export function copyTarget(codec) {
  if (!codec) return null;
  if (codec.startsWith('pcm_')) return { ext: 'wav', type: 'audio/wav' };
  return {
    aac: { ext: 'm4a', type: 'audio/mp4' }, alac: { ext: 'm4a', type: 'audio/mp4' },
    mp3: { ext: 'mp3', type: 'audio/mpeg' }, opus: { ext: 'ogg', type: 'audio/ogg' },
    vorbis: { ext: 'ogg', type: 'audio/ogg' }, flac: { ext: 'flac', type: 'audio/flac' },
    ac3: { ext: 'ac3', type: 'audio/ac3' },
  }[codec] || null;
}

export const mp3Args = (input, bitrate, out) => ['-i', input, '-map', '0:a:0', '-vn', '-c:a', 'libmp3lame', '-b:a', `${MP3_BITRATES.includes(+bitrate) ? +bitrate : DEFAULT_BITRATE}k`, out];
export const copyArgs = (input, out) => ['-i', input, '-map', '0:a:0', '-vn', '-c:a', 'copy', out];
// Decodes the track once so silent files can be rejected with a clear message.
// first_pts=0 pads a late-starting audio track with silence, so the cleaned track lines up with the video at t=0.
export const analysisArgs = (input, out) => ['-i', input, '-map', '0:a:0', '-vn', '-af', 'aresample=async=1:first_pts=0', '-ac', '1', '-ar', '8000', '-f', 's16le', out];

export function isSilent(samples) {
  let peak = 0;
  for (let i = 0; i < samples.length; i++) peak = Math.max(peak, Math.abs(samples[i]));
  return peak < 33; // about -60 dBFS
}

export function denoiseArgs(input, out, { strength, model = DENOISE_MODEL }) {
  const { mix, passes, mastering } = DENOISE_PRESETS[strength] || DENOISE_PRESETS.balanced;
  const delay = DENOISE_DELAY * passes;
  const filters = [
    'aresample=async=1:first_pts=0', `aresample=${DENOISE_RATE}`, 'highpass=f=70',
    `apad=pad_len=${delay}`, // flushes the latency; atrim then removes it, so length and lip sync are unchanged
    ...Array.from({ length: passes }, () => `arnndn=m=${model}:mix=${mix}`),
    `atrim=start_sample=${delay}`, 'asetpts=PTS-STARTPTS',
    ...(mastering ? ['equalizer=f=250:t=q:w=1:g=-2', 'equalizer=f=3000:t=q:w=1:g=2', 'acompressor=threshold=0.125:ratio=2.5:attack=15:release=150:makeup=1.5', 'alimiter=limit=0.89:level=0:latency=1'] : []),
  ];
  return ['-i', input, '-map', '0:a:0', '-vn', '-af', filters.join(','), '-c:a', 'flac', '-sample_fmt', 's16', out];
}

// Video stream is copied bit for bit; only the new audio is encoded.
export function mergeArgs(video, audio, out, { videoCodec, reencode = false }) {
  const v = reencode ? ['-c:v', 'libx264', '-crf', '18', '-preset', 'ultrafast', '-pix_fmt', 'yuv420p'] : ['-c:v', 'copy', ...(videoCodec === 'hevc' ? ['-tag:v', 'hvc1'] : [])];
  return ['-i', video, '-i', audio, '-map', '0:v:0', '-map', '1:a:0', ...v, '-c:a', 'aac', '-b:a', '192k', '-movflags', '+faststart', out];
}

// ---------- transcripts ----------
const stamp = (t, sep) => {
  const ms = Math.max(0, Math.round(t * 1000)), p = (n, w = 2) => String(n).padStart(w, '0');
  return `${p(Math.floor(ms / 3600000))}:${p(Math.floor(ms / 60000) % 60)}:${p(Math.floor(ms / 1000) % 60)}${sep}${p(ms % 1000, 3)}`;
};
export const hasTimes = segments => segments.length > 0 && segments.every(s => Number.isFinite(s.start) && Number.isFinite(s.end) && s.end > s.start);
export const toTXT = segments => segments.map(s => s.text.trim()).filter(Boolean).join('\n') + '\n';
const cues = segments => segments.filter(s => s.text.trim());
export const toSegmentSRT = segments => cues(segments).map((s, i) => `${i + 1}\n${stamp(s.start, ',')} --> ${stamp(s.end, ',')}\n${s.text.trim()}\n`).join('\n');
export const toVTT = segments => 'WEBVTT\n\n' + cues(segments).map(s => `${stamp(s.start, '.')} --> ${stamp(s.end, '.')}\n${s.text.trim().replace(/-->/g, '→')}\n`).join('\n');

// Groups timed words ({t, s, e}) into sentences.
export function wordsToSegments(words, { maxSeconds = 12 } = {}) {
  const out = []; let group = [];
  const flush = () => { if (group.length) out.push({ start: group[0].s, end: group.at(-1).e, text: group.map(w => w.t).join(' ') }); group = []; };
  words.forEach((w, i) => {
    group.push(w);
    const next = words[i + 1];
    if (/[.?!।]["')\]]*$/.test(w.t) || (next && next.s - w.e > 1) || w.e - group[0].s >= maxSeconds) flush();
  });
  flush();
  return out;
}

// Cuts long audio into pieces of at most `max` seconds, at the quietest point near the end of each piece.
export function splitAtPauses(samples, rate = 16000, max = 28, search = 6) {
  const parts = []; let from = 0; const block = Math.round(rate * 0.1);
  while (from < samples.length) {
    let to = Math.min(samples.length, from + max * rate);
    if (to < samples.length) {
      let best = Infinity, at = to;
      for (let p = to - search * rate; p + block <= to; p += block) {
        let sum = 0;
        for (let i = p; i < p + block; i++) sum += samples[i] * samples[i];
        if (sum < best) { best = sum; at = p + (block >> 1); }
      }
      to = at;
    }
    parts.push([from, to]); from = to;
  }
  return parts;
}

// ---------- frame / aspect ratio ----------
export const FRAMES = [['9:16', 'Reels / Shorts'], ['4:5', 'Instagram post'], ['1:1', 'Square'], ['16:9', 'YouTube']];
export const FITS = [['blur', 'Blurred background'], ['bars', 'Black borders'], ['crop', 'Fill (crops edges)']];

// Short side follows the source (480 to 1080); both sides are even, as H.264 requires.
export function frameSize(ratio, width, height) {
  const [a, b] = ratio.split(':').map(Number);
  const short = Math.min(1080, Math.max(480, Math.min(width, height) || 720));
  const even = v => Math.round(v / 2) * 2;
  return a < b ? [even(short), even(short * b / a)] : [even(short * a / b), even(short)];
}

export function frameArgs(input, out, { width: w, height: h, fit, audioCodec }) {
  const cover = `scale=${w}:${h}:force_original_aspect_ratio=increase,crop=${w}:${h}`;
  const contain = `scale=${w}:${h}:force_original_aspect_ratio=decrease:force_divisible_by=2`;
  const graph = {
    crop: `[0:v:0]${cover},setsar=1[v]`,
    bars: `[0:v:0]${contain},pad=${w}:${h}:(ow-iw)/2:(oh-ih)/2,setsar=1[v]`,
    // Blurring a quarter-size copy is much faster and looks the same.
    blur: `[0:v:0]split[a][b];[a]${cover},scale=${w >> 2}:${h >> 2},boxblur=6:2,scale=${w}:${h}[bg];[b]${contain}[fg];[bg][fg]overlay=(W-w)/2:(H-h)/2,setsar=1[v]`,
  }[fit];
  const audio = !audioCodec ? [] : ['-map', '0:a:0', '-c:a', ...(audioCodec === 'aac' ? ['copy'] : ['aac', '-b:a', '192k'])];
  return ['-i', input, '-filter_complex', graph, '-map', '[v]', ...audio, '-c:v', 'libx264', '-crf', '20', '-preset', 'superfast', '-pix_fmt', 'yuv420p', '-movflags', '+faststart', out];
}
