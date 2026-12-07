// The fit's workers: model notes rendered and described in parallel, each cached by what made it (cache/fit/notes/ -
// the engine's files, the instrument's spec, and the job) - see notes.mjs.

import {existsSync, mkdirSync, readFileSync, writeFileSync} from 'node:fs';
import {Worker, isMainThread, parentPort, workerData} from 'node:worker_threads';
import {CACHE_ROOT, poolSize} from '../pool.mjs';
import {createHash} from 'node:crypto';
import {libraryNote, modelNote, recordedNote} from './notes.mjs';

const sha = (text) => createHash('sha256').update(text).digest('hex');
const CACHE = `${CACHE_ROOT}fit/notes`;

if (!isMainThread) {
    const {spec} = workerData;
    let library = null;
    parentPort.on('message', async ({id, key, job}) => {
        const path = `${CACHE}/${key.slice(0, 2)}/${key}.json`;
        let result = null;
        if (existsSync(path)) {
            result = JSON.parse(readFileSync(path, 'utf8'));
        } else {
            if (job.kind === 'recorded') {
                result = recordedNote(spec, job.path, job.cache, job.ix, job.fret, job.signFrom);
            } else if (job.kind === 'library') {
                library ??= (await import(`../../../lib/instruments/${job.instrument}.js`))[job.instrument];
                result = libraryNote(spec, library, job.ix, job.fret, job.dynamic);
            } else {
                result = modelNote(spec, job.overrides, job.ix, job.fret, job.config, job.gesture);
            }
            mkdirSync(`${CACHE}/${key.slice(0, 2)}`, {'recursive': true});
            writeFileSync(path, JSON.stringify(result));
        }
        parentPort.postMessage({id, result});
    });
}

// A pool for a spec: note(job) -> a promise of {description, margin}; job: {overrides, ix, fret, config, gesture} - or
// a recorded note's ({kind: 'recorded', path, cache, ix, fret, signFrom} - its key has its file's path, not its bytes),
// or a library instrument's ({kind: 'library', instrument, ix, fret, dynamic})
export function notePool(spec) {
    const engine = sha(['../../../lib/instruments/stringModel.js', '../instrument.mjs', '../describe.mjs', 'notes.mjs', 'recording.mjs',
        '../../dsp.mjs', '../../ear.mjs', '../neck.mjs', 'inharmonicity.mjs', 'contact.mjs'].map((file) => readFileSync(new URL(file, import.meta.url), 'utf8')).join('\n') + JSON.stringify(spec));
    const workers = Array.from({'length': poolSize()}, () => new Worker(new URL(import.meta.url), {'workerData': {spec}}));
    const idle = [...workers], queue = [], waiting = new Map();
    let next = 0, rendered = 0;
    const pump = () => { while (idle.length && queue.length) { idle.pop().postMessage(queue.shift()); } };
    for (const worker of workers) {
        worker.on('message', ({id, result}) => { waiting.get(id)(result); waiting.delete(id); idle.push(worker); pump(); });
        worker.on('error', (error) => { throw error; });
    }
    return {
        engine,
        'note': (job) => new Promise((resolve) => {
            const id = next++;
            rendered += 1;
            waiting.set(id, resolve);
            queue.push({id, 'key': sha(engine + JSON.stringify(job)), job});
            pump();
        }),
        'count': () => rendered,
        'close': () => Promise.all(workers.map((worker) => worker.terminate()))
    };
}
