// Licensed under the MIT License
// https://github.com/craigahobbs/plunk/blob/main/LICENSE

/** @module app/voiceWorker */

import {stream} from '../picovox/lib/index.js';


// Wait for the worker's next task - a message that's sent to the worker (a stop, or another text) is handled between a
// speech's blocks
function nextTask() {
    return new Promise((resolve) => {
        setTimeout(resolve, 0);
    });
}


/**
 * Start the voice worker - it synthesizes the speech of each text that it's sent, a block at a time, and replies with
 * each block as it's synthesized. Speech synthesis is a neural network's work, so it's done in a web worker, where it
 * doesn't hold up the page.
 *
 * A message is a speech's "id", its "text", its "voice" (null for the default voice), and its "sampleRate" - or just an
 * "id", which stops the speech that's being synthesized. The replies are the speech's "id" and a block of its
 * "samples" (a Float32Array), its "id" and "done", or its "id" and its "error" message.
 *
 * @param {Object} scope - The worker's global scope
 * @param {function} [streamFn = stream] - PicoVox's stream function
 */
export function voiceWorker(scope, streamFn = stream) {
    let speechId = null;
    scope.addEventListener('message', async (event) => {
        const {id, text = null, voice = null, sampleRate} = event.data;
        speechId = id;
        if (text === null) {
            return;
        }
        try {
            for await (const samples of streamFn(text, {...(voice !== null ? {voice} : {}), sampleRate})) {
                if (speechId !== id) {
                    return;
                }
                scope.postMessage({id, samples});
                await nextTask();
            }
            if (speechId === id) {
                scope.postMessage({id, 'done': true});
            }
        } catch (error) {
            scope.postMessage({id, 'error': error.message});
        }
    });
}


// Start the worker, in a worker
/* c8 ignore next 3 */
if (typeof globalThis.WorkerGlobalScope !== 'undefined' && globalThis instanceof globalThis.WorkerGlobalScope) {
    voiceWorker(globalThis);
}
