// Licensed under the MIT License
// https://github.com/craigahobbs/picosong/blob/main/LICENSE

import {renderTapName, renderTapProcessor} from '../../lib/renderTap.js';
import {strict as assert} from 'node:assert';
import test from 'node:test';


// A mock audio worklet processor - its port records what's posted (each message and its transfers)
class MockProcessor {
    constructor() {
        this.posted = [];
        this.port = {'postMessage': (message, transfer) => this.posted.push([message, transfer])};
    }
}


test('renderTapProcessor', () => {
    assert.equal(renderTapName, 'picosong-render-tap');
    const Processor = renderTapProcessor(MockProcessor);
    const processor = new Processor();

    // Each render quantum's stereo input is passed on, as it is - and the tap posts a block of 86 quanta of each channel,
    // the left's and then the right's
    const quanta = Array.from({'length': 86 * 2}, (unused, ixQuantum) => {
        const input = [new Float32Array(4).fill(ixQuantum + 1), new Float32Array(4).fill(-(ixQuantum + 1))];
        const output = [new Float32Array(4), new Float32Array(4)];
        assert.equal(processor.process([input], [output]), true);
        assert.deepEqual(output, input);
        return input;
    });
    assert.equal(processor.posted.length, 2);
    const [[block, transfer]] = processor.posted;
    assert.equal(block.length, 2 * 86 * 4);
    assert.deepEqual(transfer, [block.buffer]);
    assert.deepEqual(Array.from(block.subarray(0, 8)), [1, 1, 1, 1, 2, 2, 2, 2]);
    assert.deepEqual(Array.from(block.subarray(86 * 4, 86 * 4 + 8)), [-1, -1, -1, -1, -2, -2, -2, -2]);
    assert.equal(processor.posted[1][0][0], quanta[86][0][0]);
    assert.equal(processor.posted[1][0].length, 2 * 86 * 4);

    // An input that's mono is the output's every channel's
    const mono = new Float32Array(4).fill(0.5);
    const monoOutput = [new Float32Array(4), new Float32Array(4)];
    processor.process([[mono]], [monoOutput]);
    assert.deepEqual(monoOutput, [mono, mono]);
    assert.deepEqual(processor.block.subarray(0, 4), mono);
    assert.deepEqual(processor.block.subarray(86 * 4, 86 * 4 + 4), mono);

    // An input that's silent has no channels - its samples are zeros
    const output = [new Float32Array(4), new Float32Array(4)];
    processor.process([[]], [output]);
    assert.deepEqual(output, [new Float32Array(4), new Float32Array(4)]);
    assert.equal(processor.length, 8);
    assert.deepEqual(processor.block.subarray(4, 8), new Float32Array(4));
    assert.deepEqual(processor.block.subarray(86 * 4 + 4, 86 * 4 + 8), new Float32Array(4));
});
