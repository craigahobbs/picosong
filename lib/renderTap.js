// Licensed under the MIT License
// https://github.com/craigahobbs/picosong/blob/main/LICENSE

/** @module lib/renderTap */


/** The name of the render tap - the audio worklet processor that a song's rendering is streamed through */
export const renderTapName = 'picosong-render-tap';


// The render quanta of a block of the render tap's samples - with 128-sample quanta, a quarter second at 44.1 kHz
const blockQuanta = 86;


/**
 * Create the render tap's audio worklet processor class. The render tap is the last node of a song's rendering (see
 * lib/render.js): it passes its input on, as it is, and posts it to the page a block at a time, as it's rendered - an
 * offline audio context's audio is the page's only when the whole song is rendered. A block is a Float32Array of about a
 * quarter second's samples of each of its output's channels, one channel after another (the left's, then the right's).
 * An input that has fewer channels than the output is the output's first channel's.
 *
 * @param {function} AudioWorkletProcessor - The audio worklet's AudioWorkletProcessor class
 * @returns {function} The render tap's processor class
 */
export function renderTapProcessor(AudioWorkletProcessor) {
    return class extends AudioWorkletProcessor {
        constructor() {
            super();
            this.block = null;
            this.length = 0;
        }

        process(inputs, outputs) {
            // An input that's silent may have no channels - its samples are zeros
            const [output] = outputs;
            const [input] = inputs;
            const quantum = output[0].length;
            this.block ??= new Float32Array(blockQuanta * quantum * output.length);
            const channelLength = this.block.length / output.length;
            for (const [ixChannel, channel] of output.entries()) {
                const samples = input[ixChannel] ?? input[0] ?? null;
                if (samples !== null) {
                    channel.set(samples);
                    this.block.set(samples, ixChannel * channelLength + this.length);
                }
            }
            this.length += quantum;
            if (this.length === channelLength) {
                // The block is transferred, so its length is taken first
                const {length} = this.block;
                this.port.postMessage(this.block, [this.block.buffer]);
                this.block = new Float32Array(length);
                this.length = 0;
            }
            return true;
        }
    };
}


// Register the render tap's processor, in an audio worklet
/* node:coverage ignore next 3 */
if (typeof globalThis.registerProcessor === 'function') {
    globalThis.registerProcessor(renderTapName, renderTapProcessor(globalThis.AudioWorkletProcessor));
}
