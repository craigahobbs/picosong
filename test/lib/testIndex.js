// Licensed under the MIT License
// https://github.com/craigahobbs/picosong/blob/main/LICENSE

import {MockAudioContext, MockOfflineAudioContext, mockStreamWindow} from './audioMock.js';
import {
    SongAudio, SongPlayback, albumMarkdownString, drums, findSongMarkdown, instruments, load, parseSongMarkdown, play, render,
    renderAudio, renderLength, renderSeconds, sampleRate, skill, skillURL, songMarkdownString, songPlayability, songSeconds,
    songTypes, stream, toWav, validateAlbum, validateSong
} from '../../lib/index.js';
import {strict as assert} from 'node:assert';
import test from 'node:test';
import {testSong} from './util.js';


// Wait for the promises that are settled to be handled
function settled() {
    return new Promise((resolve) => {
        setTimeout(resolve, 0);
    });
}


// Wait until a condition is true - a rendering has its page's turns (the global object has message channels), each a
// task of its own
async function settledUntil(condition) {
    while (!condition()) {
        await settled();
    }
}


// Give the global object Web Audio's classes - and take them away again
function webAudio(classes) {
    Object.assign(globalThis, classes);
}
function noWebAudio() {
    for (const className of ['AudioContext', 'OfflineAudioContext', 'AudioWorkletNode']) {
        delete globalThis[className];
    }
}


// The audio contexts that are created
const contexts = [];
class MockLiveContext extends MockAudioContext {
    constructor(options) {
        super(options);
        contexts.push(this);
    }
}


test('library exports', () => {
    assert.equal(sampleRate, 44100);
    assert.equal(typeof SongAudio, 'function');
    assert.equal(typeof SongPlayback, 'function');
    assert.equal(typeof renderAudio, 'function');
    assert.equal(typeof load, 'function');
    const song = testSong('Song');
    assert.deepEqual(validateSong(song), []);
    assert.deepEqual(validateAlbum({'title': 'Album', 'notes': '', 'songs': [song]}), []);
    assert.equal(songSeconds(song), 4);
    assert.equal(renderLength(song), Math.ceil(renderSeconds(song) * sampleRate));
    assert.equal('Song' in songTypes, true);

    // Song Markdown, a song's playability, and the song-writing skill
    const text = songMarkdownString(song);
    assert.deepEqual(parseSongMarkdown(findSongMarkdown(`A song:\n\n${text}`)), {song, 'album': null, 'errors': []});
    assert.equal(albumMarkdownString({'title': 'Album', 'notes': '', 'songs': [song]}).startsWith('# Album: Album\n'), true);
    assert.deepEqual(songPlayability(song), []);
    assert.equal(skill().short.includes(skillURL), true);

    // The instruments and the drums
    const instrumentList = instruments();
    assert.equal(instrumentList.length, 63);
    assert.deepEqual(instrumentList[0], {
        'name': 'piano', 'group': 'Keyboards', 'low': 'A0', 'high': 'C8', 'held': false,
        'about': 'a grand piano - chords, bass lines, and melodies'
    });
    const drumList = drums();
    assert.equal(drumList.length, 26);
    assert.deepEqual(drumList[0], {'name': 'kick', 'about': 'kick'});
});


test('library arguments', async () => {
    // A song and options that aren't valid - the errors say why
    const song = testSong('Song');
    const notValid = {...song, 'bpm': 'fast'};
    for (const [fn, args, message] of [
        [render, [null], 'The song must be a song model (an object), not null'],
        [stream, [[]], 'The song must be a song model (an object), not an array'],
        [play, ['song'], 'The song must be a song model (an object), not a string'],
        [render, [notValid], 'The song is not valid: Invalid value "fast" (type "string") for member "bpm", expected type "int"'],
        [stream, [song, null], 'The options must be an object, not null'],
        [play, [song, [1]], 'The options must be an object, not an array'],
        [render, [song, {'context': null}], 'Unknown option "context"'],
        [render, [song, {'onProgress': 1}], 'The onProgress option must be a function, not a number'],
        [play, [song, {'context': null}], 'The context must be an AudioContext, not null'],
        [play, [song, {'context': 7}], 'The context must be an AudioContext, not a number']
    ]) {
        // render rejects - the others throw at once
        if (fn === render) {
            await assert.rejects(fn(...args), {'name': 'TypeError', message});
        } else {
            assert.throws(() => fn(...args), {'name': 'TypeError', message});
        }
    }

    // There's no Web Audio (as under Node)
    noWebAudio();
    assert.throws(() => stream(song), {'message': 'stream requires Web Audio (OfflineAudioContext), as in a browser'});
    assert.throws(() => play(song), {'message': 'play requires Web Audio (OfflineAudioContext), as in a browser'});
    webAudio({'OfflineAudioContext': MockOfflineAudioContext});
    assert.throws(() => play(song), {'message': 'play requires Web Audio (AudioContext), as in a browser'});
    noWebAudio();
});


test('render', async () => {
    // A song's audio, all at once
    noWebAudio();
    const song = testSong('Song');
    await assert.rejects(render(song), {'message': 'render requires Web Audio (OfflineAudioContext), as in a browser'});
    webAudio({'OfflineAudioContext': MockOfflineAudioContext});
    const {channels, 'sampleRate': rate} = await render(song);
    assert.deepEqual(channels.map((samples) => samples.length), [renderLength(song), renderLength(song)]);
    assert.equal(rate, 44100);

    // A longer song's rendering reports its progress
    const longSong = testSong('Long');
    longSong.form = Array.from({'length': 10}, () => ({'section': 'verse'}));
    const progress = [];
    await render(longSong, {'onProgress': (fraction) => progress.push(fraction)});
    assert.equal(progress.length, 3);
    noWebAudio();
});


test('stream', async () => {
    // A song's audio as a stream - its blocks, as they're rendered
    const song = testSong('Song');
    const length = renderLength(song);
    webAudio(mockStreamWindow([1000, 2000]));
    const blocks = [];
    for await (const block of stream(song, {})) {
        blocks.push([block.length, block[0].length, block[0][0], block[1][0]]);
    }
    assert.deepEqual(blocks, [[2, 1000, 1, 1], [2, 2000, 2, 2], [2, length - 3000, 0.5, 1.5]]);

    // The blocks stop being taken - the rendering is stopped
    const longSong = testSong('Long');
    longSong.form = Array.from({'length': 10}, () => ({'section': 'verse'}));
    const window = mockStreamWindow([1000]);
    webAudio(window);
    const blockIterator = stream(longSong);
    assert.equal((await blockIterator.next()).value[0].length, 1000);
    await blockIterator.return();
    await settled();
    assert.deepEqual(window.taps[0].context.resumes, [2, 8, 16]);

    // A song that can't be rendered
    webAudio({'OfflineAudioContext': class {
        constructor() {
            throw new Error('No audio');
        }
    }});
    await assert.rejects(stream(song).next(), {'message': 'No audio'});
    noWebAudio();
});


test('play', async () => {
    // Play a song - in its own audio context, at the song's sample rate, which is closed when the song ends
    const song = testSong('Song');
    webAudio({'OfflineAudioContext': MockOfflineAudioContext, 'AudioContext': MockLiveContext});
    const playback = play(song);
    const [context] = contexts;
    assert.deepEqual(context.options, {'sampleRate': 44100});
    assert.deepEqual(context.calls, []);
    let isFinished = false;
    playback.finished.then(() => {
        isFinished = true;
    });
    await settledUntil(() => context.sources.length > 0);
    assert.equal(context.sources.length, 1);
    assert.equal(isFinished, false);
    context.sources[0].onended();
    await settled();
    assert.equal(isFinished, true);
    assert.deepEqual(context.calls, ['close']);
    playback.stop();
    assert.deepEqual(context.calls, ['close']);

    // Play a song in an audio context - a suspended context is resumed, and it's not closed. The song is stopped.
    const given = new MockAudioContext(44100);
    given.state = 'suspended';
    const stopped = play(song, {'context': given});
    assert.deepEqual(given.calls, ['resume']);
    stopped.stop();
    await stopped.finished;
    assert.deepEqual(given.calls, ['resume']);
    await settled();
    assert.equal(given.sources.length, 0);

    // A song that can't be rendered
    webAudio({'OfflineAudioContext': class {
        constructor() {
            throw new Error('No audio');
        }
    }});
    await assert.rejects(play(song, {'context': given}).finished, {'message': 'No audio'});
    noWebAudio();
});


test('toWav', () => {
    // A song's stereo channels, as render's are
    const wav = toWav([new Float32Array([0, 0.5]), new Float32Array([0.5, 0])]);
    const view = new DataView(wav.buffer);
    assert.equal(wav.length, 52);
    assert.deepEqual([view.getUint16(22, true), view.getUint32(24, true)], [2, 44100]);
    assert.deepEqual([0, 1, 2, 3].map((ixSample) => view.getInt16(44 + 2 * ixSample, true)), [0, 16384, 16384, 0]);

    // Mono samples - or a mono channel
    const mono = toWav(new Float32Array([0, 0.5]));
    assert.deepEqual([mono.length, new DataView(mono.buffer).getUint16(22, true)], [48, 1]);
    assert.equal(new DataView(toWav([0], 8000).buffer).getUint32(24, true), 8000);
    assert.equal(toWav(new Float64Array([0])).length, 46);
    assert.equal(toWav([[0, 0.5]]).length, 48);
    assert.equal(toWav([]).length, 44);

    // Channels that aren't valid
    const channelsError = (description) => ({
        'name': 'TypeError',
        'message': `The channels must be an array of one or two Float32Arrays (or arrays of numbers), not ${description}`
    });
    assert.throws(() => toWav('samples'), channelsError('a string'));
    assert.throws(() => toWav(null), channelsError('null'));
    assert.throws(() => toWav([[0], [0], [0]]), channelsError('an array'));
    assert.throws(() => toWav([[0], 'samples']), channelsError('an array'));
    assert.throws(() => toWav([0, [0]]), channelsError('an array'));
    assert.throws(() => toWav([[0], [0, 0]]), {'name': 'TypeError', 'message': 'The channels must be as long as each other'});
    assert.throws(() => toWav([0], 0), {'name': 'RangeError', 'message': 'The sample rate must be a positive integer, not 0'});
    assert.throws(() => toWav([0], 1.5), {'name': 'RangeError', 'message': 'The sample rate must be a positive integer, not 1.5'});
    const tooHigh = 2 ** 31;
    assert.throws(
        () => toWav([0], tooHigh),
        {'name': 'RangeError', 'message': `The sample rate must be a positive integer, not ${tooHigh}`}
    );
    assert.throws(() => toWav([0], '8000'), {'name': 'RangeError', 'message': 'The sample rate must be a positive integer, not a string'});
});
