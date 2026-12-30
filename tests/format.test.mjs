import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as f from '../lib/media/format.js';

test('file names and kinds', () => {
  assert.equal(f.baseName('My: Reel?.final.mp4'), 'My Reel .final');
  assert.equal(f.baseName(''), 'media');
  assert.equal(f.mediaKind({ name: 'a.MKV', type: '' }), 'video');
  assert.equal(f.mediaKind({ name: 'a.opus', type: '' }), 'audio');
  assert.equal(f.mediaKind({ name: 'a.pdf', type: 'application/pdf' }), null);
});

test('probe parsing ignores cover art and reads rate', () => {
  const p = f.parseProbe('Duration: 01:02:03.50, start\n  Stream #0:0(und): Video: mjpeg, 90k (attached pic)\n  Stream #0:1[0x2](und): Audio: aac (LC), 44100 Hz, stereo\n');
  assert.deepEqual(p, { duration: 3723.5, audioCodec: 'aac', sampleRate: 44100, videoCodec: null });
});

test('bitrate falls back to the default', () => {
  assert.ok(f.mp3Args('i', 999, 'o').includes('192k'));
  assert.ok(f.mp3Args('i', '320', 'o').includes('320k'));
});

test('stream copy is only offered for codecs with a known container', () => {
  assert.equal(f.copyTarget('aac').ext, 'm4a');
  assert.equal(f.copyTarget('pcm_s16le').ext, 'wav');
  assert.equal(f.copyTarget('wmav2'), null);
});

test('merge copies the video stream unless told otherwise', () => {
  const a = f.mergeArgs('v', 'a', 'o', { videoCodec: 'hevc' });
  assert.equal(a[a.indexOf('-c:v') + 1], 'copy');
  assert.ok(a.includes('hvc1'));
  assert.ok(f.mergeArgs('v', 'a', 'o', { videoCodec: 'vp8', reencode: true }).includes('libx264'));
});

test('subtitle formats', () => {
  const s = [{ start: 0, end: 1.5, text: 'नमस्ते' }, { start: 3661.001, end: 3662, text: 'bye' }];
  assert.equal(f.toSegmentSRT(s), '1\n00:00:00,000 --> 00:00:01,500\nनमस्ते\n\n2\n01:01:01,001 --> 01:01:02,000\nbye\n');
  assert.ok(f.toVTT(s).startsWith('WEBVTT\n\n00:00:00.000 --> 00:00:01.500\n'));
  assert.equal(f.hasTimes(s), true);
  assert.equal(f.hasTimes([{ start: 1, end: null, text: 'x' }]), false);
});

test('words group into sentences on punctuation and pauses', () => {
  const w = (t, s, e) => ({ t, s, e });
  const out = f.wordsToSegments([w('यह', 0, .3), w('है।', .3, .6), w('Then', .7, 1), w('later', 3, 3.4)]);
  assert.deepEqual(out.map(x => x.text), ['यह है।', 'Then', 'later']);
});

test('long audio is split at the quietest point, covering every sample', () => {
  const rate = 1000, a = new Float32Array(70 * rate).fill(0.5);
  a.fill(0, 25 * rate, 26 * rate);
  const parts = f.splitAtPauses(a, rate);
  assert.equal(parts[0][0], 0);
  assert.equal(parts.at(-1)[1], a.length);
  parts.forEach((p, i) => { assert.ok(p[1] - p[0] <= 28 * rate); if (i) assert.equal(p[0], parts[i - 1][1]); });
  assert.ok(parts[0][1] > 25 * rate && parts[0][1] < 26 * rate);
});

test('silent audio is detected', () => {
  assert.equal(f.isSilent(new Int16Array(8000)), true);
  assert.equal(f.isSilent(new Int16Array([0, 4000, -4000])), false);
});
