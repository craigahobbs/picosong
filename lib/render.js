// Licensed under the MIT License
// https://github.com/craigahobbs/plunk/blob/main/LICENSE

/** @module lib/render */

import {Synth, synthTail} from './synth.js';
import {songSteps, stepMs} from './steps.js';
import {encodeWav} from '../picovox/lib/wav.js';
import {pitchNumbers} from './music.js';


/** The sample rate of a rendered song */
export const renderSampleRate = 44100;


// The silence before a rendered song's first step, in seconds - a sound that starts at the very start of the audio clicks
const renderLead = 0.05;


// How long a song is rendered past its last step, in seconds - its last sounds ring out (the synthesizer's limiter
// delays them a little)
const renderTail = synthTail + 0.05;


// The length of the parts in which a song's sounds are scheduled as it's rendered, in seconds. A song has thousands of
// notes - scheduled a part at a time, they don't hold up the page, and the rendering reports its progress.
const renderPart = 8;


/**
 * Render a valid song to audio. Plunk plays a song as audio (see lib/player.js), not as it's synthesized - so that the
 * browser plays it like any other audio: with the lock screen's and the keyboard's media controls, with seeking, and
 * while the page is in the background.
 *
 * @async
 * @param {Object} song - The song model
 * @param {function} OfflineAudioContext - The window's OfflineAudioContext class
 * @param {?function} [onProgress = null] - The function that's called with the rendering's progress, from 0 to 1
 * @returns {Float32Array} The song's audio - mono samples at the render sample rate
 */
export async function renderSong(song, OfflineAudioContext, onProgress = null) {
    const steps = songSteps(song);
    const stepSeconds = stepMs(song) / 1000;
    const seconds = renderLead + steps.length * stepSeconds + renderTail;
    const audioContext = new OfflineAudioContext(1, Math.ceil(seconds * renderSampleRate), renderSampleRate);
    const synth = new Synth(audioContext);

    // Schedule the steps of a part of the song - returns the first step of the next part
    const schedule = (ixStepStart, endSeconds) => {
        let ixStep = ixStepStart;
        while (ixStep < steps.length && renderLead + ixStep * stepSeconds < endSeconds) {
            const stepTime = renderLead + ixStep * stepSeconds;
            for (const event of steps[ixStep]) {
                const startTime = stepTime + event.offset / 1000;
                if (event.instrument !== null) {
                    synth.playNote(pitchNumbers[event.sound], event.instrument, startTime, event.steps * stepSeconds, event.volume);
                } else {
                    synth.playSound(event.sound, startTime, event.volume);
                }
            }
            ixStep += 1;
        }
        return ixStep;
    };

    // Schedule the song's first part - the rendering is suspended at each part's end, where the next part is scheduled.
    // A part is scheduled a second before it starts: the rendering is suspended a little after the time that's asked for
    // (at a block of samples' start), and a sound can't be scheduled in the past.
    let ixStepNext = schedule(0, renderPart + 1);
    const partCount = Math.ceil((seconds - renderTail) / renderPart);
    Array.from({'length': partCount - 1}, (unused, ixPart) => (ixPart + 1) * renderPart).forEach((partSeconds) => {
        audioContext.suspend(partSeconds).then(() => {
            ixStepNext = schedule(ixStepNext, partSeconds + renderPart + 1);
            if (onProgress !== null) {
                onProgress(partSeconds / seconds);
            }
            audioContext.resume();
        });
    });
    const audioBuffer = await audioContext.startRendering();
    return audioBuffer.getChannelData(0);
}


/**
 * Encode audio as a WAV file
 *
 * @param {Float32Array} samples - The audio's mono samples
 * @param {number} [sampleRate = renderSampleRate] - The audio's sample rate
 * @returns {Uint8Array} The WAV file's bytes
 */
export function renderWav(samples, sampleRate = renderSampleRate) {
    return encodeWav(samples, sampleRate);
}
