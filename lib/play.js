// Licensed under the MIT License
// https://github.com/craigahobbs/picosong/blob/main/LICENSE

/** @module lib/play */

import {renderLength, renderSampleRate, renderStream} from './render.js';


// How long after it's scheduled that a playback starts, in seconds - a sound can't be scheduled in the past
const playLead = 0.05;


// How far ahead of the time that's playing a playback's blocks are scheduled, in seconds
const playAhead = 10;


/**
 * A song's audio - its samples, a block at a time, as they're rendered. The blocks are kept, so the audio can be
 * played from any time, and played again.
 *
 * @property {number} length - The audio's length, in samples - it's known before the song is rendered
 * @property {number} sampleRate - The audio's sample rate
 * @property {Object[]} blocks - The blocks that are rendered, in order - each block's "channels" (its channels' samples -
 *     Float32Arrays, the left's and the right's) and its "start" (the number of samples before it)
 * @property {number} frames - The number of samples that are rendered (of each channel)
 * @property {boolean} done - If true, all of the audio is rendered
 * @property {?Error} error - The error of audio that can't be rendered (or whose rendering was stopped) - null if there's
 *     none
 * @property {?function} stopRender - The function that stops the audio's rendering - null if it has none
 */
export class SongAudio {
    /**
     * Create a song's audio - it has no blocks until they're added
     *
     * @param {number} length - The audio's length, in samples
     * @param {number} [sampleRate = 44100] - The audio's sample rate
     */
    constructor(length, sampleRate = renderSampleRate) {
        this.length = length;
        this.sampleRate = sampleRate;
        this.blocks = [];
        this.frames = 0;
        this.done = false;
        this.error = null;
        this.stopRender = null;
        this.listeners = new Set();
    }

    /**
     * The audio's length, in seconds
     *
     * @type {number}
     */
    get seconds() {
        return this.length / this.sampleRate;
    }

    /**
     * Add a block of samples - the next that's rendered
     *
     * @param {Float32Array[]} channels - The block's channels' samples (as long as each other)
     */
    add(channels) {
        this.blocks.push({channels, 'start': this.frames});
        this.frames += channels[0].length;
        this.changed();
    }

    /**
     * End the audio - all of it is rendered, or it can't be. Audio that's ended (or stopped) stays as it ended - a
     * rendering that's stopped as it finishes ends after it.
     *
     * @param {?Error} [error = null] - The error of audio that can't be rendered - null if it's rendered
     */
    end(error = null) {
        if (!this.done && this.error === null) {
            this.done = error === null;
            this.error = error;
            this.changed();
        }
    }

    /**
     * Stop the audio's rendering, if it isn't rendered - the audio ends with an error
     */
    stop() {
        if (!this.done && this.error === null) {
            if (this.stopRender !== null) {
                this.stopRender();
            }
            this.end(new Error('The song is not rendered'));
        }
    }

    /**
     * Get the index of the block that has a sample
     *
     * @param {number} frame - The sample's index - one of the rendered samples
     * @returns {number}
     */
    blockIndex(frame) {
        let ixLow = 0;
        let ixHigh = this.blocks.length - 1;
        while (ixLow < ixHigh) {
            const ixMid = Math.ceil((ixLow + ixHigh) / 2);
            if (this.blocks[ixMid].start <= frame) {
                ixLow = ixMid;
            } else {
                ixHigh = ixMid - 1;
            }
        }
        return ixLow;
    }

    /**
     * Listen for the audio's changes - a block is added, or the audio ends
     *
     * @param {function} listener - The function that's called when the audio changes
     * @returns {function} The function that stops listening
     */
    listen(listener) {
        this.listeners.add(listener);
        return () => {
            this.listeners.delete(listener);
        };
    }

    // Call the audio's listeners
    changed() {
        for (const listener of [...this.listeners]) {
            listener();
        }
    }
}


/**
 * Render a valid song's audio, as a stream - its blocks are added to its audio as they're rendered (see
 * [renderStream]{@link module:lib/render.renderStream})
 *
 * @param {Object} song - The song model
 * @param {Object} [options = {}] - The options
 * @param {Object} [options.window = globalThis] - The window - its OfflineAudioContext and AudioWorkletNode classes
 * @param {?function} [options.onProgress = null] - The function that's called with the rendering's progress, from 0
 *     to 1
 * @returns {module:lib/play.SongAudio} The song's audio
 */
export function renderAudio(song, {window = globalThis, onProgress = null} = {}) {
    const audio = new SongAudio(renderLength(song));
    const render = renderStream(song, window, (channels) => audio.add(channels), onProgress);
    audio.stopRender = render.stop;
    render.promise.then(() => audio.end(), (error) => audio.end(error));
    return audio;
}


/**
 * A song's audio, played in an audio context - its blocks are scheduled one after another, a few seconds ahead of the
 * time that's playing, as they're rendered. A block that's rendered after its time is played as soon as it can be - the
 * playback waits for it. A playback plays once: to pause it, stop it, and play its audio again from its time.
 *
 * @property {module:lib/play.SongAudio} audio - The audio
 * @property {?number} endTime - The audio context's time at which the playback ends - null until its last block is
 *     scheduled
 * @property {boolean} started - If true, the playback's first block is scheduled
 * @property {boolean} ended - If true, the playback has ended - it was played to its end, or its audio can't be
 *     rendered
 */
export class SongPlayback {
    /**
     * Create a playback - it starts at once, or when its first block is rendered
     *
     * @param {module:lib/play.SongAudio} audio - The audio
     * @param {Object} options - The playback's options
     * @param {BaseAudioContext} options.context - The audio context - at the audio's sample rate, so that the blocks
     *     join exactly (a context at another rate resamples each block apart, and the blocks' joins click)
     * @param {?AudioNode} [options.destination = null] - The node that the audio plays into - null for the context's
     *     destination
     * @param {number} [options.offset = 0] - The time of the audio to play from, in seconds
     * @param {?number} [options.when = null] - The audio context's time at which to start - null for now (a time that's
     *     passed is now)
     * @param {?function} [options.onStart = null] - The function that's called when the first block is scheduled
     * @param {?function} [options.onScheduled = null] - The function that's called when the last block is scheduled -
     *     the playback's end time is known
     * @param {?function} [options.onEnded = null] - The function that's called when the playback ends - with the
     *     audio's error, if it can't be rendered. It isn't called for a playback that's stopped.
     */
    constructor(audio, {context, destination = null, offset = 0, when = null, onStart = null, onScheduled = null, onEnded = null}) {
        this.audio = audio;
        this.context = context;
        this.destination = destination ?? context.destination;
        this.onStart = onStart;
        this.onScheduled = onScheduled;
        this.onEnded = onEnded;
        this.endTime = null;
        this.ended = false;
        this.stopped = false;

        // The next sample to schedule, and the audio context's time to schedule it at - and the context's time of the
        // audio's start, by which the playback's time is known
        this.position = Math.max(0, Math.min(Math.round(offset * audio.sampleRate), audio.length));
        this.offset = this.position / audio.sampleRate;
        this.nextTime = when;
        this.startTime = null;
        this.anchor = null;
        this.sources = new Set();

        // The blocks are scheduled as they're rendered - and as the time that's playing passes, as each block ends
        this.unlisten = audio.listen(() => this.schedule());
        queueMicrotask(() => this.schedule());
    }

    get started() {
        return this.anchor !== null;
    }

    /**
     * The time of the audio that's playing, in seconds
     *
     * @type {number}
     */
    get time() {
        if (this.anchor === null) {
            return this.offset;
        }
        return Math.max(this.offset, Math.min(this.context.currentTime - this.anchor, this.position / this.audio.sampleRate));
    }

    /**
     * Stop the playback - its blocks that are scheduled are stopped
     */
    stop() {
        if (!this.stopped) {
            this.stopped = true;
            this.unlisten();
            for (const source of this.sources) {
                source.onended = null;
                source.stop();
            }
            this.sources.clear();
        }
    }

    // Schedule the blocks that are rendered, until the time that's scheduled is a few seconds ahead
    schedule() {
        const {audio, context} = this;
        const {sampleRate} = audio;
        if (this.stopped) {
            return;
        }
        if (audio.error !== null) {
            this.end(audio.error);
            return;
        }
        // The blocks are scheduled a few seconds ahead of the time that's playing - or of the playback's start, if it
        // starts later (the next song's, at the playing song's end): its first seconds are scheduled when they're
        // rendered, however far ahead it starts. They can't wait for its first block to end, as a playing song's
        // blocks do - a block that's scheduled as the block before it ends is late.
        while (this.position < audio.frames &&
            (this.anchor === null || this.nextTime - Math.max(context.currentTime, this.startTime) < playAhead)) {
            // A block that's late is played as soon as it can be
            if (this.nextTime === null || this.nextTime < context.currentTime) {
                this.nextTime = context.currentTime + playLead;
            }
            this.startTime ??= this.nextTime;

            // Schedule the block, from the next sample
            const block = audio.blocks[audio.blockIndex(this.position)];
            const channels = block.channels.map((samples) => samples.subarray(this.position - block.start));
            const [{length}] = channels;
            const buffer = context.createBuffer(channels.length, length, sampleRate);
            channels.forEach((samples, ixChannel) => buffer.copyToChannel(samples, ixChannel));
            const source = context.createBufferSource();
            source.buffer = buffer;
            source.connect(this.destination);
            source.onended = () => {
                this.sources.delete(source);
                this.schedule();
            };
            source.start(this.nextTime);
            this.sources.add(source);
            this.anchor = this.nextTime - this.position / sampleRate;
            this.nextTime += length / sampleRate;
            this.position += length;
            if (this.onStart !== null) {
                const {onStart} = this;
                this.onStart = null;
                onStart();
            }
        }

        // The last block is scheduled - the playback ends when it has played
        if (this.position >= audio.length || (audio.done && this.position >= audio.frames)) {
            if (this.endTime === null) {
                this.endTime = this.nextTime ?? context.currentTime;
                if (this.onScheduled !== null) {
                    this.onScheduled();
                }
            }
            if (!this.sources.size) {
                this.end(null);
            }
        }
    }

    // End the playback
    end(error) {
        this.stop();
        this.ended = true;
        if (this.onEnded !== null) {
            this.onEnded(error);
        }
    }
}
