// Licensed under the MIT License
// https://github.com/craigahobbs/plunk/blob/main/LICENSE

import {MockAudioContext} from '../lib/audioMock.js';
import {Output} from '../../static/app/output.js';
import {Voice} from '../../static/app/voice.js';
import {strict as assert} from 'node:assert';
import {mockWindow} from './windowMock.js';
import test from 'node:test';
import {voiceWorker} from '../../static/app/voiceWorker.js';


// Wait for the promises and the timeouts that are settled to be handled
function settled() {
    return new Promise((resolve) => {
        setTimeout(resolve, 10);
    });
}


// Create a mock voice worker's scope - it records what's posted
function workerScope() {
    const scope = {'listeners': {}, 'posted': []};
    scope.addEventListener = (eventType, listener) => {
        scope.listeners[eventType] = listener;
    };
    scope.postMessage = (reply) => scope.posted.push(reply);
    return scope;
}


test('voiceWorker', async () => {
    // The worker replies with each block of a text's speech as it's synthesized, and then that it's done
    const calls = [];
    async function* stream(text, options) {
        calls.push([text, options]);
        if (text === 'Fail.') {
            throw new Error('No model');
        }
        for (const number of [1, 2, 3]) {
            yield new Float32Array(2).fill(number);
        }
    }
    const scope = workerScope();
    voiceWorker(scope, stream);
    await scope.listeners.message({'data': {'id': 1, 'text': 'Hello.', 'sampleRate': 44100}});
    assert.deepEqual(scope.posted.map(({id, samples, done}) => [id, samples?.[0] ?? null, done ?? null]), [
        [1, 1, null], [1, 2, null], [1, 3, null], [1, null, true]
    ]);
    await scope.listeners.message({'data': {'id': 2, 'text': 'Hello.', 'sampleRate': 24000}});
    assert.deepEqual(calls, [['Hello.', {'sampleRate': 44100}], ['Hello.', {'sampleRate': 24000}]]);

    // The speech can't be synthesized
    scope.posted.length = 0;
    await scope.listeners.message({'data': {'id': 3, 'text': 'Fail.', 'sampleRate': 44100}});
    assert.deepEqual(scope.posted, [{'id': 3, 'error': 'No model'}]);

    // Another text is sent before a speech's first block - the first speech's blocks aren't sent
    scope.posted.length = 0;
    const first = scope.listeners.message({'data': {'id': 4, 'text': 'Hello.', 'sampleRate': 44100}});
    const second = scope.listeners.message({'data': {'id': 5, 'text': 'Hello.', 'sampleRate': 44100}});
    await Promise.all([first, second]);
    assert.deepEqual(scope.posted.map(({id, done}) => [id, done ?? null]), [[5, null], [5, null], [5, null], [5, true]]);

    // A speech is stopped while it's synthesized - its blocks stop
    let release = null;
    const gated = workerScope();
    voiceWorker(gated, async function* gatedStream() {
        yield new Float32Array(2);
        await new Promise((resolve) => {
            release = resolve;
        });
    });
    const speaking = gated.listeners.message({'data': {'id': 6, 'text': 'Hello.', 'sampleRate': 44100}});
    await settled();
    assert.deepEqual(gated.posted.map(({id}) => id), [6]);
    await gated.listeners.message({'data': {'id': 7}});
    release();
    await speaking;
    assert.deepEqual(gated.posted.map(({id}) => id), [6]);
});


test('Voice', async () => {
    const window = mockWindow();
    window.AudioContext = MockAudioContext;
    const output = new Output(window);
    const changes = [];
    const voice = new Voice({
        window, output, 'workerURL': 'https://example.com/app/voiceWorker.js', 'onChange': () => changes.push([voice.key, voice.status])
    });
    assert.equal(voice.key, null);
    assert.equal(voice.status, 'idle');
    voice.stop();
    assert.deepEqual(changes, []);

    // Read a text aloud - the output starts and is held, and the speech is synthesized by the worker, which is a module
    // that a small module imports
    voice.speak('album-1', 'An album. Its notes.');
    assert.deepEqual(changes, [['album-1', 'loading']]);
    const {context} = output;
    assert.deepEqual(context.calls, ['resume']);
    assert.deepEqual([...output.holds], ['voice']);
    assert.equal(window.workers.length, 1);
    const [worker] = window.workers;
    assert.deepEqual(worker.options, {'type': 'module'});
    assert.equal(worker.url, 'blob:2');
    assert.deepEqual(window.blobs[1].parts, ['import "https://example.com/app/voiceWorker.js";']);
    assert.deepEqual(window.blobs[1].options, {'type': 'text/javascript'});
    const id = voice.speechCount;
    assert.deepEqual(worker.posted, [{id, 'text': 'An album. Its notes.', 'sampleRate': 44100}]);

    // The speech's blocks play as they're synthesized, one after another, in the output
    context.currentTime = 1;
    worker.listeners.message({'data': {id, 'samples': new Float32Array(4410).fill(0.5)}});
    assert.deepEqual(changes.at(-1), ['album-1', 'playing']);
    worker.listeners.message({'data': {id, 'samples': new Float32Array(4410)}});
    assert.deepEqual(
        context.sources.map((source) => [Math.round(source.startTime * 1000) / 1000, source.connections[0] === output.voice]),
        [[1.05, true], [1.15, true]]
    );
    assert.equal(context.sources[0].buffer.getChannelData(0)[0], 0.5);
    assert.equal(changes.length, 2);

    // The speech is synthesized - it ends when its blocks have played
    worker.listeners.message({'data': {id, 'done': true}});
    assert.equal(voice.status, 'playing');
    context.sources[0].onended();
    assert.equal(voice.status, 'playing');
    context.sources[1].onended();
    assert.deepEqual(changes.at(-1), [null, 'idle']);
    assert.equal(output.holds.size, 0);
    assert.deepEqual(worker.posted.at(-1), {'id': id + 1});

    // Another text is read - the worker is the same worker. The reply of a speech that was stopped isn't played.
    voice.speak('song-2', 'A song.');
    const songId = voice.speechCount;
    voice.speak('song-3', 'Another song.');
    assert.equal(window.workers.length, 1);
    assert.deepEqual(worker.posted.slice(-2), [
        {'id': songId + 1}, {'id': songId + 1, 'text': 'Another song.', 'sampleRate': 44100}
    ]);
    worker.listeners.message({'data': {'id': songId, 'samples': new Float32Array(10)}});
    assert.equal(voice.status, 'loading');
    assert.equal(voice.key, 'song-3');

    // A speech that's stopped stops its blocks - and the next starts now, not after them
    worker.listeners.message({'data': {'id': voice.speechCount, 'samples': new Float32Array(441000)}});
    const [playing] = context.sources.slice(-1);
    voice.speak('song-3', 'Another song.');
    assert.equal(voice.status, 'idle');
    assert.equal(playing.onended, null);
    assert.equal(playing.stopTime, undefined);
    voice.speak('song-4', 'A song.');
    worker.listeners.message({'data': {'id': voice.speechCount, 'samples': new Float32Array(10)}});
    assert.equal(context.sources.at(-1).startTime, 1.05);
    voice.stop();

    // The speech can't be synthesized, or the worker fails
    voice.speak('song-5', 'A song.');
    worker.listeners.message({'data': {'id': voice.speechCount, 'error': 'No model'}});
    assert.equal(voice.status, 'idle');
    voice.speak('song-5', 'A song.');
    worker.listeners.error();
    assert.equal(voice.status, 'idle');
    worker.listeners.message({'data': {'id': voice.speechCount, 'samples': new Float32Array(10)}});
    assert.equal(voice.status, 'idle');

    // A worker that failed is created again when the voice next reads
    assert.equal(worker.terminated, true);
    voice.speak('song-5', 'A song.');
    const [, nextWorker] = window.workers;
    assert.deepEqual(nextWorker.posted, [{'id': voice.speechCount, 'text': 'A song.', 'sampleRate': output.sampleRate}]);
    nextWorker.listeners.error();
    worker.listeners.error();
    assert.equal(voice.worker, null);

    // A speech that's synthesized before it plays - and a voice that has no change function
    voice.speak('song-6', 'A song.');
    worker.listeners.message({'data': {'id': voice.speechCount, 'done': true}});
    assert.equal(voice.status, 'idle');
    const quiet = new Voice({'window': mockWindow(), output, 'workerURL': 'voiceWorker.js'});
    quiet.speak('album-1', 'An album.');
    quiet.stop();
    assert.equal(quiet.status, 'idle');
    await settled();
});
