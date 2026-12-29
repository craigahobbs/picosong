// Licensed under the MIT License
// https://github.com/craigahobbs/picosong/blob/main/LICENSE

import {MockOfflineAudioContext, mockStreamWindow} from './audioMock.js';
import {renderLength, renderSampleRate, renderSeconds, renderSong, renderStream} from '../lib/render.js';
import test, {mock} from 'node:test';
import {strict as assert} from 'node:assert';
import {instrumentGet} from '../lib/instruments/index.js';
import {renderTapName} from '../lib/renderTap.js';
import {songSteps} from '../lib/steps.js';
import {synthTail} from '../lib/synth.js';
import {testSong} from './util.js';


// Get the times at which a mock audio context's tones start, in order, rounded to milliseconds
function toneStarts(context) {
    return [...new Set(context.tones.map((tone) => Math.round(tone.start * 1000) / 1000))].sort((time1, time2) => time1 - time2);
}


// Is a promise pending, once the tasks that are ready have run?
async function isPending(promise) {
    const pending = Symbol('pending');
    return await Promise.race([promise, new Promise((resolve) => {
        setTimeout(resolve, 0, pending);
    })]) === pending;
}


test('renderSeconds', () => {
    // A song of four one-second steps - with a little silence before it, and until its last sounds end
    const song = testSong('Song');
    assert.equal(renderSampleRate, 44100);
    assert.equal(renderSeconds(song), 0.05 + 4 + (synthTail + 0.05));
    assert.equal(renderLength(song), Math.ceil(renderSeconds(song) * 44100));
});


test('renderSong', async () => {
    // A song of four one-second steps - it's rendered with a little silence before it, and until its last sounds end. Its
    // first part is two seconds, so that its first block is rendered soon.
    const song = testSong('Song');
    const channels = await renderSong(song, {'OfflineAudioContext': MockOfflineAudioContext});
    const context = MockOfflineAudioContext.contexts.at(-1);
    assert.equal(context.numberOfChannels, 2);
    assert.equal(context.sampleRate, 44100);
    assert.equal(context.length, renderLength(song));
    assert.deepEqual(channels.map((samples) => samples.length), [context.length, context.length]);
    assert.deepEqual(channels.map((samples) => samples[0]), [0.5, 1.5]);
    assert.deepEqual(context.suspends.map(([suspendTime]) => suspendTime), [2]);
    assert.deepEqual(context.resumes, [2]);
    assert.deepEqual(toneStarts(context), [0.05, 1.05, 2.05, 3.05]);
    assert.equal(context.shapers.some((node) => node.connections.includes(context.destination)), true);

    // The notes are held for their steps - the held note is two seconds long, from the song's first step
    const noteStops = context.sources.filter((source) => source.startTime === 0.05).map((source) => source.stopTime);
    assert.equal(noteStops.length > 0, true);
    assert.equal(noteStops.some((stopTime) => stopTime > 2.05), true);
});


test('renderSong, parts', async () => {
    // A longer song is scheduled a part at a time, each a second before it starts - the first part is short, and the others
    // end at the parts' times. The rendering reports its progress.
    const song = testSong('Song');
    song.form = Array.from({'length': 10}, () => ({'section': 'verse'}));
    const seconds = 0.05 + 20 + (synthTail + 0.05);
    const progress = [];
    const scheduled = [];
    const [samples] = await renderSong(song, {'OfflineAudioContext': class extends MockOfflineAudioContext {
        resume() {
            super.resume();
            scheduled.push(toneStarts(this).at(-1));
        }
    }}, (fraction) => progress.push(fraction));
    const context = MockOfflineAudioContext.contexts.at(-1);
    assert.equal(Math.abs(samples.length - seconds * 44100) <= 1, true);
    assert.deepEqual(context.suspends.map(([suspendTime]) => suspendTime), [2, 8, 16]);
    assert.deepEqual(context.resumes, [2, 8, 16]);
    assert.deepEqual(progress, [2 / seconds, 8 / seconds, 16 / seconds]);
    assert.deepEqual(scheduled, [8.05, 16.05, 19.05]);
    assert.deepEqual(toneStarts(context), Array.from({'length': 20}, (unused, ixStep) => Math.round((0.05 + ixStep) * 1000) / 1000));

    // The rendering's progress isn't reported
    await renderSong(song, {'OfflineAudioContext': MockOfflineAudioContext});
    assert.deepEqual(MockOfflineAudioContext.contexts.at(-1).resumes, [2, 8, 16]);
});


test('renderSong, no suspend', async () => {
    // A context that can't be suspended (Firefox's offline context) has all of the song's parts scheduled before it's
    // rendered. The rendering reports its progress as they're scheduled.
    class NoSuspendContext extends MockOfflineAudioContext {
        suspend = undefined;
    }
    const song = testSong('Song');
    song.form = Array.from({'length': 10}, () => ({'section': 'verse'}));
    const seconds = 0.05 + 20 + (synthTail + 0.05);
    const progress = [];
    const [samples] = await renderSong(song, {'OfflineAudioContext': NoSuspendContext}, (fraction) => progress.push(fraction));
    const context = MockOfflineAudioContext.contexts.at(-1);
    assert.equal(Math.abs(samples.length - seconds * 44100) <= 1, true);
    assert.deepEqual(context.resumes, []);
    assert.deepEqual(progress, [2 / seconds, 8 / seconds, 16 / seconds]);
    assert.deepEqual(toneStarts(context), Array.from({'length': 20}, (unused, ixStep) => Math.round((0.05 + ixStep) * 1000) / 1000));

    // The rendering's progress isn't reported
    await renderSong(song, {'OfflineAudioContext': NoSuspendContext});
    assert.equal(toneStarts(MockOfflineAudioContext.contexts.at(-1)).length, 20);

    // A song that's stopped is rendered no more - no more parts are scheduled
    const window = mockStreamWindow([1000]);
    window.OfflineAudioContext = class extends window.OfflineAudioContext {
        suspend = undefined;
    };
    const render = renderStream(song, window, mock.fn());
    render.stop();
    assert.equal(await isPending(render.promise), true);
    assert.deepEqual(toneStarts(MockOfflineAudioContext.contexts.at(-1)), []);
});


test('renderSong, strummed chords', async () => {
    // A strummed chord's notes start one after another
    const song = testSong('Song');
    song.voices = {'guitar': {'instrument': 'acousticGuitar', 'volume': 1}};
    song.drums = {};
    song.sections.verse = {
        'chords': [[{'root': 'C', 'quality': 'major'}]],
        'parts': {'guitar': {'low': 'C3', 'bars': [[[['chord']], [[]]]]}},
        'drums': {}
    };
    song.form = [{'section': 'verse'}];
    await renderSong(song, {'OfflineAudioContext': MockOfflineAudioContext});
    assert.deepEqual(toneStarts(MockOfflineAudioContext.contexts.at(-1)), [0.05, 0.062, 0.074]);
});


test('renderSong, a string instrument\'s chords', async () => {
    // A string instrument's voice's notes that start together are fingered together - each on a string of its own (a
    // note's buffer is its string's) - and a new note on a string stops the string's note before it
    const song = testSong('Song');
    song.voices = {'guitar': {'instrument': 'electricGuitarModel', 'volume': 1}};
    song.drums = {};
    song.sections.verse = {
        'chords': [[{'root': 'A', 'quality': 'minor'}]],
        'parts': {'guitar': {'low': 'A2', 'bars': [[[['root', 'third']], [['fifth']], [[]], [[]]]]}},
        'drums': {}
    };
    song.form = [{'section': 'verse'}];
    await renderSong(song, {'OfflineAudioContext': MockOfflineAudioContext});
    const context = MockOfflineAudioContext.contexts.at(-1);
    // (the reverb's impulse, and A2 and C3 together - A2 on the low E string, C3 on the A string - then E3 alone)
    assert.equal(context.buffers.length, 4);
    const instrument = instrumentGet('electricGuitarModel');
    const dynamic = instrument.dynamic(songSteps(song)[0][0].volume);
    const onString = (note, string) => Array.from(
        instrument.samples(note, dynamic, context.sampleRate, {'seconds': 0.01, string}).slice(0, 200)
    );
    assert.deepEqual(Array.from(context.buffers[1].getChannelData(0).slice(0, 200)), onString(45, 5));
    assert.deepEqual(Array.from(context.buffers[2].getChannelData(0).slice(0, 200)), onString(48, 4));
    // (no note's string is played again, so none is stopped)
    const isStop = ([, value, , timeConstant]) => value === 0 && timeConstant === 0.015;
    const stopped = context.gains.filter((gain) => gain.gain.events.some(isStop));
    assert.equal(stopped.length, 0);
});


test('renderSong, the page responds', async () => {
    // A window that has message channels has its turn after each note that's synthesized - a strummed chord's measured
    // notes, here, each a note of its own, and its repeated chord's notes, which aren't synthesized again
    const song = testSong('Song');
    song.voices = {'guitar': {'instrument': 'acousticGuitar', 'volume': 1}};
    song.drums = {};
    song.sections.verse = {
        'chords': [[{'root': 'C', 'quality': 'major'}]],
        'parts': {'guitar': {'low': 'C3', 'bars': [[[['chord']], [['chord']]]]}},
        'drums': {}
    };
    song.form = [{'section': 'verse'}];
    const messages = [];
    class MockMessageChannel {
        constructor() {
            this.port1 = {'onmessage': null, 'close': () => messages.push('close')};
            this.port2 = {'postMessage': (message) => {
                messages.push(message);
                setTimeout(() => this.port1.onmessage({'data': message}), 0);
            }};
        }
    }
    await renderSong(song, {'OfflineAudioContext': MockOfflineAudioContext, 'MessageChannel': MockMessageChannel});
    const context = MockOfflineAudioContext.contexts.at(-1);
    assert.deepEqual(messages, [null, 'close', null, 'close', null, 'close']);

    // The page's turns don't change what's scheduled
    await renderSong(song, {'OfflineAudioContext': MockOfflineAudioContext});
    assert.deepEqual(context.tones, MockOfflineAudioContext.contexts.at(-1).tones);
    assert.deepEqual(toneStarts(context), [0.05, 0.062, 0.074, 1.05, 1.062, 1.074]);
});


test('renderStream', async () => {
    // The song's samples are taken from its rendering by the render tap, which is the synthesizer's destination - and
    // the rendering's samples that the tap didn't post are the last block
    const song = testSong('Song');
    const length = renderLength(song);
    const window = mockStreamWindow([1000, 2000]);
    const blocks = [];
    const progress = [];
    const render = renderStream(song, window, (samples) => blocks.push(samples), (fraction) => progress.push(fraction));
    assert.equal(typeof render.stop, 'function');
    await render.promise;
    assert.deepEqual(window.modules, [new URL('../lib/renderTap.js', import.meta.url).href]);
    const [tap] = window.taps;
    assert.equal(tap.name, renderTapName);
    assert.deepEqual(tap.options, {
        'numberOfInputs': 1, 'numberOfOutputs': 1, 'outputChannelCount': [2], 'channelCount': 2, 'channelCountMode': 'explicit'
    });
    assert.deepEqual(tap.connections, [tap.context.destination]);
    assert.equal(tap.context.nodes.some((node) => node.connections.includes(tap)), true);
    assert.deepEqual(
        blocks.map((block) => block.map((samples) => samples.length)), [[1000, 1000], [2000, 2000], [length - 3000, length - 3000]]
    );
    assert.deepEqual(blocks.map((block) => block.map((samples) => samples[0])), [[1, 1], [2, 2], [0.5, 1.5]]);
    assert.deepEqual(progress, [2 / renderSeconds(song)]);

    // The last block that the tap posts runs past the song's end - and the blocks that it posts after the song is
    // rendered are the last block's
    const pastBlocks = [];
    const pastWindow = mockStreamWindow([length - 10, 20, 30]);
    await renderStream(song, pastWindow, (samples) => pastBlocks.push(samples)).promise;
    assert.deepEqual(pastBlocks.map((block) => block.map((samples) => samples.length)), [[length - 10, length - 10], [10, 10]]);
    pastWindow.taps[0].port.onmessage({'data': new Float32Array(5)});
    assert.equal(pastBlocks.length, 2);

    // The tap posts all of the song
    const wholeBlocks = [];
    await renderStream(song, mockStreamWindow([length]), (samples) => wholeBlocks.push(samples)).promise;
    assert.deepEqual(wholeBlocks.map((block) => block[0].length), [length]);
});


test('renderStream, stopped', async () => {
    // A song that's stopped is rendered no more - at its part's end, no more parts are scheduled. The blocks that come
    // after it's stopped aren't the song's.
    const song = testSong('Song');
    song.form = Array.from({'length': 10}, () => ({'section': 'verse'}));
    const onBlock = mock.fn();
    const window = mockStreamWindow([1000]);
    const render = renderStream(song, window, onBlock);
    render.stop();
    assert.equal(await isPending(render.promise), true);
    const [context] = window.taps.map((tap) => tap.context);
    assert.deepEqual(context.resumes, []);
    window.taps[0].port.onmessage({'data': new Float32Array(10)});
    assert.equal(onBlock.mock.callCount(), 0);

    // A song shorter than its first part that's stopped is rendered - its blocks aren't
    const shortSong = testSong('Short');
    shortSong.bpm = 120;
    shortSong.form = [{'section': 'verse'}];
    const onShortBlock = mock.fn();
    const short = renderStream(shortSong, mockStreamWindow([10]), onShortBlock);
    short.stop();
    await short.promise;
    assert.equal(onShortBlock.mock.callCount(), 0);
});


test('renderStream, no audio worklets', async () => {
    // A browser that has no audio worklets, or whose worklet can't be added, renders a song all at once - one block
    const song = testSong('Song');
    const length = renderLength(song);
    for (const window of [
        {'OfflineAudioContext': MockOfflineAudioContext, 'AudioWorkletNode': class {}},
        {...mockStreamWindow([1000]), 'AudioWorkletNode': undefined},
        mockStreamWindow([1000], {'addModule': () => Promise.reject(new Error('Not allowed'))})
    ]) {
        const blocks = [];
        await renderStream(song, window, (samples) => blocks.push(samples)).promise;
        assert.deepEqual(blocks.map((block) => block[0].length), [length]);
        assert.deepEqual(blocks[0].map((samples) => samples[0]), [0.5, 1.5]);
    }

    // A song that can't be rendered
    const failed = renderStream(song, {'OfflineAudioContext': class {
        constructor() {
            throw new Error('No audio');
        }
    }}, mock.fn());
    await assert.rejects(failed.promise, {'message': 'No audio'});
});
