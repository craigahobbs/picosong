// Licensed under the MIT License
// https://github.com/craigahobbs/plunk/blob/main/LICENSE

import {renderSampleRate, renderSong, renderWav} from '../lib/render.js';
import {MockOfflineAudioContext} from './audioMock.js';
import {strict as assert} from 'node:assert';
import {synthTail} from '../lib/synth.js';
import test from 'node:test';
import {testSong} from './util.js';


// Get the times at which a mock audio context's tones start, in order, rounded to milliseconds
function toneStarts(context) {
    return [...new Set(context.tones.map((tone) => Math.round(tone.start * 1000) / 1000))].sort((time1, time2) => time1 - time2);
}


test('renderSong', async () => {
    // A song of four one-second steps - it's rendered with a little silence before it, and until its last sounds end
    assert.equal(renderSampleRate, 44100);
    const song = testSong('Song');
    const samples = await renderSong(song, MockOfflineAudioContext);
    const context = MockOfflineAudioContext.contexts.at(-1);
    assert.equal(context.numberOfChannels, 1);
    assert.equal(context.sampleRate, 44100);
    assert.equal(Math.abs(context.length - 4.9 * 44100) <= 1, true);
    assert.equal(samples.length, context.length);
    assert.equal(samples[0], 0.5);
    assert.deepEqual(context.suspends, []);
    assert.deepEqual(toneStarts(context), [0.05, 1.05, 2.05, 3.05]);

    // The notes are held for their steps - the held note is two seconds long, from the song's first step
    const noteStops = context.oscillators.filter((oscillator) => oscillator.startTime === 0.05).map((oscillator) => oscillator.stopTime);
    assert.equal(noteStops.length > 0, true);
    assert.equal(noteStops.some((stopTime) => stopTime > 2.05), true);
});


test('renderSong, parts', async () => {
    // A longer song is scheduled a part at a time, each a second before it starts - the rendering reports its progress
    const song = testSong('Song');
    song.form = Array.from({'length': 10}, () => ({'section': 'verse'}));
    const seconds = 0.05 + 20 + (synthTail + 0.05);
    const progress = [];
    const scheduled = [];
    const samples = await renderSong(song, class extends MockOfflineAudioContext {
        resume() {
            super.resume();
            scheduled.push(toneStarts(this).at(-1));
        }
    }, (fraction) => progress.push(fraction));
    const context = MockOfflineAudioContext.contexts.at(-1);
    assert.equal(Math.abs(samples.length - seconds * 44100) <= 1, true);
    assert.deepEqual(context.suspends.map(([suspendTime]) => suspendTime), [8, 16]);
    assert.deepEqual(context.resumes, [8, 16]);
    assert.deepEqual(progress, [8 / seconds, 16 / seconds]);
    assert.deepEqual(scheduled, [16.05, 19.05]);
    assert.deepEqual(toneStarts(context), Array.from({'length': 20}, (unused, ixStep) => Math.round((0.05 + ixStep) * 1000) / 1000));

    // The rendering's progress isn't reported
    await renderSong(song, MockOfflineAudioContext);
    assert.deepEqual(MockOfflineAudioContext.contexts.at(-1).resumes, [8, 16]);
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
    await renderSong(song, MockOfflineAudioContext);
    assert.deepEqual(toneStarts(MockOfflineAudioContext.contexts.at(-1)), [0.05, 0.062, 0.074]);
});


test('renderWav', () => {
    const wav = renderWav(new Float32Array([0, 0.5, -1, 2]));
    const view = new DataView(wav.buffer);
    assert.equal(wav.length, 44 + 8);
    assert.equal(new TextDecoder().decode(wav.subarray(0, 4)), 'RIFF');
    assert.equal(view.getUint16(22, true), 1);
    assert.equal(view.getUint32(24, true), 44100);
    assert.deepEqual([0, 1, 2, 3].map((ixSample) => view.getInt16(44 + 2 * ixSample, true)), [0, 16384, -32767, 32767]);
    assert.equal(new DataView(renderWav(new Float32Array(1), 8000).buffer).getUint32(24, true), 8000);
});
