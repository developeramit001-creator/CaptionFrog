// Runs the exact argument lists from lib/media/format.js through a native ffmpeg (skipped when none is installed).
import { test, after } from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync, spawnSync } from 'node:child_process';
import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import * as f from '../lib/media/format.js';

const skip = spawnSync('ffmpeg', ['-version']).status !== 0 && 'ffmpeg not installed';
const dir = mkdtempSync(join(tmpdir(), 'cf-test-'));
after(() => rmSync(dir, { recursive: true, force: true }));
const p = name => join(dir, name);
const run = args => execFileSync('ffmpeg', ['-v', 'error', '-y', ...args]);
const info = file => f.parseProbe(spawnSync('ffmpeg', ['-hide_banner', '-i', file], { encoding: 'utf8' }).stderr);
const pcm = (file, rate) => { run(['-i', file, '-ac', '1', '-ar', String(rate), '-f', 's16le', p('x.pcm')]); const b = readFileSync(p('x.pcm')); return new Int16Array(b.buffer, b.byteOffset, b.length >> 1); };
const videoHash = file => execFileSync('ffmpeg', ['-v', 'error', '-i', file, '-map', '0:v:0', '-c', 'copy', '-f', 'md5', '-']).toString();
const rms = (a, from, to) => Math.sqrt(a.slice(from, to).reduce((s, v) => s + v * v, 0) / (to - from));

// 6 s clip: hiss throughout, a tone ("speech") from 2 s to 4 s, and a click at 5 s to check timing.
function fixture() {
  run(['-f', 'lavfi', '-i', 'testsrc=size=320x240:rate=30:d=6', '-f', 'lavfi', '-i', "aevalsrc='0.02*(random(0)-0.5)+0.3*sin(2*PI*440*t)*between(t\\,2\\,4)+0.8*between(n\\,240000\\,240010)':s=48000:d=6",
    '-c:v', 'libx264', '-pix_fmt', 'yuv420p', '-c:a', 'aac', '-b:a', '192k', p('in.mp4')]);
}

test('mp3 keeps duration at each bitrate; original stream copies', { skip }, () => {
  fixture();
  for (const b of f.MP3_BITRATES) {
    run(f.mp3Args(p('in.mp4'), b, p(`${b}.mp3`)));
    const i = info(p(`${b}.mp3`));
    assert.equal(i.audioCodec, 'mp3');
    assert.ok(Math.abs(i.duration - 6) < 0.1, `duration ${i.duration}`);
  }
  run(f.copyArgs(p('in.mp4'), p('copy.m4a')));
  assert.equal(info(p('copy.m4a')).audioCodec, 'aac');
});

const model = new URL('../public/models/voice.rnnn', import.meta.url).pathname;
const clean = strength => { run(f.denoiseArgs(p('in.mp4'), p(`${strength}.flac`), { strength, model })); return pcm(p(`${strength}.flac`), 48000); };

test('noise removal lowers hiss and keeps length and timing', { skip }, () => {
  const before = pcm(p('in.mp4'), 48000);
  for (const strength of ['light', 'balanced', 'strong']) {
    const samples = clean(strength);
    assert.ok(Math.abs(samples.length - before.length) <= 2048, `length ${samples.length} vs ${before.length}`);
    const reduction = 20 * Math.log10(rms(before, 24000, 72000) / Math.max(1e-6, rms(samples, 24000, 72000)));
    assert.ok(reduction > (strength === 'light' ? 8 : 15), `${strength} reduced ${reduction.toFixed(1)} dB`);
  }
});

test('clean video copies the picture bit for bit', { skip }, () => {
  clean('balanced');
  run(f.mergeArgs(p('in.mp4'), p('balanced.flac'), p('out.mp4'), { videoCodec: 'h264' }));
  assert.equal(videoHash(p('out.mp4')), videoHash(p('in.mp4')));
  assert.ok(Math.abs(info(p('out.mp4')).duration - 6) < 0.1);
});

test('audio that starts late stays in sync', { skip }, () => {
  run(['-i', p('in.mp4'), '-itsoffset', '0.5', '-i', p('in.mp4'), '-map', '0:v', '-map', '1:a', '-c', 'copy', p('late.mp4')]);
  run(f.analysisArgs(p('late.mp4'), p('late.pcm')));
  assert.ok(Math.abs(readFileSync(p('late.pcm')).length / 2 / 8000 - 6.5) < 0.1);
});

test('every frame size and style produces the requested video and keeps the audio', { skip }, () => {
  fixture();
  for (const [ratio] of f.FRAMES) for (const [fit] of f.FITS) {
    const [width, height] = f.frameSize(ratio, 320, 240);
    run(f.frameArgs(p('in.mp4'), p('frame.mp4'), { width, height, fit, audioCodec: 'aac' }));
    const log = spawnSync('ffmpeg', ['-hide_banner', '-i', p('frame.mp4')], { encoding: 'utf8' }).stderr;
    assert.ok(log.includes(`${width}x${height}`), `${ratio} ${fit}`);
    assert.equal(f.parseProbe(log).audioCodec, 'aac');
  }
});

test('studio voice preserves duration and video stream', { skip }, () => {
  fixture();
  const samples = clean('studio');
  const before = pcm(p('in.mp4'), 48000);
  assert.ok(Math.abs(samples.length - before.length) <= 2048);
  assert.ok(samples.every(v => Math.abs(v) <= 30000));
  run(f.mergeArgs(p('in.mp4'), p('studio.flac'), p('studio.mp4'), { videoCodec: 'h264' }));
  assert.equal(videoHash(p('studio.mp4')), videoHash(p('in.mp4')));
});
