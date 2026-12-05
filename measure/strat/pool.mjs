// The workbench's render pool - notes rendered in parallel (worker.mjs) and cached by what made them (the engine's
// files, the instrument's resolved values and switches, the note, its seconds): cache/notes/ - not kept; a note that's
// in the cache isn't rendered again.
//
// createPool({seconds}) -> {note(variant, ix, fret, dynamic), stats(), close()} - a dynamic is the player's (pp, mf, ff), or
// a regime's pluck (worker.mjs)

import {existsSync, readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {cpus} from 'node:os';
import {Worker} from 'node:worker_threads';

const HERE = new URL('.', import.meta.url).pathname;
const sha = (text) => createHash('sha256').update(text).digest('hex');

// The files that make a note's description - their hashes are its cache key's
export const ENGINE_FILES = ['../../lib/instruments/stringModel.js', 'instrument.mjs', 'describe.mjs', 'worker.mjs', '../dsp.mjs'];

export function createPool({seconds}) {
    const engineKey = sha(ENGINE_FILES.map((file) => readFileSync(HERE + file, 'utf8')).join('\n'));
    const size = Math.max(1, cpus().length - 2);
    const workers = Array.from({'length': size}, () => new Worker(new URL('worker.mjs', import.meta.url)));
    const queue = [], waiting = new Map();
    let rendered = 0, cached = 0;
    const idle = [...workers];
    function pump() {
        while (idle.length && queue.length) {
            idle.pop().postMessage(queue.shift());
        }
    }
    for (const worker of workers) {
        worker.on('message', ({key, description}) => {
            waiting.get(key).forEach((resolve) => resolve(description));
            waiting.delete(key);
            idle.push(worker);
            pump();
        });
    }
    return {
        'note': (variant, ix, fret, dynamic) => {
            const key = sha(JSON.stringify([engineKey, variant.resolved(), ix, fret, dynamic, seconds])).slice(0, 32);
            const path = `${HERE}cache/notes/${key}.json`;
            if (existsSync(path)) { cached += 1; return Promise.resolve(JSON.parse(readFileSync(path, 'utf8'))); }
            if (waiting.has(key)) { return new Promise((resolve) => waiting.get(key).push(resolve)); }
            rendered += 1;
            return new Promise((resolve) => {
                waiting.set(key, [resolve]);
                queue.push({'spec': variant.spec, 'overrides': variant.overrides, 'off': [...variant.off], 'on': [...variant.onParts], ix, fret, dynamic, seconds, key});
                pump();
            });
        },
        'stats': () => ({rendered, cached}),
        'close': () => Promise.all(workers.map((worker) => worker.terminate()))
    };
}
