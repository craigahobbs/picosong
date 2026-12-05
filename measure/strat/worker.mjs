// The workbench's worker - renders and describes notes, each cached by what made it (the engine's sources, the
// instrument's resolved values and switches, the note, its options): a note that's in the cache isn't rendered again.
//
// A job: {spec, overrides, off, ix, fret, dynamic, seconds, key} -> the note's description

import {existsSync, mkdirSync, readFileSync, renameSync, writeFileSync} from 'node:fs';
import {parentPort} from 'node:worker_threads';
import {Instrument} from './instrument.mjs';
import {describe} from './describe.mjs';
import {renderNote} from '../../lib/instruments/stringModel.js';

const CACHE = new URL('cache/notes/', import.meta.url).pathname;
mkdirSync(CACHE, {'recursive': true});

parentPort.on('message', (job) => {
    const path = `${CACHE}${job.key}.json`;
    if (existsSync(path)) {
        parentPort.postMessage({'key': job.key, 'description': JSON.parse(readFileSync(path, 'utf8'))});
        return;
    }
    const inst = new Instrument(job.spec, job.overrides, job.off);
    const {samples, modes} = renderNote(inst, job.ix, job.fret, job.dynamic, {'seconds': job.seconds});
    const description = describe(samples, modes);
    writeFileSync(`${path}.tmp`, JSON.stringify(description));
    renameSync(`${path}.tmp`, path);
    parentPort.postMessage({'key': job.key, description});
});
