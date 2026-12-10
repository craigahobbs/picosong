// Licensed under the MIT License
// https://github.com/craigahobbs/picosong/blob/main/LICENSE

/**
 * The library's API.
 *
 * A function that takes a song model (or an album model) assumes that it's valid - a song that's parsed from Song
 * Markdown is ([parseSongMarkdown]{@link module:lib/songMarkdownParser.parseSongMarkdown} validates it), and so is one
 * that an application made itself. A function doesn't check its model: what it does with one that isn't valid isn't
 * defined, and it's the caller's error. A model from outside the application - a file that's fetched from a URL it was
 * given, say - is validated first, with [validateSong]{@link module:lib/model.validateSong} or
 * [validateAlbum]{@link module:lib/model.validateAlbum}.
 *
 * @module lib/index
 */

import {SongAudio, SongPlayback, renderAudio} from './play.js';
import {albumMarkdownString, songMarkdownString} from './songMarkdownString.js';
import {drums as drumsByName, instruments as instrumentsList} from './music.js';
import {findSongMarkdown, parseSongMarkdown} from './songMarkdownParser.js';
import {renderLength, renderLoad, renderSampleRate, renderSeconds, renderSong} from './render.js';
import {skill, skillURL} from './skill.js';
import {songTypes, validateAlbum, validateSong} from './model.js';
import {encodeWav} from './wav.js';
import {songPlayability} from './playability.js';
import {songSeconds} from './steps.js';
import {synthLoad} from './synth.js';


export {
    SongAudio, SongPlayback, albumMarkdownString, findSongMarkdown, parseSongMarkdown, renderAudio, renderLength, renderSeconds,
    skill, skillURL, songMarkdownString, songPlayability, songSeconds, songTypes, validateAlbum, validateSong
};


/** The sample rate of a song's audio (Hz) */
export const sampleRate = renderSampleRate;


/**
 * The instruments that a song's voices play - each instrument's "name", its "group", the lowest and the highest notes
 * that it plays ("low" and "high"), whether its notes sound for as long as they're "held" (a plucked or a struck
 * instrument's notes fade), and what it is "about"
 *
 * @returns {Object[]}
 */
export function instruments() {
    return instrumentsList.map(({name, group, low, high, held, about}) => ({name, group, low, high, held, about}));
}


/**
 * The drums that a song's drum voices play - each drum's "name", and what it is "about"
 *
 * @returns {Object[]}
 */
export function drums() {
    return Object.entries(drumsByName).map(([name, {about}]) => ({name, about}));
}


// Describe a value for an error message
function describe(value) {
    if (value === null) {
        return 'null';
    }
    return Array.isArray(value) ? 'an array' : `a ${typeof value}`;
}


// Check a function's options - throws an error if an option isn't one of the function's. A function's song isn't
// checked - it's assumed to be valid (see validateSong).
function checkOptions(options, allowed) {
    if (options === null || typeof options !== 'object' || Array.isArray(options)) {
        throw new TypeError(`The options must be an object, not ${describe(options)}`);
    }
    for (const name of Object.keys(options)) {
        if (!allowed.includes(name)) {
            throw new TypeError(`Unknown option "${name}"`);
        }
    }
    if ('onProgress' in options && typeof options.onProgress !== 'function') {
        throw new TypeError(`The onProgress option must be a function, not ${describe(options.onProgress)}`);
    }
}


// Check that there is a Web Audio class - throws an error if there isn't (as under Node)
function checkWebAudio(functionName, className) {
    if (typeof globalThis[className] !== 'function') {
        throw new Error(`${functionName} requires Web Audio (${className}), as in a browser`);
    }
}


/**
 * Load instruments' data - a measured instrument's notes are synthesized from measurements of a real instrument's, which
 * are fetched when a song that plays the instrument is first played or rendered (tens of kilobytes an instrument). Load
 * a song's ahead - when it's shown, say - and it starts at once when it's played; load them all, and every song does.
 * It works under Node, too.
 *
 * @async
 * @param {?Object} [song = null] - The song model, to load its instruments' data (it's assumed to be valid) - or null,
 *     to load all of them
 */
export async function load(song = null) {
    await (song === null ? synthLoad() : renderLoad(song));
}


/**
 * Render a song to audio - all of it, at once
 *
 * @async
 * @param {Object} song - The song model - it's assumed to be valid
 * @param {Object} [options = {}] - The options
 * @param {function} [options.onProgress] - The function that's called with the rendering's progress, from 0 to 1
 * @returns {Object} The song's audio - its "channels" (its stereo channels' samples - Float32Arrays, the left's and the
 *     right's, from -1 to 1) and its "sampleRate"
 * @throws {TypeError} An option isn't valid
 * @throws {Error} There is no Web Audio (as under Node)
 */
export async function render(song, options = {}) {
    checkOptions(options, ['onProgress']);
    checkWebAudio('render', 'OfflineAudioContext');
    const channels = await renderSong(song, globalThis, options.onProgress ?? null);
    return {channels, sampleRate};
}


/**
 * Render a song to audio as a stream - an async iterable of blocks of samples, about a quarter second each, as they're
 * rendered - each block is its stereo channels' samples (Float32Arrays, the left's and the right's, from -1 to 1). The
 * first block comes in a few milliseconds - a song renders many times faster than it plays (and the blocks are kept
 * until they're taken). The blocks' channels, concatenated, are a rendering of the song, as
 * [render]{@link module:lib/index.render}'s channels are. A browser that has no audio worklets
 * (in a page that isn't https, say) renders the song all at once, as one block.
 *
 * @param {Object} song - The song model - it's assumed to be valid
 * @param {Object} [options = {}] - The options - there are none
 * @returns {AsyncIterable<Float32Array[]>} The blocks
 * @throws {TypeError} An option isn't valid
 * @throws {Error} There is no Web Audio (as under Node)
 */
export function stream(song, options = {}) {
    checkOptions(options, []);
    checkWebAudio('stream', 'OfflineAudioContext');
    return streamBlocks(renderAudio(song));
}


// Get a song's audio's blocks as they're rendered - an async iterator. The rendering is stopped if the blocks stop being
// taken.
async function* streamBlocks(audio) {
    try {
        for (let ixBlock = 0; ; ixBlock++) {
            while (ixBlock >= audio.blocks.length && !audio.done && audio.error === null) {
                await new Promise((resolve) => {
                    const unlisten = audio.listen(() => {
                        unlisten();
                        resolve();
                    });
                });
            }
            if (ixBlock < audio.blocks.length) {
                yield audio.blocks[ixBlock].channels;
            } else if (audio.error !== null) {
                throw audio.error;
            } else {
                return;
            }
        }
    } finally {
        audio.stop();
    }
}


/**
 * A playback of [play]{@link module:lib/index.play}
 *
 * @typedef {Object} Playback
 * @property {function} stop - Stop the playback
 * @property {Promise} finished - Resolved when the playback ends or is stopped - rejected if the song can't be rendered
 */


/**
 * Play a song in a browser, with Web Audio - it starts as soon as its first block is rendered (a few milliseconds),
 * while the rest is rendered. Call it from a click, so that the browser lets the audio start.
 *
 * @param {Object} song - The song model - it's assumed to be valid
 * @param {Object} [options = {}] - The options
 * @param {AudioContext} [options.context] - The audio context to play in - by default, a new one at the song's sample
 *     rate, closed when the playback ends. A context at another sample rate resamples each block apart, and the blocks'
 *     joins click.
 * @returns {module:lib/index~Playback} The playback
 * @throws {TypeError} An option isn't valid
 * @throws {Error} There is no Web Audio (as under Node)
 */
export function play(song, options = {}) {
    checkOptions(options, ['context']);
    if ('context' in options && (options.context === null || typeof options.context !== 'object')) {
        throw new TypeError(`The context must be an AudioContext, not ${describe(options.context)}`);
    }
    checkWebAudio('play', 'OfflineAudioContext');
    const isOwnContext = !('context' in options);
    if (isOwnContext) {
        checkWebAudio('play', 'AudioContext');
    }
    const context = isOwnContext ? new globalThis.AudioContext({sampleRate}) : options.context;
    if (context.state === 'suspended') {
        context.resume();
    }

    // The playback's end - its rendering is stopped, and its own context is closed
    const audio = renderAudio(song);
    let isFinished = false;
    let settle = null;
    const finished = new Promise((resolve, reject) => {
        settle = (error) => (error === null ? resolve() : reject(error));
    });
    let playback = null;
    const finish = (error) => {
        if (!isFinished) {
            isFinished = true;
            playback.stop();
            audio.stop();
            if (isOwnContext) {
                context.close();
            }
            settle(error);
        }
    };
    playback = new SongPlayback(audio, {context, 'onEnded': finish});
    return {'stop': () => finish(null), finished};
}


// Is a value samples - a Float32Array, a Float64Array, or an array of numbers?
function isSamples(value) {
    return value instanceof Float32Array || value instanceof Float64Array ||
        (Array.isArray(value) && value.every((sample) => typeof sample === 'number'));
}


/**
 * Encode audio as a WAV file - 16-bit PCM, stereo (or mono)
 *
 * @param {Array<Float32Array|number[]>|Float32Array|number[]} channels - The channels' samples, from -1 to 1 (values
 *     beyond are clipped) - the left's and the right's, as [render]{@link module:lib/index.render}'s are (or a mono
 *     audio's samples)
 * @param {number} [rate = 44100] - The sample rate (Hz), a positive integer
 * @returns {Uint8Array} The WAV file's bytes
 * @throws {TypeError|RangeError} The channels or the sample rate aren't valid
 */
export function toWav(channels, rate = sampleRate) {
    const channelsList = isSamples(channels) ? [channels] : channels;
    if (!Array.isArray(channelsList) || !channelsList.length || channelsList.length > 2 || !channelsList.every(isSamples)) {
        throw new TypeError(`The channels must be an array of one or two Float32Arrays (or arrays of numbers), not ${describe(channels)}`);
    }
    if (channelsList.some((samples) => samples.length !== channelsList[0].length)) {
        throw new TypeError('The channels must be as long as each other');
    }
    if (!Number.isInteger(rate) || rate < 1 || rate > 0x7fffffff) {
        throw new RangeError(`The sample rate must be a positive integer, not ${typeof rate === 'number' ? rate : describe(rate)}`);
    }
    return encodeWav(channelsList, rate);
}
