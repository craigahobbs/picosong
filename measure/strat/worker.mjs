// The workbench's worker - renders and describes notes, each cached by what made it (the engine's sources, the
// instrument's resolved values and switches, the note, its options): a note that's in the cache isn't rendered again.
// A note's description has its strikes on the frets, too - each fret's contacts begun, in spans of time (STRIKE_SPANS).
//
// A job: {spec, overrides, off, on, ix, fret, dynamic, seconds, key} -> the note's description. Its dynamic is the
// player's (pp, mf, ff), or a regime's pluck: "a" - REGIME_A_FORCE (soft: clear of the frets, its stretch under a
// threshold - README.md's regimes), "b" - the note's contact limit (the playing instrument's ff)

import {existsSync, mkdirSync, readFileSync, renameSync, writeFileSync} from 'node:fs';
import {parentPort} from 'node:worker_threads';
import {CACHE_ROOT} from './pool.mjs';
import {Instrument} from './instrument.mjs';
import {describe} from './describe.mjs';
import {contactResolution, renderNote} from '../../lib/instruments/stringModel.js';

const CACHE = `${CACHE_ROOT}notes/`;
mkdirSync(CACHE, {'recursive': true});
export const STRIKE_SPANS = [0, 0.05, 0.1, 0.2, 0.5, 1, 2, 3];
const WINDOW = 0.01;
export const REGIME_A_FORCE = 0.5;

// A note's dynamic and its pluck's options
export function regimePluck(inst, ix, fret, dynamic) {
    if (dynamic === 'a') { return [null, {'force': REGIME_A_FORCE}]; }
    if (dynamic === 'b') { return [null, {'force': inst.value('contactLimit')[ix][fret]}]; }
    return [dynamic, {}];
}

parentPort?.on('message', (job) => {
    const path = `${CACHE}${job.key}.json`;
    if (existsSync(path)) {
        parentPort.postMessage({'key': job.key, 'description': JSON.parse(readFileSync(path, 'utf8'))});
        return;
    }
    const inst = new Instrument(job.spec, job.overrides, job.off, job.on, job.unvalidated);
    const [dynamic, pluck] = regimePluck(inst, job.ix, job.fret, job.dynamic);
    // With the frets on (regime (c)), the contact is at its converged resolution
    const note = renderNote(inst, job.ix, job.fret, dynamic, {...pluck, 'seconds': job.seconds, 'contactEvery': Math.round(WINDOW * 44100), contactResolution});
    const description = describe(note.samples, note.modes);
    const timeline = note.contactTimeline;
    description.strikes = timeline ? STRIKE_SPANS.slice(0, -1).map((from, k) =>
        timeline.slice(Math.round(from / WINDOW), Math.round(STRIKE_SPANS[k + 1] / WINDOW)).reduce((sum, count) => sum + count, 0)) : null;
    writeFileSync(`${path}.tmp`, JSON.stringify(description));
    renameSync(`${path}.tmp`, path);
    parentPort.postMessage({'key': job.key, description});
});
