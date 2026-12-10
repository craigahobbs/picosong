// Licensed under the MIT License
// https://github.com/craigahobbs/picosong/blob/main/LICENSE

import {MockAudioContext, MockOfflineAudioContext} from './audioMock.js';
import {SongAudio, SongPlayback, renderAudio} from '../lib/play.js';
import {renderLength, renderSampleRate} from '../lib/render.js';
import {strict as assert} from 'node:assert';
import test from 'node:test';
import {testSong} from './util.js';


// Wait for the promises that are settled to be handled
function settled() {
    return new Promise((resolve) => {
        setTimeout(resolve, 0);
    });
}


// Create a block of stereo samples - each left sample is the block's number, and each right sample is its negative
function block(length, number) {
    return [new Float32Array(length).fill(number), new Float32Array(length).fill(-number)];
}


// Get the buffer sources that a mock audio context's playback scheduled - each's start time, rounded to milliseconds,
// and its left samples (its buffer is stereo, and its right samples are the left's negatives)
function scheduled(context) {
    return context.sources.map((source) => {
        const {buffer} = source;
        const left = Array.from(buffer.getChannelData(0));
        assert.equal(buffer.numberOfChannels, 2);
        assert.deepEqual(Array.from(buffer.getChannelData(1)), left.map((value) => -value));
        return [Math.round(source.startTime * 1000) / 1000, left];
    });
}


test('SongAudio', () => {
    // An audio's blocks are added as they're rendered
    const audio = new SongAudio(10, 5);
    assert.equal(audio.length, 10);
    assert.equal(audio.sampleRate, 5);
    assert.equal(audio.seconds, 2);
    assert.deepEqual([audio.blocks, audio.frames, audio.done, audio.error], [[], 0, false, null]);
    assert.equal(new SongAudio(44100).sampleRate, renderSampleRate);
    const changes = [];
    const unlisten = audio.listen(() => changes.push(audio.frames));
    audio.add(block(3, 1));
    audio.add(block(2, 2));
    audio.add(block(4, 3));
    assert.equal(audio.frames, 9);
    assert.deepEqual(audio.blocks.map((audioBlock) => audioBlock.start), [0, 3, 5]);
    assert.deepEqual([0, 2, 3, 4, 5, 8].map((frame) => audio.blockIndex(frame)), [0, 0, 1, 1, 2, 2]);
    assert.deepEqual(changes, [3, 5, 9]);

    // The audio is rendered - stopping it does nothing
    audio.add(block(1, 4));
    audio.end();
    assert.deepEqual([audio.done, audio.error], [true, null]);
    audio.stop();
    assert.deepEqual([audio.done, audio.error], [true, null]);
    unlisten();
    audio.add(block(1, 5));
    assert.deepEqual(changes, [3, 5, 9, 10, 10]);

    // An audio that can't be rendered
    const failed = new SongAudio(10, 5);
    failed.end(new Error('No audio'));
    assert.deepEqual([failed.done, failed.error.message], [false, 'No audio']);

    // An audio that's stopped - its rendering is stopped, and it can't be rendered
    const stops = [];
    const stopped = new SongAudio(10, 5);
    stopped.stopRender = () => stops.push('stop');
    stopped.stop();
    stopped.stop();
    assert.deepEqual(stops, ['stop']);
    assert.equal(stopped.error.message, 'The song is not rendered');

    // A rendering that's stopped as it finishes ends after it - the audio is still stopped
    stopped.end();
    assert.deepEqual([stopped.done, stopped.error.message], [false, 'The song is not rendered']);
    const plain = new SongAudio(10, 5);
    plain.stop();
    assert.equal(plain.error.message, 'The song is not rendered');
});


test('renderAudio', async () => {
    // A song's audio is rendered as a stream - a browser that has no audio worklets renders it all at once, and reports
    // the rendering's progress
    const song = testSong('Song');
    song.form = Array.from({'length': 10}, () => ({'section': 'verse'}));
    const progress = [];
    const window = {'OfflineAudioContext': MockOfflineAudioContext};
    const audio = renderAudio(song, {window, 'onProgress': (value) => progress.push(value)});
    assert.equal(audio.length, renderLength(song));
    assert.equal(audio.sampleRate, renderSampleRate);
    await settled();
    assert.equal(audio.done, true);
    assert.deepEqual(
        audio.blocks.map((audioBlock) => audioBlock.channels.map((samples) => samples.length)), [[audio.length, audio.length]]
    );
    assert.equal(progress.length, 3);

    // A song's audio that's stopped isn't rendered
    const longSong = testSong('Long');
    longSong.form = Array.from({'length': 10}, () => ({'section': 'verse'}));
    const stopped = renderAudio(longSong, {'window': {'OfflineAudioContext': MockOfflineAudioContext}});
    stopped.stop();
    await settled();
    assert.deepEqual([stopped.blocks, stopped.done, stopped.error.message], [[], false, 'The song is not rendered']);
    assert.deepEqual(MockOfflineAudioContext.contexts.at(-1).resumes, []);

    // A song's audio that can't be rendered - and the window is the global object
    const failed = renderAudio(song);
    await settled();
    assert.equal(failed.error instanceof TypeError, true);
});


test('SongPlayback', async () => {
    // An audio of 30 seconds, at 10 samples a second - its blocks are 5 seconds
    const audio = new SongAudio(300, 10);
    const context = new MockAudioContext(10);
    const calls = [];
    const playback = new SongPlayback(audio, {
        context,
        'onStart': () => calls.push(['start', playback.time]),
        'onScheduled': () => calls.push(['scheduled', playback.endTime]),
        'onEnded': (error) => calls.push(['ended', error])
    });
    assert.deepEqual([playback.time, playback.started, playback.endTime, playback.ended], [0, false, null, false]);

    // The playback starts when its first block is rendered - it plays a little after now, into the context's destination
    await settled();
    assert.deepEqual(context.sources, []);
    audio.add(block(50, 1));
    assert.deepEqual(scheduled(context), [[0.05, Array(50).fill(1)]]);
    assert.deepEqual(context.sources[0].connections, [context.destination]);
    assert.equal(context.buffers[0].sampleRate, 10);
    assert.deepEqual(calls, [['start', 0]]);
    assert.equal(playback.started, true);
    context.currentTime = 1.05;
    assert.equal(playback.time, 1);

    // The blocks are scheduled as they're rendered, until they're 10 seconds ahead - the time is no later than what's
    // scheduled
    for (const number of [2, 3, 4, 5]) {
        audio.add(block(50, number));
    }
    assert.deepEqual(scheduled(context).map(([startTime]) => startTime), [0.05, 5.05, 10.05]);
    context.currentTime = 40;
    assert.equal(playback.time, 15);

    // A block ends - the blocks that are now within 10 seconds are scheduled. A block that's late plays as soon as it
    // can, and the playback's time waits for it.
    context.currentTime = 6;
    context.sources[0].onended();
    assert.deepEqual(scheduled(context).map(([startTime]) => startTime), [0.05, 5.05, 10.05, 15.05]);
    context.currentTime = 30;
    context.sources[1].onended();
    assert.deepEqual(scheduled(context).map(([startTime]) => startTime), [0.05, 5.05, 10.05, 15.05, 30.05]);
    context.currentTime = 31.05;
    assert.equal(playback.time, 21);
    audio.add(block(50, 6));
    assert.deepEqual(scheduled(context).map(([startTime]) => startTime), [0.05, 5.05, 10.05, 15.05, 30.05, 35.05]);

    // The last block is scheduled - the playback's end is known, and it ends when its blocks have played
    assert.deepEqual(calls.slice(1), [['scheduled', 40.05]]);
    audio.end();
    for (const source of context.sources.slice(2)) {
        source.onended();
    }
    assert.deepEqual(calls.slice(1), [['scheduled', 40.05], ['ended', null]]);
    assert.equal(playback.ended, true);
    context.currentTime = 41;
    assert.equal(playback.time, 30);
});


test('SongPlayback, from a time', async () => {
    // A playback from a time plays from its sample - into a destination, at a time
    const audio = new SongAudio(20, 10);
    audio.add(block(10, 1));
    audio.add(block(10, 2));
    audio.end();
    const context = new MockAudioContext(10);
    context.currentTime = 15;
    const destination = context.createGain();
    const ends = [];
    const playback = new SongPlayback(audio, {context, destination, 'offset': 0.75, 'when': 20});
    assert.equal(playback.time, 0.8);
    await settled();
    assert.deepEqual(scheduled(context), [[20, [1, 1]], [20.2, Array(10).fill(2)]]);
    assert.deepEqual(context.sources.map((source) => source.connections), [[destination], [destination]]);
    assert.equal(playback.endTime, 21.2);
    assert.equal(playback.time, 0.8);
    context.currentTime = 20.5;
    assert.equal(Math.round(playback.time * 1000) / 1000, 1.3);

    // The playback is stopped - its blocks are stopped, and it doesn't end
    playback.stop();
    playback.stop();
    assert.deepEqual(context.sources.map((source) => [source.stopTime, source.onended]), [[undefined, null], [undefined, null]]);
    audio.changed();
    assert.equal(playback.ended, false);

    // A playback from the end (or beyond it) ends at once
    const atEnd = new SongPlayback(audio, {context, 'offset': 5, 'onEnded': (error) => ends.push(error)});
    await settled();
    assert.deepEqual([atEnd.time, atEnd.endTime, ends], [2, 20.5, [null]]);

    // A playback from before the start plays from the start - and a playback that's scheduled far ahead schedules its
    // first seconds (its second block can't wait for its first block to end - it would be late)
    const before = new SongPlayback(audio, {context, 'offset': -1, 'when': 100});
    await settled();
    assert.equal(before.time, 0);
    assert.deepEqual(scheduled(context).slice(-2), [[100, Array(10).fill(1)], [101, Array(10).fill(2)]]);
    assert.equal(before.endTime, 102);

    // A long audio that's scheduled far ahead has no more than its first seconds scheduled
    const long = new SongAudio(300, 10);
    for (let ixBlock = 0; ixBlock < 30; ixBlock++) {
        long.add(block(10, ixBlock));
    }
    long.end();
    const count = context.sources.length;
    const ahead = new SongPlayback(long, {context, 'when': 200});
    await settled();
    assert.deepEqual(scheduled(context).slice(count).map(([time]) => time), [200, 201, 202, 203, 204, 205, 206, 207, 208, 209]);
    assert.equal(ahead.endTime, null);
});


test('SongPlayback, audio that is not all rendered', () => {
    // Audio whose rendering ends early - the playback ends when what's rendered has played
    const audio = new SongAudio(20, 10);
    const context = new MockAudioContext(10);
    const ends = [];
    const playback = new SongPlayback(audio, {context, 'onEnded': (error) => ends.push(error)});
    audio.add(block(10, 1));
    audio.end();
    assert.equal(playback.endTime, 1.05);
    context.sources[0].onended();
    assert.deepEqual(ends, [null]);

    // Audio that can't be rendered ends the playback with its error - a playback that has no functions
    const failed = new SongAudio(20, 10);
    const failedEnds = [];
    const failedPlayback = new SongPlayback(failed, {context, 'onEnded': (error) => failedEnds.push(error.message)});
    failed.add(block(10, 1));
    failed.end(new Error('No audio'));
    assert.deepEqual(failedEnds, ['No audio']);
    assert.equal(failedPlayback.ended, true);
    assert.equal(context.sources.at(-1).onended, null);
    const quiet = new SongPlayback(new SongAudio(10, 10), {context});
    quiet.audio.add(block(10, 1));
    quiet.audio.end();
    context.sources.at(-1).onended();
    assert.equal(quiet.ended, true);
    const quietFailed = new SongPlayback(new SongAudio(10, 10), {context});
    quietFailed.audio.end(new Error('No audio'));
    assert.equal(quietFailed.ended, true);
});
