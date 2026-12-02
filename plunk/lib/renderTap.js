// Licensed under the MIT License
// https://github.com/craigahobbs/plunk/blob/main/LICENSE

/** @module lib/renderTap */


/** The name of the render tap - the audio worklet processor that a song's rendering is streamed through */
export const renderTapName = 'plunk-render-tap';


// The render quanta of a block of the render tap's samples - with 128-sample quanta, a quarter second at 44.1 kHz
const blockQuanta = 86;


/**
 * Create the render tap's audio worklet processor class. The render tap is the last node of a song's rendering (see
 * lib/render.js): it passes its input on, as it is, and posts it to the page a block at a time (a Float32Array of about a
 * quarter second's samples), as it's rendered - an offline audio context's audio is the page's only when the whole song
 * is rendered.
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
            const [[output]] = outputs;
            const [[input = null]] = inputs;
            if (input !== null) {
                output.set(input);
            }
            this.block ??= new Float32Array(blockQuanta * output.length);
            if (input !== null) {
                this.block.set(input, this.length);
            }
            this.length += output.length;
            if (this.length === this.block.length) {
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
/* c8 ignore next 3 */
if (typeof globalThis.registerProcessor === 'function') {
    globalThis.registerProcessor(renderTapName, renderTapProcessor(globalThis.AudioWorkletProcessor));
}
