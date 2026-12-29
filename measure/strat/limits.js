// The main model's contact limits - for each string at each fret, the largest pluck that reaches no fret: the note
// rendered with the frets part on (the exact path - the string strikes them if it can), for LIMIT_SECONDS; the largest
// force that strikes none, found by bisection, less a margin. With the frets part off, the engine refuses a stronger
// pluck (renderNote) - a note it can't play honestly. (A bound from the modes - each mode's swing summed without its
// sign - is rigorous but four times lower: a real string's modes aren't harmonic, so its motion near a fret does grow
// beyond its static shape, but never to the sum of every mode's.)
//
// There are two tables, each a method (METHODS):
// - "range" (the frets part's "contactLimit"): at the player's gesture's range - its angle's and its position's ends and
//   centre, the worst of them. It's the limit of a pluck at any gesture in range - the workbench's, whose tests vary it.
// - "played" (the frets part's "contactLimitPlayed", and the gesture it's of, "contactLimitGesture"): at the player's
//   own gesture - its release angle and its pluck's position - for as long as the longest note that's played, up to
//   beyond its loudest dynamic's force. It's the limit of the playing instrument's notes, which are all plucked at that
//   gesture - about twice the range's.
//
// The limits are kept as committed records (limits.json, limitsPlayed.json - the limits, and the hash of the inputs
// that produced them: the engine's source, the instrument's resolved values but the limits, and the method's
// constants). Each run verifies the hash, and uses the record if it matches; the limits are computed again only when an
// input changed, or on request (contactLimits(inst, {'recompute': true}) - the workbench's --limits). A
// computation caches each (string, fret)'s bisection (cache/limits/, its entries of other inputs pruned), so that an
// interrupted one resumes.
//
// A cold computation of both tables takes 184 s on 16 cores (2,290 s of CPU). A trial's render stops as soon as its answer
// is known (the engine's "untilContact"): at its first strike, or once the string can reach no fret.
//
// usage: node limits.js           -> the limits, printed, and checked against the instrument file's
//        node limits.js --write   -> written into instruments/strat.json (the frets part's constants)
//        node limits.js --limits  -> computed again, whether or not the records' inputs match

import {CACHE_ROOT, poolSize} from './pool.js';
import {Instrument, readInstrument} from './instrument.js';
import {Worker, isMainThread, parentPort} from 'node:worker_threads';
import {existsSync, mkdirSync, readFileSync, readdirSync, renameSync, rmSync, writeFileSync} from 'node:fs';
import {runScript, scriptContext} from '../script.js';
import {createHash} from 'node:crypto';
import {renderNote} from '../../lib/instruments/stringModel.js';

const HERE = new URL('.', import.meta.url).pathname;
const CACHE = `${CACHE_ROOT}limits/`;
const sha = (text) => createHash('sha256').update(text).digest('hex');

// The methods: each note rendered for this long; the bisection's bracket (N), its steps, and the margin on its result
export const LIMIT_SECONDS = 5;
const STEPS = 8;
export const LIMIT_MARGIN = 0.9;
// Every string (E4 first) and fret
const STRINGS = [0, 1, 2, 3, 4, 5], FRETS = Array.from({'length': 22}, (unused, fret) => fret);
const METHODS = {
    'range': {'record': 'limits.json', 'seconds': LIMIT_SECONDS, 'bracket': [0.1, 4]},
    // (the longest note that's played - lib/instruments/util.js's noteSecondsMax; the bracket's top, less the margin, is
    // beyond the loudest dynamic's force)
    'played': {'record': 'limitsPlayed.json', 'seconds': 8, 'bracket': [0.1, 8.5]}
};

// A method's gesture's points - the range's: the player's angle's and position's range's ends and centre; the
// played's: the player's own. (The steepest release first: it's the likeliest to strike, and one that strikes is enough.)
function gestures(inst, method) {
    if (method === 'played') {
        return [{'angle': inst.value('releaseAngle'), 'pluckAt': inst.value('pluckPosition')}];
    }
    const angle = inst.spec.parts.player.constants.releaseAngle, position = inst.spec.parts.player.constants.pluckPosition;
    const angles = [angle.uncertainty.range[1], angle.value, angle.uncertainty.range[0]];
    const positions = [position.uncertainty.range[0], position.value, position.uncertainty.range[1]];
    return angles.flatMap((degrees) => positions.map((pluckAt) => ({'angle': degrees, pluckAt})));
}

// Whether a pluck of a force strikes a fret at any of the gesture's points
function strikes(inst, method, ix, fret, force) {
    for (const gesture of gestures(inst, method)) {
        const note = renderNote(inst, ix, fret, null, {force, ...gesture, 'seconds': METHODS[method].seconds, 'untilContact': true});
        // (a note at the highest fret has none beyond it to strike)
        if ((note.contacts ?? []).some((count) => count > 0)) {
            return true;
        }
    }
    return false;
}

// The largest force that strikes no fret (geometric bisection), less the margin. (A softer pluck doesn't strike where a
// harder one doesn't: of the first 21 frets' notes, each at 90 forces from 0.5 to 7 N, none did.)
function limitOf(inst, method, ix, fret) {
    let [lo, hi] = METHODS[method].bracket;
    if (!strikes(inst, method, ix, fret, hi)) {
        return hi * LIMIT_MARGIN;
    }
    for (let step = 0; step < STEPS; step++) {
        const mid = Math.sqrt(lo * hi);
        if (strikes(inst, method, ix, fret, mid)) { hi = mid; } else { lo = mid; }
    }
    return lo * LIMIT_MARGIN;
}

if (!isMainThread) {
    parentPort.on('message', ({spec, method, ix, fret, key}) => {
        const inst = new Instrument(spec, {}, [], ['frets']);
        const limit = limitOf(inst, method, ix, fret);
        writeFileSync(`${CACHE}${key}.json.tmp`, JSON.stringify({limit}));
        renameSync(`${CACHE}${key}.json.tmp`, `${CACHE}${key}.json`);
        parentPort.postMessage({key, limit});
    });
}

// A method's inputs' hash, and its cache's keys - a limit is measured with the frets on, and doesn't depend on the
// limits (the range's hash is as it was before the played method)
function methodInputs(inst, method) {
    const engine = readFileSync(`${HERE}../../lib/instruments/stringModel.js`, 'utf8');
    const resolved = inst.with({'on': ['frets']}).resolved();
    delete resolved.values.contactLimit;
    delete resolved.values.contactLimitPlayed;
    delete resolved.values.contactLimitGesture;
    const {seconds, bracket} = METHODS[method];
    return sha(JSON.stringify([engine, resolved, seconds, bracket, STEPS, LIMIT_MARGIN, ...(method === 'range' ? [] : [method])]));
}

// Every string's limits, at frets 0 to 21 - computed (in parallel) or from the cache. The options: "folder" (the records'
// - the workbench's), and "strings" and "frets" (a smaller table's)
export async function contactLimits(inst, {recompute = false, method = 'range', folder = HERE, strings = STRINGS, frets = FRETS} = {}) {
    const base = methodInputs(inst, method);
    const RECORD = `${folder}${METHODS[method].record}`;
    const record = existsSync(RECORD) ? JSON.parse(readFileSync(RECORD, 'utf8')) : null;
    if (!recompute && record?.inputs === base) {
        limitsStatus[method] = 'the record\'s (its inputs\' hash matches)';
        return record.limits;
    }
    limitsStatus[method] = recompute ? 'computed again, on request' : `computed again (${record ? 'an input changed' : 'no record'})`;
    mkdirSync(CACHE, {'recursive': true});
    const jobs = [];
    for (const ix of strings) {
        for (const fret of frets) {
            jobs.push({method, ix, fret, 'key': sha(`${base} ${ix} ${fret}`).slice(0, 32)});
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
    const limits = strings.map((ix) => jobs.filter((job) => job.ix === ix).map((job) => +results.get(job.key).toPrecision(3)));
    writeFileSync(RECORD, `${JSON.stringify({'inputs': base, limits})}\n`);
    // (the cache keeps both methods' entries)
    const keep = new Set(jobs.map((job) => `${job.key}.json`));
    const other = method === 'range' ? 'played' : 'range', otherBase = methodInputs(inst, other);
    for (const ix of STRINGS) {
        for (const fret of FRETS) { keep.add(`${sha(`${otherBase} ${ix} ${fret}`).slice(0, 32)}.json`); }
    }
    for (const file of readdirSync(CACHE).filter((name) => !keep.has(name))) { rmSync(`${CACHE}${file}`); }
    return limits;
}

// The played limits (the "played" method), and the gesture they're of
export async function playedLimits(inst, options = {}) {
    return {
        'limits': await contactLimits(inst, {...options, 'method': 'played'}),
        'gesture': [inst.value('releaseAngle'), inst.value('pluckPosition')]
    };
}

// How the last contactLimits call of a method got its limits (the record's, or computed)
const limitsStatus = {};
export const contactLimitsStatus = (method = 'range') => limitsStatus[method];

export async function main(args, context) {
    const {root, log, ...size} = scriptContext(context);
    const folder = `${root}/strat/`, path = `${folder}instruments/strat.json`;
    const options = {'recompute': args.includes('--limits'), folder, 'strings': size.strings, 'frets': size.frets};
    const inst = readInstrument(path);
    const limits = await contactLimits(inst, options);
    const played = await playedLimits(inst, options);
    const names = ['E4', 'B3', 'G3', 'D3', 'A2', 'E2'];
    log(`the range's limits: ${limitsStatus.range}`);
    limits.forEach((row, ix) => log(`${names[ix]}: ${row.map((value) => value.toFixed(2)).join(' ')}`));
    log(`the played limits (${played.gesture[0]} degrees, ${played.gesture[1]} m): ${limitsStatus.played}`);
    played.limits.forEach((row, ix) => log(`${names[ix]}: ${row.map((value) => value.toFixed(2)).join(' ')}`));
    const ratios = played.limits.flatMap((row, ix) => row.map((value, fret) => value / limits[ix][fret])).sort((one, other) => one - other);
    log(`the played limits re the range's: ${ratios[0].toFixed(2)} - ${ratios.at(-1).toFixed(2)}, median ` +
        `${ratios[ratios.length >> 1].toFixed(2)}`);
    const forces = inst.value('pluckForce');
    log(`notes whose dynamic's force is within the limit, of ${limits.flat().length}: ${Object.entries(forces).map(([dyn, force]) =>
        `${dyn} (${force} N) ${limits.flat().filter((value) => value >= force).length} -> ` +
        `${played.limits.flat().filter((value) => value >= force).length}`).join(', ')}`);
    if (args.includes('--write')) {
        const spec = JSON.parse(readFileSync(path, 'utf8'));
        spec.parts.frets.constants.contactLimit = {
            'value': limits,
            'unit': 'N (each string - E4 first - at frets 0 to 21)',
            'status': 'derived',
            'source': `the largest pluck that strikes no fret, rendered with the frets on for ${LIMIT_SECONDS} s at the ` +
            `player's angle's and position's range's ends and centre, less ${Math.round((1 - LIMIT_MARGIN) * 100)}% (limits.js) ` +
            `- with the frets part off, a stronger pluck is refused`
        };
        spec.parts.frets.constants.contactLimitPlayed = {
            'value': played.limits,
            'unit': 'N (each string - E4 first - at frets 0 to 21)',
            'status': 'derived',
            'source': `the largest pluck that strikes no fret at the player's own gesture (contactLimitGesture), rendered with ` +
            `the frets on for ${METHODS.played.seconds} s - the longest note that's played - less ` +
            `${Math.round((1 - LIMIT_MARGIN) * 100)}% (limits.js) - the playing instrument's limit: its notes are all plucked ` +
            `at that gesture`
        };
        spec.parts.frets.constants.contactLimitGesture = {
            'value': played.gesture,
            'unit': 'degrees (the release angle), m (the pluck\'s position)',
            'status': 'derived',
            'source': 'the player\'s release angle and pluck position when contactLimitPlayed was computed (limits.js) - a ' +
            'pluck at another gesture has the range\'s limit (contactLimit)'
        };
        writeFileSync(path, `${JSON.stringify(spec, null, 4)}\n`);
        log('-> instruments/strat.json');
    } else {
        const same = (name, value) => inst.has(name) && JSON.stringify(inst.value(name)) === JSON.stringify(value);
        log(same('contactLimit', limits) && same('contactLimitPlayed', played.limits) && same('contactLimitGesture', played.gesture) ?
            'the instrument file\'s limits are these' : 'the instrument file\'s limits differ - run with --write');
    }
}

if (isMainThread) {
    await runScript(import.meta, main);
}
