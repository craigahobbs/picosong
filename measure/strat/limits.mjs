// The main model's contact limits - for each string at each fret, the largest pluck that reaches no fret: the note
// rendered with the frets part on (the exact path - the string strikes them if it can), at the player's gesture's
// range (its angle's and its position's ends and centre), for LIMIT_SECONDS; the largest force that strikes none,
// found by bisection, less a margin. With the frets part off, the engine refuses a stronger pluck (renderNote) - a
// note it can't play honestly. (A bound from the modes - each mode's swing summed without its sign - is rigorous but
// four times lower: a real string's modes aren't harmonic, so its motion near a fret does grow beyond its static
// shape, but never to the sum of every mode's.)
//
// The limits are kept as a committed record (limits.json - the limits, and the hash of the inputs that produced them:
// the engine's source, the instrument's resolved values but the limits, and this method's constants). Each run
// verifies the hash, and uses the record if it matches; the limits are computed again only when an input changed, or
// on request (contactLimits(inst, {'recompute': true}) - the workbench's and exact.mjs's --limits). A computation
// caches each (string, fret)'s bisection (cache/limits/, its entries of other inputs pruned), so that an interrupted
// one resumes.
//
// A cold computation takes 315 s on 16 cores (4,560 s of CPU - about 76 minutes on one core): four times the rest of a
// cold workbench run.
//
// usage: node limits.mjs           -> the limits, printed, and checked against the instrument file's
//        node limits.mjs --write   -> written into instruments/strat.json (the frets part's "contactLimit")
//        node limits.mjs --limits  -> computed again, whether or not the record's inputs match

import {existsSync, mkdirSync, readFileSync, readdirSync, renameSync, rmSync, writeFileSync} from 'node:fs';
import {Worker, isMainThread, parentPort} from 'node:worker_threads';
import {Instrument, instrumentPath, readInstrument} from './instrument.mjs';
import {createHash} from 'node:crypto';
import {CACHE_ROOT, poolSize} from './pool.mjs';
import {renderNote} from '../../lib/instruments/stringModel.js';

const HERE = new URL('.', import.meta.url).pathname;
const CACHE = `${CACHE_ROOT}limits/`;
const RECORD = `${HERE}limits.json`;
const sha = (text) => createHash('sha256').update(text).digest('hex');

// The method: each note rendered for this long; the bisection's bracket (N), its steps, and the margin on its result
export const LIMIT_SECONDS = 5;
const BRACKET = [0.1, 4];
const STEPS = 8;
export const LIMIT_MARGIN = 0.9;
const FRETS = 22;

// The gesture's points - the player's angle's and position's range's ends and centre
function gestures(inst) {
    const angle = inst.spec.parts.player.constants.releaseAngle, position = inst.spec.parts.player.constants.pluckPosition;
    const angles = [angle.uncertainty.range[0], angle.value, angle.uncertainty.range[1]];
    const positions = [position.uncertainty.range[0], position.value, position.uncertainty.range[1]];
    return angles.flatMap((a) => positions.map((x) => ({'angle': a, 'pluckAt': x})));
}

// Whether a pluck of a force strikes a fret at any of the gesture's points
function strikes(inst, ix, fret, force) {
    for (const gesture of gestures(inst)) {
        const note = renderNote(inst, ix, fret, null, {force, ...gesture, 'seconds': LIMIT_SECONDS});
        if ((note.contacts ?? []).some((count) => count > 0)) {
            return true;
        }
    }
    return false;
}

// The largest force that strikes no fret (geometric bisection), less the margin
function limitOf(inst, ix, fret) {
    let [lo, hi] = BRACKET;
    if (strikes(inst, ix, fret, lo)) {
        return 0;
    }
    if (!strikes(inst, ix, fret, hi)) {
        return hi * LIMIT_MARGIN;
    }
    for (let step = 0; step < STEPS; step++) {
        const mid = Math.sqrt(lo * hi);
        if (strikes(inst, ix, fret, mid)) { hi = mid; } else { lo = mid; }
    }
    return lo * LIMIT_MARGIN;
}

if (!isMainThread) {
    parentPort.on('message', ({spec, ix, fret, key}) => {
        const inst = new Instrument(spec, {}, [], ['frets']);
        const limit = limitOf(inst, ix, fret);
        writeFileSync(`${CACHE}${key}.json.tmp`, JSON.stringify({limit}));
        renameSync(`${CACHE}${key}.json.tmp`, `${CACHE}${key}.json`);
        parentPort.postMessage({key, limit});
    });
}

// Every string's limits, at frets 0 to 21 - computed (in parallel) or from the cache
export async function contactLimits(inst, {recompute = false} = {}) {
    const engine = readFileSync(`${HERE}../../lib/instruments/stringModel.js`, 'utf8');
    // (the limit is measured with the frets on, and doesn't depend on itself)
    const resolved = inst.with({'on': ['frets']}).resolved();
    delete resolved.values.contactLimit;
    const base = sha(JSON.stringify([engine, resolved, LIMIT_SECONDS, BRACKET, STEPS, LIMIT_MARGIN]));
    const record = existsSync(RECORD) ? JSON.parse(readFileSync(RECORD, 'utf8')) : null;
    if (!recompute && record?.inputs === base) {
        limitsStatus = 'the record\'s (its inputs\' hash matches)';
        return record.limits;
    }
    limitsStatus = recompute ? 'computed again, on request' : `computed again (${record ? 'an input changed' : 'no record'})`;
    mkdirSync(CACHE, {'recursive': true});
    const jobs = [];
    for (let ix = 0; ix < 6; ix++) {
        for (let fret = 0; fret < FRETS; fret++) {
            jobs.push({ix, fret, 'key': sha(`${base} ${ix} ${fret}`).slice(0, 32)});
        }
    }
    const results = new Map();
    const todo = jobs.filter((job) => {
        const path = `${CACHE}${job.key}.json`;
        if (existsSync(path)) { results.set(job.key, JSON.parse(readFileSync(path, 'utf8')).limit); return false; }
        return true;
    });
    if (todo.length) {
        const workers = Array.from({'length': Math.min(todo.length, poolSize())}, () => new Worker(new URL(import.meta.url)));
        await Promise.all(workers.map((worker) => new Promise((resolve) => {
            const next = () => {
                const job = todo.shift();
                if (!job) { worker.terminate(); resolve(); return; }
                worker.postMessage({'spec': inst.spec, ...job});
            };
            worker.on('message', ({key, limit}) => { results.set(key, limit); next(); });
            next();
        })));
    }
    const limits = Array.from({'length': 6}, (_, ix) => jobs.filter((job) => job.ix === ix).map((job) => +results.get(job.key).toPrecision(3)));
    writeFileSync(RECORD, `${JSON.stringify({'inputs': base, limits})}\n`);
    const keep = new Set(jobs.map((job) => `${job.key}.json`));
    for (const file of readdirSync(CACHE).filter((name) => !keep.has(name))) { rmSync(`${CACHE}${file}`); }
    return limits;
}

// How the last contactLimits call got its limits (the record's, or computed)
let limitsStatus = null;
export const contactLimitsStatus = () => limitsStatus;

if (isMainThread && process.argv[1] === new URL(import.meta.url).pathname) {
    const path = instrumentPath('strat');
    const inst = readInstrument(path);
    const limits = await contactLimits(inst, {'recompute': process.argv.includes('--limits')});
    console.log(`the limits: ${limitsStatus}`);
    const names = ['E4', 'B3', 'G3', 'D3', 'A2', 'E2'];
    limits.forEach((row, ix) => console.log(`${names[ix]}: ${row.map((x) => x.toFixed(2)).join(' ')}`));
    if (process.argv[2] === '--write') {
        const spec = JSON.parse(readFileSync(path, 'utf8'));
        spec.parts.frets.constants.contactLimit = {
            'value': limits,
            'unit': 'N (each string - E4 first - at frets 0 to 21)',
            'status': 'derived',
            'source': `the largest pluck that strikes no fret, rendered with the frets on for ${LIMIT_SECONDS} s at the player's angle's and position's range's ends and centre, less ${Math.round((1 - LIMIT_MARGIN) * 100)}% (limits.mjs) - with the frets part off, a stronger pluck is refused`
        };
        writeFileSync(path, `${JSON.stringify(spec, null, 4)}\n`);
        console.log('-> instruments/strat.json');
    } else {
        const stored = inst.has('contactLimit') ? inst.value('contactLimit') : null;
        console.log(JSON.stringify(stored) === JSON.stringify(limits) ? 'the instrument file\'s limits are these' : 'the instrument file\'s limits differ - run with --write');
    }
}
