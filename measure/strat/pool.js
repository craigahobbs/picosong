// The workbench's render pool - notes rendered in parallel (worker.js) and cached by what made them (the engine's
// files, the instrument's resolved values and switches, the note, its seconds): cache/notes/ - not kept; a note that's
// in the cache isn't rendered again.
//
// createPool({seconds}) -> {note(variant, ix, fret, dynamic), stats(), close()} - a dynamic is the player's (pp, mf, ff), or
// a regime's pluck (worker.js)

import {existsSync, readFileSync, readdirSync, rmSync} from 'node:fs';
import {Worker} from 'node:worker_threads';
import {cpus} from 'node:os';
import {createHash} from 'node:crypto';
import {env} from 'node:process';

const HERE = new URL('.', import.meta.url).pathname;
// The caches' folder (STRAT_CACHE - a cold run's, say), and the workers' count: every core, or STRAT_WORKERS (1 - one
// core, on request). The notes and the contact limits (limits.js) are each rendered by this many workers.
export const CACHE_ROOT = env.STRAT_CACHE ? `${env.STRAT_CACHE.replace(/\/$/, '')}/` : `${HERE}cache/`;
export const poolSize = () => Number(env.STRAT_WORKERS) || cpus().length;
const sha = (text) => createHash('sha256').update(text).digest('hex');

// The files that make a note's description - their hashes are its cache key's
export const ENGINE_FILES = ['../../lib/instruments/stringModel.js', 'instrument.js', 'describe.js', 'worker.js', '../dsp.js'];

export function createPool({seconds}) {
    const engineKey = sha(ENGINE_FILES.map((file) => readFileSync(HERE + file, 'utf8')).join('\n'));
    const size = poolSize();
    const workers = Array.from({'length': size}, () => new Worker(new URL('worker.js', import.meta.url)));
    const queue = [], waiting = new Map();
    let rendered = 0, cached = 0;
    const used = new Set();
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
            const path = `${CACHE_ROOT}notes/${key}.json`;
            used.add(`${key}.json`);
            if (existsSync(path)) { cached += 1; return Promise.resolve(JSON.parse(readFileSync(path, 'utf8'))); }
            if (waiting.has(key)) { return new Promise((resolve) => { waiting.get(key).push(resolve); }); }
            rendered += 1;
            return new Promise((resolve) => {
                waiting.set(key, [resolve]);
                queue.push({
                    'spec': variant.spec, 'overrides': variant.overrides, 'off': [...variant.off], 'on': [...variant.onParts],
                    'unvalidated': variant.unvalidated, ix, fret, dynamic, seconds, key
                });
                pump();
            });
        },
        'stats': () => ({rendered, cached}),
        // The notes cached that this pool didn't use, deleted - the workbench's, after a run that completed (a run
        // renders every note it needs, so what it didn't touch is another engine's or another instrument's). Not with
        // another run going at once.
        'prune': () => {
            const folder = `${CACHE_ROOT}notes/`;
            const stale = readdirSync(folder).filter((name) => !used.has(name));
            for (const name of stale) { rmSync(`${folder}${name}`, {'force': true}); }
            return stale.length;
        },
        'close': () => Promise.all(workers.map((worker) => worker.terminate()))
    };
}
