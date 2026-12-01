// Licensed under the MIT License
// https://github.com/craigahobbs/plunk/blob/main/LICENSE

import {voiceMessage, voiceWorker} from '../lib/voiceWorker.js';
import {Voice} from '../lib/voice.js';
import {strict as assert} from 'node:assert';
import {mockWindow} from './windowMock.js';
import test from 'node:test';


test('voiceMessage', async () => {
    // The speech of a text is a WAV file's bytes
    const calls = [];
    const synthesize = (text, options) => {
        calls.push([text, options]);
        return Promise.resolve({'samples': new Float32Array([0, 0.5]), 'sampleRate': 24000});
    };
    const reply = await voiceMessage({'id': 1, 'text': 'Hello.', 'voice': null}, synthesize);
    assert.deepEqual(Object.keys(reply), ['id', 'wav']);
    assert.equal(reply.id, 1);
    assert.equal(reply.wav.length, 48);
    assert.equal(new DataView(reply.wav.buffer).getUint32(24, true), 24000);
    await voiceMessage({'id': 2, 'text': 'Hello.', 'voice': 'female'}, synthesize);
    assert.deepEqual(calls, [['Hello.', {}], ['Hello.', {'voice': 'female'}]]);

    // The speech can't be synthesized
    const failed = await voiceMessage({'id': 3, 'text': 'Hello.', 'voice': null}, () => Promise.reject(new Error('No model')));
    assert.deepEqual(failed, {'id': 3, 'error': 'No model'});
});


test('voiceWorker', async () => {
    // The worker replies to each message - a speech's bytes are transferred
    const scope = {'listeners': {}, 'posted': []};
    scope.addEventListener = (eventType, listener) => {
        scope.listeners[eventType] = listener;
    };
    scope.postMessage = (reply, transfer) => scope.posted.push([reply, transfer]);
    let failure = null;
    const speech = {'samples': new Float32Array(2), 'sampleRate': 24000};
    voiceWorker(scope, () => (failure !== null ? Promise.reject(failure) : Promise.resolve(speech)));
    await scope.listeners.message({'data': {'id': 1, 'text': 'Hello.', 'voice': null}});
    failure = new Error('No model');
    await scope.listeners.message({'data': {'id': 2, 'text': 'Hello.', 'voice': null}});
    assert.equal(scope.posted.length, 2);
    assert.equal(scope.posted[0][0].id, 1);
    assert.deepEqual(scope.posted[0][1], [scope.posted[0][0].wav.buffer]);
    assert.deepEqual(scope.posted[1], [{'id': 2, 'error': 'No model'}, []]);
});


test('Voice', async () => {
    const window = mockWindow();
    const changes = [];
    const voice = new Voice({
        window, 'workerURL': 'https://example.com/lib/voiceWorker.js', 'onChange': () => changes.push([voice.key, voice.status])
    });
    assert.equal(voice.key, null);
    assert.equal(voice.status, 'idle');
    voice.stop();
    assert.deepEqual(changes, []);

    // Read a text aloud - its speech is synthesized by the worker, which is a module that a small module imports
    voice.speak('album-1', 'An album. Its notes.');
    assert.deepEqual(changes, [['album-1', 'loading']]);
    assert.equal(window.workers.length, 1);
    const [worker] = window.workers;
    assert.deepEqual(worker.options, {'type': 'module'});
    assert.equal(worker.url, 'blob:1');
    assert.deepEqual(window.blobs[0].parts, ['import "https://example.com/lib/voiceWorker.js";']);
    assert.deepEqual(window.blobs[0].options, {'type': 'text/javascript'});
    assert.deepEqual(worker.posted, [{'id': 1, 'text': 'An album. Its notes.', 'voice': null}]);

    // The speech is synthesized - it's played
    const wav = new Uint8Array(4);
    worker.listeners.message({'data': {'id': 1, wav}});
    assert.deepEqual(changes.at(-1), ['album-1', 'playing']);
    assert.equal(voice.audio.src, 'blob:2');
    assert.deepEqual(window.blobs[1].parts, [wav]);
    assert.deepEqual(voice.audio.calls, ['play']);

    // The speech ends
    voice.audio.listeners.ended();
    assert.deepEqual(changes.at(-1), [null, 'idle']);
    assert.deepEqual(window.revoked, ['blob:2']);
    assert.deepEqual(voice.audio.calls, ['play', 'pause']);

    // Another text is read - the worker is the same worker. The reply of a speech that was stopped isn't played.
    voice.speak('song-2', 'A song.');
    voice.speak('song-3', 'Another song.');
    assert.equal(window.workers.length, 1);
    assert.deepEqual(worker.posted.slice(1), [
        {'id': 3, 'text': 'A song.', 'voice': null}, {'id': 5, 'text': 'Another song.', 'voice': null}
    ]);
    worker.listeners.message({'data': {'id': 3, wav}});
    assert.equal(voice.status, 'loading');
    assert.equal(voice.key, 'song-3');

    // Reading the text that's being read stops it
    voice.speak('song-3', 'Another song.');
    assert.equal(voice.status, 'idle');
    assert.equal(worker.posted.length, 3);

    // The speech can't be synthesized, the worker fails, or the audio can't be played
    voice.speak('song-4', 'A song.');
    worker.listeners.message({'data': {'id': voice.speechCount, 'error': 'No model'}});
    assert.equal(voice.status, 'idle');
    voice.speak('song-4', 'A song.');
    worker.listeners.error();
    assert.equal(voice.status, 'idle');
    voice.speak('song-4', 'A song.');
    voice.audio.playError = new Error('Not allowed');
    worker.listeners.message({'data': {'id': voice.speechCount, wav}});
    assert.equal(voice.status, 'playing');
    await Promise.resolve();
    await Promise.resolve();
    assert.equal(voice.status, 'idle');

    // A voice that has no change function
    const quiet = new Voice({'window': mockWindow(), 'workerURL': 'voiceWorker.js'});
    quiet.speak('album-1', 'An album.');
    quiet.stop();
    assert.equal(quiet.status, 'idle');
});
