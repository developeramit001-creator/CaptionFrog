// The FFmpeg jobs shared by the caption editor and the tool pages, so both produce exactly the same files.
import { DEFAULT_BITRATE, baseName, copyArgs, copyTarget, frameArgs, mergeArgs, mp3Args } from './format';
import { denoise, probe, produce, withEngine } from './engine';

export const MAX_DENOISE_SECONDS = 30 * 60;

// MP3 (or the original stream, untouched) from the first audio track.
export const extractAudio = (file, quality, ctx) => withEngine({ file, ...ctx }, async engine => {
  const info = await probe(engine);
  let ext = 'mp3', type = 'audio/mpeg', args;
  if (quality === 'copy') {
    const target = copyTarget(info.audioCodec);
    if (!target) throw new Error(`The original “${info.audioCodec}” audio cannot be saved without re-encoding. Choose an MP3 quality.`);
    ({ ext, type } = target);
    args = copyArgs(engine.input, engine.temp(`out.${ext}`));
  } else args = mp3Args(engine.input, quality, engine.temp('out.mp3'));
  engine.stage(quality === 'copy' ? 'Extracting the original audio…' : 'Creating MP3…');
  const data = await produce(engine, args, `out.${ext}`, info.duration);
  if (!data) throw new Error('The audio could not be converted. The file may be damaged.');
  const suffix = quality === 'copy' ? '-audio' : `-${quality}kbps`;
  return { blob: new Blob([data], { type }), ext, name: `${baseName(file.name)}${suffix}.${ext}` };
});

// Returns a cleaned copy: MP4 with the same picture and length for video, MP3 for audio.
export const removeNoise = (file, kind, strength, ctx) => withEngine({ file, ...ctx }, async engine => {
  const info = await probe(engine);
  if (info.duration > MAX_DENOISE_SECONDS) throw new Error('Noise removal is limited to 30 minutes per file.');
  const data = await denoise(engine, info, strength);
  await engine.write('clean.flac', data);
  if (kind !== 'video' || !info.videoCodec) {
    engine.stage('Saving clean audio…');
    const mp3 = await produce(engine, mp3Args('clean.flac', DEFAULT_BITRATE, engine.temp('out.mp3')), 'out.mp3', info.duration);
    if (!mp3) throw new Error('The clean audio could not be saved.');
    return { blob: new Blob([mp3], { type: 'audio/mpeg' }), name: `${baseName(file.name)}-clean.mp3` };
  }
  const attempt = reencode => {
    engine.stage(reencode ? 'Converting the picture for MP4. This is slower…' : 'Putting the clean sound on your video…');
    return produce(engine, mergeArgs(engine.input, 'clean.flac', engine.temp('out.mp4'), { videoCodec: info.videoCodec, reencode }), 'out.mp4', info.duration);
  };
  let video = await attempt(false), reencoded = false;
  if (!video) { video = await attempt(true); reencoded = true; }
  if (!video) throw new Error('This video could not be exported as MP4.');
  return { blob: new Blob([video], { type: 'video/mp4' }), name: `${baseName(file.name)}-clean.mp4`, reencoded };
});

// New frame size, without captions.
export const reframe = (file, { ratio, width, height, fit }, ctx) => withEngine({ file, ...ctx }, async engine => {
  const info = await probe(engine, { needAudio: false });
  if (!info.videoCodec) throw new Error('This file has no video stream.');
  engine.stage('Making your new frame. Long videos take a while…');
  const data = await produce(engine, frameArgs(engine.input, engine.temp('out.mp4'), { width, height, fit, audioCodec: info.audioCodec }), 'out.mp4', info.duration);
  if (!data) throw new Error('This video could not be converted. Try a shorter or smaller file.');
  return { blob: new Blob([data], { type: 'video/mp4' }), name: `${baseName(file.name)}-${ratio.replace(':', 'x')}.mp4` };
});

export const noiseNote = out => [out.reencoded && 'The picture had to be converted to fit in MP4.'].filter(Boolean).join(' ');
