// Licensed under the MIT License
// https://github.com/craigahobbs/plunk/blob/main/LICENSE

import {Output, isAppleMobile} from '../../static/app/output.js';
import {MockAudioContext} from '../lib/audioMock.js';
import {strict as assert} from 'node:assert';
import {mockWindow} from './windowMock.js';
import test from 'node:test';


// Wait for the promises that are settled to be handled
function settled() {
    return new Promise((resolve) => {
        setTimeout(resolve, 0);
    });
}


// Create a mock window for an output - it records the audio "contexts" that are created
function outputWindow(navigator = {}) {
    const window = mockWindow();
    Object.assign(window.navigator, navigator);
    window.contexts = [];
    window.AudioContext = class extends MockAudioContext {
        constructor(options) {
            super(options);
            window.contexts.push(this);
        }
    };
    return window;
}


test('isAppleMobile', () => {
    assert.equal(isAppleMobile({'navigator': {'userAgent': 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X)'}}), true);
    assert.equal(isAppleMobile({'navigator': {'userAgent': 'Mozilla/5.0 (Macintosh)', 'platform': 'MacIntel', 'maxTouchPoints': 5}}), true);
    const mac = {'userAgent': 'Mozilla/5.0 (Macintosh)', 'platform': 'MacIntel', 'maxTouchPoints': 0};
    assert.equal(isAppleMobile({'navigator': mac}), false);
    assert.equal(isAppleMobile({'navigator': {}}), false);
});


test('Output', async () => {
    const window = outputWindow();
    const output = new Output(window);
    assert.equal(output.sampleRate, 44100);
    assert.deepEqual([output.context, output.main, output.music], [null, null, null]);

    // The output is let go, and the music is ducked, before it's started
    output.release('music');
    output.duck(true);
    assert.equal(window.contexts.length, 0);

    // Hold the output - its audio context, at a song's sample rate, plays, and its media element loops silence
    output.hold('music');
    assert.equal(window.contexts.length, 1);
    const [context] = window.contexts;
    assert.deepEqual(context.options, {'latencyHint': 'playback', 'sampleRate': 44100});
    assert.deepEqual(context.calls, ['resume']);
    assert.deepEqual(output.music.connections, [output.main]);
    assert.deepEqual(output.main.connections, [context.destination]);
    assert.equal(output.music.gain.value, 0.2);

    // The voice is louder, and limited
    assert.equal(output.voice.gain.value, 2);
    const [limiter] = output.voice.connections;
    assert.deepEqual(limiter.connections, [output.main]);
    assert.equal(limiter.threshold.value, -3);
    const {element} = output;
    assert.equal(element.loop, true);
    assert.equal(element.src, 'blob:1');
    assert.equal(window.blobs[0].options.type, 'audio/wav');
    assert.equal(window.blobs[0].parts[0].length, 44 + 2 * 6 * 8000);
    assert.deepEqual(element.calls, ['play']);

    // Hold it again - it's the same output
    output.hold('voice');
    assert.equal(window.contexts.length, 1);
    assert.deepEqual(context.calls, ['resume', 'resume']);
    assert.deepEqual(element.calls, ['play', 'play']);

    // The music plays under a voice
    context.currentTime = 2;
    output.duck(false);
    assert.deepEqual(output.music.gain.events, [['target', 1, 2, 0.1]]);

    // The output plays while something holds it - when nothing does, it's paused
    output.release('music');
    assert.deepEqual(element.calls, ['play', 'play']);
    output.release('voice');
    assert.deepEqual(element.calls, ['play', 'play', 'pause']);
    assert.deepEqual(context.calls, ['resume', 'resume', 'suspend']);

    // The browser interrupts the audio context - it's resumed while the output is held
    context.changeState('interrupted');
    assert.deepEqual(context.calls.slice(3), []);
    output.holds.add('music');
    context.changeState('interrupted');
    assert.deepEqual(context.calls.slice(3), ['resume']);
    context.changeState('closed');
    assert.deepEqual(context.calls.slice(3), ['resume']);

    // The browser closed the audio context - the output is created again
    output.hold('music');
    assert.equal(window.contexts.length, 2);
    assert.equal(context.onstatechange, null);
    assert.deepEqual(context.calls.slice(3), ['resume', 'close']);
    assert.deepEqual(window.revoked, ['blob:1']);
    assert.notEqual(output.element, element);
    assert.equal(output.music.gain.value, 1);

    // ... or interrupted it, or ended the media element
    window.contexts[1].state = 'interrupted';
    output.hold('music');
    assert.equal(window.contexts.length, 3);
    output.element.ended = true;
    output.hold('music');
    assert.equal(window.contexts.length, 4);

    // A browser that doesn't let the media element play still plays the audio context
    const refused = new Output(outputWindow());
    refused.hold('music');
    refused.element.playError = new Error('Not allowed');
    refused.hold('music');
    await settled();
    assert.deepEqual(refused.context.calls, ['resume', 'resume']);
});


test('Output, an iPhone', () => {
    // An iPhone plays the audio context's output through the media element, in the audio session's playback mode
    const audioSession = {'type': 'auto'};
    const window = outputWindow({'userAgent': 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X)', audioSession});
    const output = new Output(window);
    output.hold('music');
    assert.equal(audioSession.type, 'playback');
    const [context] = window.contexts;
    const [destination] = context.nodes.filter((node) => node.kind === 'mediaStreamDestination');
    assert.deepEqual(output.main.connections, [destination]);
    assert.equal(output.element.srcObject, destination.stream);
    assert.equal(output.element.src, '');
    assert.equal(output.element.loop, false);
    assert.deepEqual(window.blobs, []);

    // The stream that the media element plays ended - the output is created again
    destination.stream.track.readyState = 'ended';
    output.hold('music');
    assert.equal(window.contexts.length, 2);
    assert.deepEqual(window.revoked, []);
});
