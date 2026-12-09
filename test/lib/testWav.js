// Licensed under the MIT License
// https://github.com/craigahobbs/picosong/blob/main/LICENSE

import {strict as assert} from 'node:assert';
import {encodeWav} from '../../lib/wav.js';
import test from 'node:test';


test('encodeWav', () => {
    // A 16-bit PCM, mono WAV file - its samples are clipped
    const wav = encodeWav([new Float32Array([0, 0.5, -1, 2])], 44100);
    const view = new DataView(wav.buffer);
    const text = (start, end) => new TextDecoder().decode(wav.subarray(start, end));
    assert.equal(wav.length, 44 + 8);
    assert.deepEqual([text(0, 4), text(8, 16), text(36, 40)], ['RIFF', 'WAVEfmt ', 'data']);
    assert.equal(view.getUint32(4, true), 36 + 8);
    assert.deepEqual([view.getUint16(20, true), view.getUint16(22, true)], [1, 1]);
    assert.deepEqual([view.getUint32(24, true), view.getUint32(28, true)], [44100, 88200]);
    assert.deepEqual([view.getUint16(32, true), view.getUint16(34, true), view.getUint32(40, true)], [2, 16, 8]);
    assert.deepEqual([0, 1, 2, 3].map((ixSample) => view.getInt16(44 + 2 * ixSample, true)), [0, 16384, -32767, 32767]);
    assert.equal(new DataView(encodeWav([[0.25]], 8000).buffer).getUint32(24, true), 8000);

    // A stereo WAV file - its channels' samples are interleaved, the left's first
    const stereo = encodeWav([new Float32Array([0, 0.5, 1]), new Float32Array([-0.5, -1, 0])], 44100);
    const stereoView = new DataView(stereo.buffer);
    assert.equal(stereo.length, 44 + 12);
    assert.equal(stereoView.getUint32(4, true), 36 + 12);
    assert.equal(stereoView.getUint16(22, true), 2);
    assert.deepEqual([stereoView.getUint32(28, true), stereoView.getUint16(32, true), stereoView.getUint32(40, true)], [176400, 4, 12]);
    assert.deepEqual(
        [0, 1, 2, 3, 4, 5].map((ixSample) => stereoView.getInt16(44 + 2 * ixSample, true)), [0, -16383, 16384, -32767, 32767, 0]
    );
});
