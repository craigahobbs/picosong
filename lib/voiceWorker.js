// Licensed under the MIT License
// https://github.com/craigahobbs/plunk/blob/main/LICENSE

/** @module lib/voiceWorker */

import {encodeWav} from '../picovox/lib/wav.js';
import {synthesize} from '../picovox/lib/index.js';


/**
 * The voice worker's message handler - synthesize the speech of a text. Speech synthesis is a neural network's work, so
 * it's done in a web worker, where it doesn't hold up the page.
 *
 * @async
 * @param {Object} message - The message - the speech's "id", its "text", and its "voice" (null for the default voice)
 * @param {function} [synthesizeFn = synthesize] - PicoVox's synthesize function
 * @returns {Object} The reply - the speech's "id" and its "wav" (a WAV file's bytes), or its "error" message
 */
export async function voiceMessage(message, synthesizeFn = synthesize) {
    const {id, text, voice} = message;
    try {
        const {samples, sampleRate} = await synthesizeFn(text, voice !== null ? {voice} : {});
        return {id, 'wav': encodeWav(samples, sampleRate)};
    } catch (error) {
        return {id, 'error': error.message};
    }
}


/**
 * Start the voice worker - it replies to each message that it's sent
 *
 * @param {Object} scope - The worker's global scope
 * @param {function} [synthesizeFn = synthesize] - PicoVox's synthesize function
 */
export function voiceWorker(scope, synthesizeFn = synthesize) {
    scope.addEventListener('message', async (event) => {
        const reply = await voiceMessage(event.data, synthesizeFn);
        scope.postMessage(reply, 'wav' in reply ? [reply.wav.buffer] : []);
    });
}


// Start the worker, in a worker
/* c8 ignore next 3 */
if (typeof globalThis.WorkerGlobalScope !== 'undefined' && globalThis instanceof globalThis.WorkerGlobalScope) {
    voiceWorker(globalThis);
}
