import test from 'node:test';
import assert from 'node:assert/strict';
import { processPCM } from '../lib/media/deepfilter-frames.mjs';
test('mock one-frame delay: preserves length and partial final frame', () => {
    for (const size of [1, 480, 481, 1501]) {
        const pcm = Int16Array.from({ length: size }, (_, i) => i % 1000 - 500);
        const original = pcm.slice(); let prev = new Float32Array(480);
        const model = { frameLength: 480, process(frame) { const out = prev; prev = frame.slice(); return out; } };
        processPCM(pcm, model, 'studio'); assert.deepEqual(pcm, original);
    }
});
test('invalid model output fails instead of silently exporting', () => {
    assert.throws(() => processPCM(new Int16Array(5), { frameLength: 4, process: () => new Float32Array(3) }, 'studio'), /Invalid/);
});
