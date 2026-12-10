// Licensed under the MIT License
// https://github.com/craigahobbs/picosong/blob/main/LICENSE

/** @module lib/render */

import {Synth, synthLoad, synthTail, synthVoicing} from './synth.js';
import {songSeconds, songSteps, stepMs} from './steps.js';
import {pitchNumbers} from './music.js';
import {renderTapName} from './renderTap.js';


/** The sample rate of a rendered song */
export const renderSampleRate = 44100;


// The channels of a rendered song - it's stereo: its left channel and its right
const renderChannels = 2;


// The silence before a rendered song's first step, in seconds - a sound that starts at the very start of the audio clicks
const renderLead = 0.05;


// How long a song is rendered past its last step, in seconds - its last sounds ring out (the synthesizer's limiter
// delays them a little)
const renderTail = synthTail + 0.05;


// The length of the parts in which a song's sounds are scheduled as it's rendered, in seconds. A song has thousands of
// notes - scheduled a part at a time, they don't hold up the page, and the rendering reports its progress (and can be
// stopped). The first part is short, so that the song's first block is rendered soon (a piano's notes are synthesized
// as they're scheduled).
const renderPart = 8;
const renderFirstPart = 2;


// Let the page respond - a part's measured notes are synthesized as they're scheduled, and a note takes tens of
// milliseconds, so the page has its turn after each (a message is its next task - a timeout may wait longer). A window
// that has no message channels doesn't wait.
function renderYield(window) {
    return new Promise((resolve) => {
        const channel = new window.MessageChannel();
        channel.port1.onmessage = () => {
            channel.port1.close();
            resolve();
        };
        channel.port2.postMessage(null);
    });
}


/**
 * Get the length of a valid song's rendered audio, in seconds - its steps, a little silence before them, and the time
 * its last sounds ring out
 *
 * @param {Object} song - The song model
 * @returns {number}
 */
export function renderSeconds(song) {
    return renderLead + songSeconds(song) + renderTail;
}


/**
 * Get the length of a valid song's rendered audio, in samples
 *
 * @param {Object} song - The song model
 * @returns {number}
 */
export function renderLength(song) {
    return Math.ceil(renderSeconds(song) * renderSampleRate);
}


/**
 * Load the data of a valid song's instruments and its drum sounds (see
 * [synthLoad]{@link module:lib/synth.synthLoad}) - a song's rendering loads them, so a song that's loaded before it's
 * played starts sooner
 *
 * @async
 * @param {Object} song - The song model
 */
export async function renderLoad(song) {
    await stepsLoad(songSteps(song));
}


// Load the data of the instruments and the drum sounds that a song's steps play
async function stepsLoad(steps) {
    const instrumentNames = new Set();
    const soundNames = new Set();
    for (const step of steps) {
        for (const event of step) {
            if (event.instrument !== null) {
                instrumentNames.add(event.instrument);
            } else {
                soundNames.add(event.sound);
            }
        }
    }
    await synthLoad([...instrumentNames], [...soundNames]);
}


// Get the strings of a step's notes of string instruments - each voice's notes that start at the step are fingered
// together (synthVoicing): a map of each such note's event to its string
function stepStrings(events) {
    const voices = new Map();
    for (const event of events) {
        if (event.instrument !== null) {
            voices.set(event.voice, [...(voices.get(event.voice) ?? []), event]);
        }
    }
    const strings = new Map();
    for (const voiceEvents of voices.values()) {
        const voicing = synthVoicing(voiceEvents[0].instrument, voiceEvents.map((event) => pitchNumbers[event.sound]));
        if (voicing !== null) {
            voiceEvents.forEach((event, ix) => strings.set(event, voicing[ix]));
        }
    }
    return strings;
}


// Render a song's steps (whose data is loaded) in an offline audio context - "destination" is the node that its
// synthesizer plays into (null for the context's destination), and "isStopped" is called at each part's end: the
// rendering stops there if it returns true (its promise is never settled). Returns the promise of the rendered audio
// buffer.
async function renderParts(song, steps, window, context, destination, onProgress, isStopped) {
    const canYield = typeof window.MessageChannel === 'function';
    const stepSeconds = stepMs(song) / 1000;
    const seconds = renderSeconds(song);
    const synth = new Synth(context, destination);

    // Schedule the steps of the song's next part - the steps that start before its end. The page has its turn after each
    // note that's synthesized.
    let ixStep = 0;
    const schedule = async (endSeconds) => {
        while (ixStep < steps.length && renderLead + ixStep * stepSeconds < endSeconds) {
            const stepTime = renderLead + ixStep * stepSeconds;
            const strings = stepStrings(steps[ixStep]);
            for (const event of steps[ixStep]) {
                const {syntheses} = synth;
                const startTime = stepTime + event.offset / 1000;
                if (event.instrument !== null) {
                    synth.playNote(
                        pitchNumbers[event.sound], event.instrument, startTime, event.steps * stepSeconds, event.volume, event.pan,
                        {'voice': event.voice, 'string': strings.get(event) ?? null}
                    );
                } else {
                    synth.playSound(event.sound, startTime, event.volume, event.pan);
                }
                if (canYield && synth.syntheses !== syntheses) {
                    await renderYield(window);
                }
            }
            ixStep += 1;
        }
    };

    // The parts' ends - the first part's, and then each part's after it
    const partEnds = [];
    for (let partEnd = renderFirstPart; partEnd < seconds - renderTail; partEnd = (Math.floor(partEnd / renderPart) + 1) * renderPart) {
        partEnds.push(partEnd);
    }

    // A context that can't be suspended (Firefox's offline context) has all of the song's parts scheduled before it's
    // rendered - the rendering reports its progress, and can be stopped, as they're scheduled
    if (typeof context.suspend !== 'function') {
        for (const partSeconds of partEnds) {
            if (isStopped()) {
                return new Promise(() => {
                    // The stopped rendering's promise is never settled
                });
            }
            await schedule(partSeconds + 1);
            if (onProgress !== null) {
                onProgress(partSeconds / seconds);
            }
        }
        await schedule(seconds + 1);
        return context.startRendering();
    }

    // Schedule the song's first part - the rendering is suspended at each part's end, where the next part is scheduled.
    // A part is scheduled a second before it starts: the rendering is suspended a little after the time that's asked for
    // (at a block of samples' start), and a sound can't be scheduled in the past.
    partEnds.forEach((partSeconds, ixPart) => {
        context.suspend(partSeconds).then(async () => {
            if (isStopped()) {
                return;
            }
            await schedule((partEnds[ixPart + 1] ?? seconds) + 1);
            if (onProgress !== null) {
                onProgress(partSeconds / seconds);
            }
            context.resume();
        });
    });
    await schedule((partEnds[0] ?? seconds) + 1);
    return context.startRendering();
}


/**
 * Render a valid song to audio - all of it, at once
 *
 * @async
 * @param {Object} song - The song model
 * @param {Object} window - The window - its OfflineAudioContext class
 * @param {?function} [onProgress = null] - The function that's called with the rendering's progress, from 0 to 1
 * @returns {Float32Array[]} The song's audio - its channels' samples (left and right) at the render sample rate
 */
export async function renderSong(song, window, onProgress = null) {
    const steps = songSteps(song);
    await stepsLoad(steps);
    const context = new window.OfflineAudioContext(renderChannels, renderLength(song), renderSampleRate);
    const buffer = await renderParts(song, steps, window, context, null, onProgress, () => false);
    return bufferChannels(buffer, 0);
}


// Get an audio buffer's channels' samples, from a sample
function bufferChannels(buffer, start) {
    return Array.from({'length': renderChannels}, (unused, ixChannel) => buffer.getChannelData(ixChannel).slice(start));
}


/**
 * A song's rendering as a stream
 *
 * @typedef {Object} RenderStream
 * @property {Promise} promise - The promise that's resolved when the song is rendered - and rejected if it can't be
 * @property {function} stop - Stop the rendering - no more blocks come, and the rendering stops at its part's end (its
 *     promise may never be settled)
 */


/**
 * Render a valid song to audio as a stream - its samples a block at a time (about a quarter second of each channel's),
 * as they're rendered. The first block comes in a few milliseconds - a song renders many times faster than it plays. The blocks,
 * concatenated, are a rendering of the song, as [renderSong]{@link module:lib/render.renderSong}'s samples are (no two
 * renderings are the same sample for sample - the synthesizer's noise is random).
 *
 * The blocks are taken from the rendering by an audio worklet (see lib/renderTap.js). A browser that can't add the
 * worklet (it has no audio worklets in a page that isn't https, say) renders the song all at once, and its samples are
 * one block.
 *
 * @param {Object} song - The song model
 * @param {Object} window - The window - its OfflineAudioContext and AudioWorkletNode classes
 * @param {function} onBlock - The function that's called with each block - its channels' samples (Float32Arrays, left
 *     and right), in order
 * @param {?function} [onProgress = null] - The function that's called with the rendering's progress, from 0 to 1
 * @returns {module:lib/render~RenderStream}
 */
export function renderStream(song, window, onBlock, onProgress = null) {
    let isStopped = false;
    const promise = (async () => {
        const length = renderLength(song);
        const context = new window.OfflineAudioContext(renderChannels, length, renderSampleRate);

        // The song's instruments' data is loaded while the tap is added
        const steps = songSteps(song);
        const [tap] = await Promise.all([renderTap(window, context), stepsLoad(steps)]);

        // The tap's blocks - each channel's samples, one after another. The last may run past the song's end (a block is
        // whole render quanta).
        let frames = 0;
        let isRendered = false;
        if (tap !== null) {
            tap.port.onmessage = (event) => {
                const channelLength = event.data.length / renderChannels;
                const blockLength = Math.min(channelLength, length - frames);
                if (!isRendered && !isStopped && blockLength > 0) {
                    frames += blockLength;
                    onBlock(Array.from(
                        {'length': renderChannels},
                        (unused, ixChannel) => event.data.subarray(ixChannel * channelLength, ixChannel * channelLength + blockLength)
                    ));
                }
            };
        }

        // The song is rendered - the samples that weren't posted (or whose blocks haven't come) are the last block
        const buffer = await renderParts(song, steps, window, context, tap, onProgress, () => isStopped);
        isRendered = true;
        if (!isStopped && frames < length) {
            onBlock(bufferChannels(buffer, frames));
        }
    })();
    return {promise, 'stop': () => {
        isStopped = true;
    }};
}


// Add the render tap to an offline audio context, and connect it to the context's destination - null if it can't be
// added
async function renderTap(window, context) {
    if ((context.audioWorklet ?? null) === null || typeof window.AudioWorkletNode !== 'function') {
        return null;
    }
    try {
        await context.audioWorklet.addModule(new URL('renderTap.js', import.meta.url).href);
    } catch {
        return null;
    }
    const tap = new window.AudioWorkletNode(context, renderTapName, {
        'numberOfInputs': 1, 'numberOfOutputs': 1, 'outputChannelCount': [renderChannels], 'channelCount': renderChannels,
        'channelCountMode': 'explicit'
    });
    tap.connect(context.destination);
    return tap;
}
