// The workbench - one command runs everything: the exact cases, every benchmark (benchmarks/*.json), and the two tables
// (importance: each part switched off in turn; uncertainty: each constant moved across its range), every error and
// every movement in hearing's units (thresholds.json, audibility.mjs); then it compares the run with the previous one
// (what moved), and logs it with the files that produced it (runs/<time>/).
//
// Notes are rendered in parallel (worker.mjs) and cached by what made them (cache/notes/ - not kept; a run with nothing
// changed renders nothing).
//
// A run is of the main model: regimes (a) and (b). The experimental parts (README.md - off in the main model) are each
// opted into by a flag: --frets (regime (c): its notes and their ensembles, its benchmarks, the frets' exact cases, and
// the frets' constants), --plectrum (the plectrum's benchmark), --magnet (the magnets' benchmarks, and the part's
// importance switched on). Their results are cached by what made them
// (cache/results/ - not kept), so that a run with nothing of theirs changed doesn't wait on them.
//
// usage: node workbench.mjs [instrument] [--frets] [--plectrum] [--magnet] [--limits] [--milestone=<name>]   (default: strat)
//     -> runs/<time>/report.md, ... (and milestones/<name>/, kept)
// STRAT_CACHE=<folder> puts the caches elsewhere (a cold run's), STRAT_WORKERS=<n> sets the render workers' count (every core by
// default; 1 for one core).
// --limits computes the contact limits again (limits.mjs - otherwise its committed record, if its inputs match). A run
// that completes prunes the note cache of every note it didn't use (pool.mjs)
//        node workbench.mjs [instrument] --benchmark <name> [--setup <json>]   (one benchmark only, its setup's constants
//            overridden - printed, no run is logged)

import {CACHE_ROOT, ENGINE_FILES, createPool} from './pool.mjs';
import {fitPlainLoss, wireRates} from './plainloss.mjs';
import {contactLimits, contactLimitsStatus, playedLimits} from './limits.mjs';
import {existsSync, mkdirSync, readFileSync, readdirSync, writeFileSync} from 'node:fs';
import {meanDescription, realizations, struck} from './ensemble.mjs';
import {STRIKE_SPANS} from './worker.mjs';
import {createHash} from 'node:crypto';
import {Instrument, instrumentPath, readInstrument} from './instrument.mjs';
import {benchmarkUnits, noteDistance, readThresholds} from './audibility.mjs';
import {guitarBeam} from './neck.mjs';
import {
    circuitAnalog, circuitResponse, contactResolution, magnetForce, noteModes, plectrumPluck, renderNote, stringConstants
} from '../../lib/instruments/stringModel.js';
import {magnetSplit} from './magnet.mjs';
import {bands, glide} from './strike.mjs';
import {describe} from './describe.mjs';
import {exactCases} from './exact.mjs';
import {fitPluck} from './plectrum.mjs';

const HERE = new URL('.', import.meta.url).pathname;
const NAMES = ['E4', 'B3', 'G3', 'D3', 'A2', 'E2'];
// The regimes (README.md): each one's notes' plucks - (a) soft: worker.mjs's REGIME_A_FORCE; (b) medium: each note's
// contact limit (the playing instrument's ff); (c) loud: the player's dynamics, with the frets on (experimental)
const EXPERIMENTAL = ['frets', 'plectrum', 'magnet'];
const opted = new Set(EXPERIMENTAL.filter((part) => process.argv.includes(`--${part}`)));
const REGIMES = {'a': ['a'], 'b': ['b'], ...(opted.has('frets') ? {'c': ['pp', 'mf', 'ff']} : {})};
// A benchmark's experimental part: regime (c)'s is the frets', and a benchmark of another names its own
// A benchmark's role: a part-level benchmark (none - item 1 of the definition of done), or not one - 'form' (run with
// its own fitted values: it tests the formula's shape only), 'input' (the measurement the model's input came from: an
// input check), 'test' (an assembled guitar's: a judge only - item 2)
const ROLES = {'form': 'form: its own fitted values - the formula\'s shape only', 'input': 'input check', 'test': 'assembled-guitar test'};
const experimentalOf = (bench) => (bench.regime === 'c' ? 'frets' : bench.experimental ?? null);
const PLAIN = [0, 1, 2];
const FRETS = [0, 5, 12];
const SECONDS = 3;
const sha = (text) => createHash('sha256').update(text).digest('hex');
const read = (path) => readFileSync(path, 'utf8');

// The files that produce a run - their hashes are its log, and the engine's are its notes' cache key
const RUN_FILES = [...ENGINE_FILES, 'workbench.mjs', 'magnet.mjs', 'beam.mjs', 'neck.mjs', 'pool.mjs', 'ensemble.mjs', 'audibility.mjs', 'exact.mjs', 'limits.mjs', 'limits.json', 'plainloss.mjs',
    'plectrum.mjs', 'strike.mjs', 'thresholds.json', 'materials.json'];
// The ensemble's size, for a note that strikes the frets (ensembleSize.mjs: from 16 to 32 its floor halves, and
// doubling 32 moves its mean by 0.5 thresholds or less on all but one note)
const ENSEMBLE = 32;
// An assembled guitar's test: the neck's spread, in this many steps
const SPREAD_STEPS = 13;
// ... and the nut's fit and the saddle's seating (build factors), in this many steps each
const BUILD_STEPS = 5;

const only = process.argv.indexOf('--benchmark');
const onlyBenchmark = only === -1 ? null : process.argv[only + 1];
const instrumentName = process.argv[2] !== undefined && !process.argv[2].startsWith('--') ? process.argv[2] : 'strat';
const inst = readInstrument(instrumentPath(instrumentName));
const thresholds = readThresholds();
const benchmarkFiles = readdirSync(`${HERE}benchmarks`).filter((name) => name.endsWith('.json')).sort();
const manifest = {
    'instrument': instrumentName,
    'files': Object.fromEntries([...RUN_FILES, `instruments/${instrumentName}.json`, ...(inst.spec.player ? [`instruments/players/${inst.spec.player}.json`] : []),
        ...benchmarkFiles.map((name) => `benchmarks/${name}`)]
        .map((file) => [file, sha(read(HERE + file)).slice(0, 16)]))
};
const started = Date.now();
const log = [];
const say = (line = '') => { log.push(line); console.log(line); };
const pool = createPool({'seconds': SECONDS});

// An experimental part's result, cached by what made them: the run's files, the instrument file, and what's asked
// (a variant's resolved values, a benchmark's file) - cache/results/
const runKey = sha(JSON.stringify(Object.entries(manifest.files).filter(([file]) => !file.startsWith('benchmarks/'))));
const cacheStats = {'computed': 0, 'cached': 0};
async function cachedResult(what, compute) {
    const path = `${CACHE_ROOT}results/${sha(JSON.stringify([runKey, ...what])).slice(0, 32)}.json`;
    if (existsSync(path)) { cacheStats.cached += 1; return JSON.parse(read(path)); }
    const result = await compute();
    mkdirSync(`${CACHE_ROOT}results`, {'recursive': true});
    writeFileSync(path, JSON.stringify(result));
    cacheStats.computed += 1;
    return result;
}

// The notes of the tables: each string's frets, in each regime - for a variant of the instrument. A note's label is its
// regime's (a, b), or its regime's and its dynamic's (c pp, c mf, c ff)
const NOTES = [];
for (const [regime, dynamics] of Object.entries(REGIMES)) {
    for (let ix = 0; ix < 6; ix++) {
        for (const fret of FRETS) {
            for (const dynamic of dynamics) { NOTES.push({ix, fret, dynamic, regime, 'label': regime === 'c' ? `c ${dynamic}` : regime}); }
        }
    }
}
const LABELS = [...new Set(NOTES.map((note) => note.label))];
// A variant as a note's regime plays it - in (c), the frets on
const playing = (variant, note) => (note.regime === 'c' ? variant.with({'on': ['frets']}) : variant);
const notesOf = (variant) => Promise.all(NOTES.map((note) => pool.note(playing(variant, note), note.ix, note.fret, note.dynamic)));

// A note's ensemble (ensemble.mjs) - its realizations' mean description
const ensembleOf = async (variant, note, seed = 1) => meanDescription(await Promise.all(
    realizations(playing(variant, note), ENSEMBLE, seed).map((v) => pool.note(v, note.ix, note.fret, note.dynamic))
));

// Two variants' notes, to compare: each note's single renders, or - where either strikes the frets (chaotic) - their
// ensembles
async function comparable(centreVariant, otherVariant) {
    const [a, b] = await Promise.all([notesOf(centreVariant), notesOf(otherVariant)]);
    const pairs = await Promise.all(NOTES.map(async (note, k) => ((struck(a[k]) || struck(b[k]))
        ? Promise.all([ensembleOf(centreVariant, note), ensembleOf(otherVariant, note)]) : [a[k], b[k]])));
    return [pairs.map((pair) => pair[0]), pairs.map((pair) => pair[1])];
}
const moved = async (centreVariant, otherVariant) => (opted.has('frets')
    ? cachedResult(['moved', NOTES, centreVariant.resolved(), otherVariant.resolved()], async () => movement(...await comparable(centreVariant, otherVariant)))
    : movement(...await comparable(centreVariant, otherVariant)));

// A variant's movement from the instrument, per string and dynamic - each attribute's largest over the frets, in
// thresholds; and its largest anywhere
function movement(centre, other) {
    const cells = {};
    let worst = {'units': 0, 'attribute': null, 'note': null};
    NOTES.forEach((note, k) => {
        const d = noteDistance(centre[k], other[k], thresholds, note);
        const cell = `${NAMES[note.ix]} ${note.label}`;
        cells[cell] ??= {};
        for (const [attribute, units] of Object.entries(d)) {
            if (units === null) { continue; }
            cells[cell][attribute] = Math.max(cells[cell][attribute] ?? 0, units);
            if (units > worst.units) { worst = {units, attribute, 'note': `${NAMES[note.ix]} fret ${note.fret} ${note.label}`}; }
        }
    });
    return {cells, worst};
}

// ---- The benchmarks
// A benchmark's setup: its paper's instrument, with the tested constants taken from the instrument under test
function setupOf(bench, under, overrides = {}, on = []) {
    const spec = structuredClone(bench.setup);
    const tested = {};
    for (const [name, index] of Object.entries(bench.tests ?? {})) {
        const value = under.value(name);
        if (index !== null && (!Array.isArray(value) || value[index] === undefined)) { throw new Error(`${bench.name}: ${name} has no value ${index}`); }
        tested[name] = index === null ? value : [value[index]];
    }
    const setup = new Instrument(spec);
    return setup.with({'overrides': Object.fromEntries(Object.entries({...tested, ...overrides}).filter(([name]) => setup.has(name))), on});
}

// A release benchmark's notes (its setup's, released by a raised cosine): the velocity at the measured position over
// a release time ("velocity"), the edges a velocity shows ("shape" - the release's first rise, 10% to 90%, and its
// first free edge, -90% to 90% of the plateau at the edge's steepest slope), the release time whose free edge is a
// given one ("matching"), and the audible difference between the notes of two release times ("units", thresholds)
function releaseNotes(bench, setup) {
    const m = bench.measured;
    const options = {'noCircuit': true, 'noNonlinear': true, 'noAperture': true, 'direction': 'z', 'pickupAt': m.position, 'force': setup.value('pluckForce').mf};
    const velocity = (releaseTime) => renderNote(setup, 0, 0, null, {...options, releaseTime, 'sampleRate': m.sampleRate, 'seconds': m.seconds}).samples;
    const at = (t) => Math.round(t * m.sampleRate);
    const shape = (samples) => {
        const sign = Math.sign(samples.slice(at(0.0008), at(0.002)).reduce((x, y) => x + y, 0));
        const v = samples.map((x) => x * sign);
        const plateau = v.slice(at(0.0008), at(0.002)).reduce((x, y) => x + y, 0) / (at(0.002) - at(0.0008));
        const cross = (level) => { let k = 0; while (k < v.length && v[k] < level) { k += 1; } return k; };
        const rise = (cross(0.9 * plateau) - cross(0.1 * plateau)) / m.sampleRate;
        let slope = 0;
        for (let k = at(0.002); k < at(0.0033); k++) { slope = Math.max(slope, v[k] - v[k + 1]); }
        return {rise, 'edge': 1.8 * plateau / slope / m.sampleRate};
    };
    const matching = (edge) => {
        let lo = 0, hi = 0.003;
        for (let k = 0; k < 24; k++) { const mid = (lo + hi) / 2; if (shape(velocity(mid)).edge < edge) { lo = mid; } else { hi = mid; } }
        return (lo + hi) / 2;
    };
    const heard = (time) => {
        const {samples, modes} = renderNote(setup, 0, 0, null, {...options, 'releaseTime': time, 'seconds': 2.6});
        return describe(samples, modes);
    };
    const units = (reference, time) => Math.max(...Object.values(noteDistance(heard(reference), heard(time), thresholds)).filter((x) => x !== null));
    return {velocity, shape, matching, units};
}

// A decay read from a pickup's signal (a benchmark's measured.signal): the partial's level is both directions' -
// the vertical's (z) and, through the pickup's in-plane ratio, the in-plane's (y) - each with its own support
// conductance, so its 30 dB time is the sum's. The pluck's direction, the pickup's in-plane ratio, and the in-plane
// conductance (measured.inPlane - its ratio to the vertical's at 1 / frequencyRatio of the partial's frequency) are
// the measurement's unknowns, each a [low, centre, high]: the case is undecided where the measured time is within
// the model's over their ends.
function pickupSignalCase(bench, under, setupOverrides, c, unknownEnds = []) {
    const m = bench.measured, n = c.n ?? m.n;
    const sigmaOf = (G, direction, end = {}) => {
        const setup = setupOf(bench, under, {...setupOverrides, ...end, 'supportAdmittance': {'z': [[1, G, 0]], 'y': [[1, G, 0]]}});
        return noteModes(setup, m.string ?? 0, c.fret).modes.find((x) => x.n === n && x.direction === direction).sigma;
    };
    // The in-plane conductance: the ratio times the vertical's at the partial's frequency / frequencyRatio - for a
    // second partial, near its fundamental (measured at the same fret); for a first, below every fundamental measured
    const vertical = (ratio) => (n === 2 ? m.cases.find((x) => x.fret === c.fret && (x.n ?? m.n) === 1).G : m.inPlane.belowFundamental[ratio]);
    const t30 = (angle, inPlaneRatio, conductanceRatio, below, end = {}) => {
        const sz = sigmaOf(c.G, 'z', end), sy = sigmaOf(conductanceRatio * vertical(below), 'y', end);
        const az = Math.sin(angle * Math.PI / 180) ** 2, ay = (inPlaneRatio * Math.cos(angle * Math.PI / 180)) ** 2;
        // (the time the power sum falls 30 dB: bisection - it falls monotonically)
        let lo = 0, hi = 3.45 / Math.min(sz, sy) * 2;
        for (let k = 0; k < 60; k++) {
            const t = (lo + hi) / 2;
            if (10 * Math.log10((az * Math.exp(-2 * sz * t) + ay * Math.exp(-2 * sy * t)) / (az + ay)) > -30) { lo = t; } else { hi = t; }
        }
        return (lo + hi) / 2;
    };
    const {pluckAngle, inPlaneRatio} = m.signal, {conductanceRatio} = m.inPlane;
    // What the case tests: the joint's coupling where it's at least the string's own loss, else the setup's string loss
    const own = sigmaOf(0, 'z'), dominant = sigmaOf(c.G, 'z') - own >= own ? 'coupling' : 'string';
    const model = t30(pluckAngle[1], inPlaneRatio[1], conductanceRatio[1], 1);
    const ends = [];
    for (const end of [{}, ...unknownEnds]) {
        for (const a of [0, 2]) { for (const r of [0, 2]) { for (const g of [0, 2]) { for (const b of [0, 2]) {
            ends.push(t30(pluckAngle[a], inPlaneRatio[r], conductanceRatio[g], b, end));
        } } } }
    }
    const [low, high] = [Math.min(...ends, model), Math.max(...ends, model)];
    const ratio = c.T30 / model;
    const unitsOver = [model, ...ends].map((x) => benchmarkUnits('decay', c.T30 / x, thresholds));
    const unitsRange = [Math.min(...unitsOver), Math.max(...unitsOver)];
    const tests = dominant === 'coupling' ? 'the coupling dominates' : 'the setup\'s string loss dominates';
    return {'label': `fret ${c.fret} partial ${n} (${tests}; the pickup's signal: the model's ${low.toFixed(1)} - ${high.toFixed(1)} s over the unknowns)`, dominant,
        'measured': c.T30, model, 'quantity': 'T30', 'units': benchmarkUnits('decay', ratio, thresholds),
        'rangeUnits': c.range ? c.range.map((r) => benchmarkUnits('decay', c.T30 / r, thresholds)) : null,
        unitsRange, 'error': `decay rate x${ratio.toFixed(2)}`};
}

const EVALUATORS = {
    // Each case's mode: its Q (pi f / sigma) or its T30 (30 dB / its decay), against the measured
    'modes': (bench, under, setupOverrides = {}) => {
        const m = bench.measured;
        // The setup's unknowns (the constants its paper doesn't state - their ends): a case whose measured value is
        // within the model's over them is one the measurement can't decide
        const unknownEnds = setupOverrides.atEnd || !bench.setup ? [] : new Instrument(bench.setup, {}, [], m.cases.flatMap((c) => c.on ?? [])).uncertain()
            .flatMap((u) => [u.low, u.high]);
        const endModels = unknownEnds.map((end) => (m.signal ? null : EVALUATORS.modes(bench, under, {...setupOverrides, ...end, 'atEnd': true}).map((x) => x.model)));
        return m.cases.map((c, cx) => {
            const caseOverrides = {...setupOverrides, ...(c.overrides ?? {})};
            delete caseOverrides.atEnd;
            if (c.G !== undefined) { caseOverrides.supportAdmittance = {'z': [[1, c.G, 0]], 'y': [[1, c.G, 0]]}; }
            // A case's own state: the parts its experiment had on (a player's hand, say) that the setup has off
            const setup = setupOf(bench, under, caseOverrides, c.on ?? []);
            const {modes} = noteModes(setup, m.string ?? 0, c.fret ?? m.fret ?? 0);
            const n = c.n ?? m.n, direction = c.direction ?? m.direction;
            const mode = modes.find((x) => x.n === n && x.direction === direction);
            const quantity = m.quantity;
            if (m.signal) { return pickupSignalCase(bench, under, setupOverrides, c, unknownEnds); }
            const model = quantity === 'Q' ? Math.PI * mode.frequency / mode.sigma : 30 / (mode.sigma * 20 / Math.LN10);
            // The decay rate's ratio, model over measured (Q and T30 both go as 1 / rate)
            const ratio = c[quantity] / model;
            const range = c.range ? c.range.map((r) => c[quantity] / r) : null;
            const models = [model, ...endModels.filter((x) => x).map((x) => x[cx])];
            const [lo, hi] = [Math.min(...models), Math.max(...models)];
            const unknown = endModels.some((x) => x);
            const unitsOver = models.map((x) => benchmarkUnits('decay', c[quantity] / x, thresholds));
            const unitsRange = unknown ? [Math.min(...unitsOver), Math.max(...unitsOver)] : undefined;
            const over = unknown ? ` - the model's ${lo.toFixed(0)} - ${hi.toFixed(0)} over the setup's unknowns` : '';
            return {'label': `${c.label ?? `fret ${c.fret ?? m.fret ?? 0} partial ${n} ${direction}`}${over}`, unitsRange, 'measured': c[quantity], 'model': model, quantity,
                'units': benchmarkUnits('decay', ratio, thresholds), 'rangeUnits': range ? range.map((r) => benchmarkUnits('decay', r, thresholds)) : null, 'error': `decay rate x${ratio.toFixed(2)}`};
        });
    },
    // The neck's modes from its construction (neck.mjs), like for like: each mode's frequency (the conductance the
    // model's mode has at the measured frequency, relative to its peak - the dead spot it would make on the measured
    // note) and its shape (the conductance's ratio at each measured point where the measured shape is at least the
    // threshold of its largest; the shape's scale the log-mean's), each in decay thresholds as if the coupling
    // dominated the decay - over the setup's unknowns' ends (one at a time)
    'neckBeam': (bench, under, setupOverrides = {}) => {
        const m = bench.measured;
        const setup = setupOf(bench, under, setupOverrides);
        const ends = setup.uncertain().filter((u) => setup.index.get(u.constant).constant.input === 'neckBeam').flatMap((u) => [u.low, u.high]);
        const variants = [setup, ...ends.map((end) => setup.with({'overrides': end, 'unvalidated': 'mark'}))];
        const beams = variants.map((variant) => guitarBeam((name) => variant.value(name), m.modes.length));
        const shapeRatios = (beam, k) => {
            const mode = beam.modes[k];
            const points = m.modes[k].shape.filter(([, y]) => y !== null && Math.abs(y) >= m.threshold);
            const model = points.map(([x]) => mode.phi(x * beam.nut));
            // (the sign: the model's at the measured largest point)
            const [xMax] = m.modes[k].shape.reduce((a, b) => (b[1] !== null && Math.abs(b[1]) > Math.abs(a[1]) ? b : a));
            const sign = Math.sign(mode.phi(xMax * beam.nut)) * Math.sign(m.modes[k].shape.find(([x]) => x === xMax)[1]);
            const same = points.map(([, y], px) => Math.sign(model[px] * sign) === Math.sign(y));
            const logs = points.map(([, y], px) => Math.log(Math.abs(model[px] / y))).filter((_, px) => same[px]);
            const scale = Math.exp(logs.reduce((sum, x) => sum + x, 0) / Math.max(logs.length, 1));
            // (a point of the opposite sign - a node on the wrong side of it - is the shape's worst: its conductance
            // a thousandth)
            return points.map(([x, y], px) => ({x, 'ratio': same[px] ? (model[px] / scale / y) ** 2 : 1e-3, y}));
        };
        const cases = [];
        m.modes.forEach((measured, k) => {
            const centre = beams[0].modes[k];
            // The frequency
            const deadSpot = (mode) => 1 / (1 + ((mode.frequency / measured.frequency - measured.frequency / mode.frequency) / (2 * mode.damping)) ** 2);
            const frequencyUnits = beams.map((beam) => benchmarkUnits('decay', deadSpot(beam.modes[k]), thresholds));
            const fs = beams.map((beam) => beam.modes[k].frequency);
            cases.push({
                'label': `${measured.label}'s frequency: ${measured.frequency} Hz measured, the model's ${centre.frequency.toFixed(1)} Hz (${Math.min(...fs).toFixed(0)} - ${Math.max(...fs).toFixed(0)} over the unknowns' ends; its damping ratio ${centre.damping.toFixed(4)})`,
                'measured': measured.frequency, 'model': centre.frequency, 'units': frequencyUnits[0], 'unitsRange': [Math.min(...frequencyUnits), Math.max(...frequencyUnits)],
                'error': `the frequency x${(centre.frequency / measured.frequency).toFixed(3)}`
            });
            // The shape: its worst point
            const worst = (beam) => shapeRatios(beam, k).reduce((a, b) => (benchmarkUnits('decay', b.ratio, thresholds) > benchmarkUnits('decay', a.ratio, thresholds) ? b : a));
            const shapeUnits = beams.map((beam) => benchmarkUnits('decay', worst(beam).ratio, thresholds));
            const w = worst(beams[0]);
            // (the read's error: the measured shape's point moved by it)
            const readUnits = [-1, 1].map((d) => benchmarkUnits('decay', w.ratio * (w.y / (w.y + d * m.readError * Math.sign(w.y))) ** 2, thresholds));
            cases.push({
                'label': `${measured.label}'s shape, its worst point (${(w.x * 100).toFixed(0)}% of the way to the nut: measured ${w.y.toFixed(2)}, the conductance x${w.ratio.toFixed(2)})`,
                'measured': w.y, 'model': w.ratio, 'units': shapeUnits[0], 'unitsRange': [Math.min(...shapeUnits), Math.max(...shapeUnits)],
                'rangeUnits': readUnits, 'error': `the conductance x${w.ratio.toFixed(2)}`
            });
        });
        return cases;
    },
    // The magnets' pull: Zollner's Fig. 4.49 - an Alnico-5 single coil's measured pull on the reference wire (its
    // "panel": the force, or its stiffness - Zollner's differentiation of it), at each distance; each as a string hears
    // it - the pull's error moves the setup's string's first partial's split (a pole at its position, at the distance),
    // in pitch thresholds. A distance outside the flux law's validated range is recorded, not judged.
    'magnetForce': (bench, under) => {
        const m = bench.measured;
        const setup = setupOf(bench, under);
        const [lo, hi] = m.validated;
        const quantity = m.panel === 'force' ? 'force' : 'stiffness';
        return m.points.map(([distance, measured]) => {
            const model = magnetForce(setup, m.wire, distance)[quantity];
            const at = setup.with({'overrides': {'pickupHeight': setup.value('pickupHeight').map(() => distance)}, 'unvalidated': 'mark'});
            const [split] = magnetSplit(at, m.hear, 0, [1]);
            // (the split is linear in the pull: the measured pull's split is the model's scaled)
            const units = (value) => Math.abs(1200 * Math.log2((split.frequency + split.shift) / (split.frequency + split.shift * value / model))) / thresholds.pitch.value;
            const inRange = distance >= lo - 1e-9 && distance <= hi + 1e-9;
            // (in mN, or mN/mm - N/m)
            const [unit, scale] = quantity === 'force' ? ['mN', 1e3] : ['mN/mm', 1];
            return {
                'label': `${(distance * 1e3).toFixed(1)} mm: ${(measured * scale).toFixed(1)} ${unit} measured, the model's ${(model * scale).toFixed(1)} (the reference E2's split ${split.shift.toFixed(3)} Hz)`,
                'measured': measured, model, 'units': units(measured), 'rangeUnits': [-1, 1].map((d) => units(measured + d * m.readError)),
                'error': `x${(model / measured).toFixed(3)}`, ...(inRange ? {} : {'verdict': 'out of range'})
            };
        });
    },
    // The magnets' pull's beat: a partial's split between the string's two directions (the beat Zollner read from a
    // partial's level), against the model's - its z mode's shift (magnet.mjs) - each as the partial's frequency's error,
    // in pitch thresholds, over the setup's unknowns' ends (one at a time), with the reading's error. A case outside the
    // flux law's validated range is recorded, not judged; one whose distance isn't stated is recorded with the distance
    // at which the model gives it.
    'magnetBeat': (bench, under, setupOverrides = {}) => {
        const m = bench.measured;
        const setup = setupOf(bench, under, setupOverrides);
        const ends = setup.uncertain().flatMap((u) => [u.low, u.high]);
        const variants = [setup, ...ends.map((end) => setup.with({'overrides': end, 'unvalidated': 'mark'}))];
        const [lo, hi] = setup.index.get('pickupHeight').constant.validated.range;
        const beatAt = (variant, n, distance = null) => {
            const at = distance === null ? variant : variant.with({'overrides': {'pickupHeight': [distance]}, 'unvalidated': 'mark'});
            const [split] = magnetSplit(at, 0, 0, [n]);
            return {'beat': -split.shift, 'frequency': split.frequency};
        };
        const units = (frequency, model, measured) => Math.abs(1200 * Math.log2((frequency + model) / (frequency + measured))) / thresholds.pitch.value;
        return m.cases.map((c) => {
            if (c.distance === null) {
                // (the distance at which the model gives the measured beat - by bisection: the beat falls with the distance)
                let near = 0.0002, far = 0.006;
                for (let k = 0; k < 50; k++) {
                    const mid = (near + far) / 2;
                    if (beatAt(setup, c.partial, mid).beat > c.beat) { near = mid; } else { far = mid; }
                }
                return {'label': `partial ${c.partial}, ${c.figure}: ${c.beat} Hz measured, its distance not stated - the model gives it at ${(near * 1e3).toFixed(2)} mm`,
                    'measured': c.beat, 'model': null, 'units': null, 'error': '-', 'verdict': 'not judged'};
            }
            const inRange = c.distance >= lo - 1e-9 && c.distance <= hi + 1e-9;
            const centre = beatAt(setup, c.partial, c.distance);
            const label = `partial ${c.partial} at ${(c.distance * 1e3).toFixed(1)} mm, ${c.figure}`;
            if (!inRange) {
                return {'label': `${label} (outside the flux law's validated ${lo * 1e3} - ${hi * 1e3} mm)`, 'measured': c.beat, 'model': centre.beat,
                    'units': units(centre.frequency, centre.beat, c.beat), 'error': `x${(centre.beat / c.beat).toFixed(2)}`, 'verdict': 'out of range'};
            }
            const over = variants.map((variant) => { const b = beatAt(variant, c.partial); return {...b, 'units': units(b.frequency, b.beat, c.beat)}; });
            const beats = over.map((b) => b.beat), all = over.map((b) => b.units);
            return {
                'label': `${label}: the model's ${centre.beat.toFixed(3)} Hz (${Math.min(...beats).toFixed(3)} - ${Math.max(...beats).toFixed(3)} over the unknowns' ends)`,
                'measured': c.beat, 'model': centre.beat, 'units': all[0], 'unitsRange': [Math.min(...all), Math.max(...all)],
                'rangeUnits': [-1, 1].map((d) => units(centre.frequency, centre.beat, c.beat + d * c.readError)), 'error': `x${(centre.beat / c.beat).toFixed(2)}`
            };
        });
    },
    'inharmonicity': (bench, under) => {
        const setup = setupOf(bench, under);
        const s = stringConstants(setup, bench.measured.string);
        const f0 = s.f0;
        return [{'label': 'B', 'measured': bench.measured.B, 'model': s.B, 'units': benchmarkUnits('inharmonicity', {'model': s.B, 'measured': bench.measured.B, f0}, thresholds),
            'error': `B ${((s.B / bench.measured.B - 1) * 100).toFixed(1)}%`, 'rangeUnits': null}];
    },
    'circuit': (bench, under) => {
        const analog = (load) => circuitAnalog(under, load);
        return bench.measured.cases.map((c) => {
            const a = analog({'R': c.R, 'C': c.C});
            const h0 = Math.hypot(...circuitResponse(a, 0));
            const level = 20 * Math.log10(Math.hypot(...circuitResponse(a, c.f)) / h0);
            return {'label': c.label, 'measured': c.peak, 'model': level, 'units': benchmarkUnits('level', level - c.peak, thresholds), 'error': `${(level - c.peak).toFixed(1)} dB`, 'rangeUnits': null};
        });
    },
    // One guitar plucked lightly and strongly (the instrument under test, set as the paper's): each third-octave band's
    // rise, less the fundamental's, against the measured
    'dynamics': (bench, under, setupOverrides = {}) => {
        const m = bench.measured;
        // The setup's unknowns: the two plucks' forces, and the rest the instrument's constants, set as the setup's
        const unknowns = Object.fromEntries(bench.setupUncertain.map((u) => [u.name, setupOverrides[u.name] ?? u.value]));
        const {light: lightForce, strong: strongForce, ...constants} = unknowns;
        const forces = {'light': lightForce, 'strong': strongForce};
        const setup = under.with({'overrides': {...bench.overrides, ...constants}});
        // Each third-octave band's level over the note, as an analyzer gives it (its energy - strike.mjs's bands)
        const centres = [m.fundamental.band, ...m.cases.map((c) => c.band)];
        const plucked = {};
        const bandsOf = (force) => {
            const {samples, pluck} = renderNote(setup, m.string, m.fret, null, {force, 'seconds': m.seconds, contactResolution});
            plucked[force] = pluck ? `${pluck.force.toFixed(2)} N at ${pluck.direction.toFixed(0)} degrees, its fall ${(pluck.fall * 1e6).toFixed(0)} us` : `${force} N`;
            const levels = bands(samples, 44100, 0, m.seconds, centres);
            return (band) => levels[centres.indexOf(band)];
        };
        const light = bandsOf(forces.light), strong = bandsOf(forces.strong);
        const how = `plucked with ${plucked[forces.light]} and ${plucked[forces.strong]}`;
        const rise = (band) => strong(band) - light(band);
        const fundamental = rise(m.fundamental.band), measuredFundamental = m.fundamental.strong - m.fundamental.light;
        return m.cases.map((c) => {
            const measured = c.strong - c.light - measuredFundamental, model = rise(c.band) - fundamental;
            return {'label': `${c.band} Hz (the fundamental: measured +${measuredFundamental.toFixed(1)}, model +${fundamental.toFixed(1)} dB; ${how})`, measured, model,
                'units': benchmarkUnits('partialLevel', model - measured, thresholds), 'error': `${(model - measured).toFixed(1)} dB`, 'rangeUnits': null};
        });
    },
    // A pluck's release seen through the string, near its middle: the edges of its velocity's square wave. What the
    // release leaves on the string is its free edges' width (the first edge after the release - 90% to -90% of the
    // plateau, at the edge's steepest slope, which ringing doesn't fool); the first step's rise (10% to 90%) includes the
    // pick's slipping off, which the model's release (from rest) hasn't - it's information. The error: the audible
    // difference between the setup's note (its velocity there) at the model's release time and at the one whose free
    // edge is the measured.
    'release': (bench, under, setupOverrides = {}) => {
        const m = bench.measured;
        const setup = setupOf(bench, under, setupOverrides);
        const {velocity, shape, matching, units} = releaseNotes(bench, setup);
        const releaseTime = setup.value('releaseTime');
        const model = shape(velocity(releaseTime));
        const matched = matching(m.edge);
        const ms = (x) => `${(x * 1e3).toFixed(2)} ms`;
        return [{'label': `the first free edge (the release's first rise: measured ${ms(m.rise)}, model ${ms(model.rise)} - with the pick's slip); the release time that matches: ${ms(matched)}`,
            'measured': m.edge * 1e3, 'model': model.edge * 1e3, 'error': `release ${ms(releaseTime)} - its edge ${ms(model.edge)} against ${ms(m.edge)}`,
            'units': units(releaseTime, matched), 'rangeUnits': m.edgeRange.map((r) => units(releaseTime, matching(r)))}];
    },
    // The plectrum's pluck, like for like: the string's velocity beside its middle as the pick (the plectrum part - its
    // mechanics, set as the paper's mechanism) lets it go, read as the release benchmark reads it (its first rise, and
    // its first free edge). The error: the audible difference between the notes whose raised-cosine releases leave the
    // model's free edge and the measured one.
    'plectrum': (bench, under, setupOverrides = {}) => {
        const m = bench.measured;
        // The mechanism's angle and depth: those that give the measured detachment (plectrum.mjs), for this setup
        const given = setupOf(bench, under, setupOverrides);
        const fit = fitPluck(given, m, {'angle': given.value('pickAngle'), 'depth': given.value('pickDepth').mf});
        const setup = given.with({'overrides': {'pickAngle': fit.angle}});
        const {modes, s, L} = noteModes(setup, 0, 0);
        const pluck = plectrumPluck(setup, s, modes, L, L / 2, fit.depth, {'pickProbe': m.position});
        // Its velocity there (y - across, as Fig. 14's horizontal), on the pick and then free, at 100 kHz from the
        // force's peak (the release's start - the release benchmark's time 0)
        const yModes = modes.map((mode, mx) => [mode, mx]).filter(([mode]) => mode.direction === 'y');
        const phi = yModes.map(([mode]) => Math.sin(mode.k * m.position));
        const free = (time) => yModes.reduce((sum, [mode, mx], yx) => {
            const qq = pluck.q[mx], vv = pluck.v[mx], decay = Math.exp(-mode.sigma * time);
            const co = Math.cos(mode.omega * time), si = Math.sin(mode.omega * time);
            return sum + phi[yx] * decay * (vv * co - (mode.omega * qq + mode.sigma * (vv + mode.sigma * qq) / mode.omega) * si);
        }, 0);
        const onPick = pluck.probe.vy.length;
        const at = (time) => {
            const step = time / pluck.dt;
            if (step >= onPick) { return free(time - onPick * pluck.dt); }
            const kx = Math.max(0, Math.floor(step)), next = kx + 1 < onPick ? pluck.probe.vy[kx + 1] : free(0);
            return pluck.probe.vy[kx] + (next - pluck.probe.vy[kx]) * (step - kx);
        };
        const start = pluck.peak * pluck.dt;
        const samples = Float64Array.from({'length': Math.round(m.seconds * m.sampleRate)}, (unused, kx) => at(start + kx / m.sampleRate));
        const {shape, matching, units} = releaseNotes(bench, setup.with({'off': ['plectrum']}));
        const model = shape(samples);
        const matchedModel = matching(model.edge), matched = matching(m.edge);
        const ms = (x) => `${(x * 1e3).toFixed(2)} ms`;
        return [{'label': `the first free edge (the release's first rise: measured ${ms(m.rise)}, model ${ms(model.rise)}; the detachment: measured ${m.force} N at ${m.direction} degrees, model ${pluck.force.toFixed(3)} N at ${pluck.direction.toFixed(1)} - its angle ${fit.angle.toFixed(1)}, its depth ${(fit.depth * 1e3).toFixed(3)} mm); the raised-cosine releases that match: the model's ${ms(matchedModel)}, the measured ${ms(matched)}`,
            'measured': m.edge * 1e3, 'model': model.edge * 1e3, 'error': `its edge ${ms(model.edge)} against ${ms(m.edge)}`,
            'units': units(matchedModel, matched), 'rangeUnits': m.edgeRange.map((r) => units(matchedModel, matching(r)))}];
    },
    // A string striking obstacles, like for like: each case's pluck (its held displacement), rendered and described as the
    // measurement is (strike.mjs) - the glide (each time's fundamental re its own late one; its error the largest, in
    // Hz re the glide's threshold, 0.1 ERB) and each band's change from the first case, less the fundamental band's
    'strike': (bench, under, setupOverrides = {}) => strikeCases(bench, setupOf(bench, under, setupOverrides)),
    // A plucked string's pitch over time: its fundamental traced (strike.mjs), relative to its own late one - each time's
    // difference from the measurement's, in Hz, in glide thresholds (0.1 ERB)
    'glide': (bench, under, setupOverrides = {}) => {
        const m = bench.measured;
        const setup = setupOf(bench, under, setupOverrides);
        const [render] = strikeRenders({...bench, 'measured': {...m, 'cases': [{'amplitude': m.amplitude}]}}, setup);
        const g = glide(render.samples, 44100, m.guess, m.glideTimes);
        const cents = (relative) => 1200 * Math.log2(1 + relative);
        const erb = 24.7 * (4.37 * m.analysis.reference / 1000 + 1);
        return m.glideTimes.map((time, tx) => {
            const measured = cents(m.analysis.glide[tx]), model = cents(g.relative[tx]);
            const hz = Math.abs(g.relative[tx] * g.reference - m.analysis.glide[tx] * m.analysis.reference);
            return {'label': `${(time * 1e3).toFixed(0)} ms (cents re the fundamental at 0.6 - 0.9 s)`, measured, model,
                'error': `${(model - measured).toFixed(2)} cents`, 'units': hz / erb / thresholds.glide.value, 'rangeUnits': null};
        });
    },
    // The frets' friction on the in-plane motion, like for like: a string over a point obstacle that touches it at rest,
    // plucked aside and along the obstacle - its in-plane displacement's rms in windows, at the sensor: the time by
    // which it has fallen to each level of its first window's (between the windows' centres), a decay time's error
    'friction': (bench, under, setupOverrides = {}) => {
        const m = bench.measured;
        const setup = setupOf(bench, under, setupOverrides);
        const str = stringConstants(setup, m.string), at = setup.value('pluckPosition');
        const force = Math.SQRT2 * m.amplitude * str.tension * str.length / (at * (str.length - at));
        const note = renderNote(setup, m.string, 0, null, {'noCircuit': true, 'noNonlinear': true, 'noAperture': true, 'output': 'sideways', contactResolution,
            force, 'seconds': m.window * m.rms.length, 'obstacles': m.obstacles, 'contactStiffness': m.contactStiffness, 'contactExponent': m.contactExponent});
        const size = Math.round(m.window * 44100);
        const model = m.rms.map((unused, wx) => Math.sqrt(note.samples.slice(wx * size, (wx + 1) * size).reduce((sum, y) => sum + y * y, 0) / size));
        const fall = (series, level) => {
            const wx = series.findIndex((value) => value <= level * series[0]);
            return wx === -1 ? null : (wx - 0.5 + (series[wx - 1] - level * series[0]) / (series[wx - 1] - series[wx])) * m.window;
        };
        const percent = (series) => series.map((value) => (100 * value / series[0]).toFixed(0)).join(' ');
        return m.levels.map((level, lx) => {
            const measured = fall(m.rms, level), time = fall(model, level) ?? m.window * m.rms.length;
            return {'label': `the in-plane motion's fall to ${(100 * level).toFixed(0)}% (ms)${lx ? '' : ` - its rms by a period (${(m.window * 1e3).toFixed(1)} ms), % of the first: measured ${percent(m.rms)}; the model ${percent(model)}`}`,
                'measured': measured * 1e3, 'model': time * 1e3, 'error': `decay time x${(time / measured).toFixed(2)}`,
                'units': benchmarkUnits('decay', measured / time, thresholds), 'rangeUnits': null};
        });
    },
    // An isolated plain wire's partials (the plain strings' loss's check - plainloss.mjs): each band's mean T30 - the
    // wire's air friction, its bending loss (derived, at the instrument's friction angle and steel), and its supports'
    // loss (fitted to it - the wire's own), at the tension its inharmonicity gives
    'wire': (bench, under) => {
        const value = Object.assign((name) => under.value(name), {'range': (name) => under.spec.parts.plainLoss.constants[name].uncertainty.range});
        const {str, compliance} = fitPlainLoss(bench, value);
        const t30 = (frequency) => {
            const {air, bending, supports} = wireRates(str, value, frequency, under.value('plainLossAngle'), compliance);
            return 3 * Math.LN10 / 2 / (air + bending + supports);
        };
        const bands = [150, 300, 600, 1200, 2400, 4800, 8000];
        const cases = [];
        bands.slice(0, -1).forEach((low, bx) => {
            const inBand = bench.measured.points.filter(([frequency]) => frequency >= low && frequency < bands[bx + 1]);
            if (!inBand.length) { return; }
            const mean = (pick) => Math.exp(inBand.reduce((sum, p) => sum + Math.log(pick(p)), 0) / inBand.length);
            const measured = mean(([, t]) => t), model = mean(([frequency]) => t30(frequency));
            const ratio = measured / model;
            cases.push({'label': `${low} - ${bands[bx + 1]} Hz (${inBand.length} partials)`, measured, model,
                'units': benchmarkUnits('decay', ratio, thresholds), 'rangeUnits': null, 'error': `decay rate x${ratio.toFixed(2)}`});
        });
        return cases;
    },
    // An assembled guitar's decays (a test - the guitar under test, set as the measurement): each curve's partials' T30
    // (one vertex per partial), against the model's fretboard-normal modes' - each band's mean (geometric). The
    // measured guitar is another build: its construction's choices that differ between builds - the neck's modes
    // (their frequencies moved together through their spread), the nut's fit, and the saddle's seating (each across its
    // range, BUILD_STEPS steps evenly in log) - are where any Strat's may be, and so is what stops its fretted curves'
    // strings (a capo's pad - the stopped end's absorption, across its range). One measured guitar is one build: each
    // guitar's curves (a curve's "guitar") are judged at one build for all of its bands - the builds under which the
    // most of its bands pass. A band passes if it passes under every build that ties for the most, fails if it fails
    // under every one, and is otherwise undecided; and whether it fails under every build of the whole spread is said.
    'decays': (bench, under, setupOverrides = {}) => {
        const m = bench.measured;
        const setup = under.with({'off': bench.off ?? [], 'overrides': {...bench.overrides, ...setupOverrides}});
        const spread = setup.on('neck') ? setup.spec.parts.neck.constants.neckModes.uncertainty.fields.frequency : 0;
        const scales = Array.from({'length': SPREAD_STEPS}, (_, kx) => 1 - spread + 2 * spread * kx / (SPREAD_STEPS - 1));
        // A build factor's steps (evenly in log across its range), or its value alone
        const factorSteps = (name, part) => {
            if (!setup.has(name) || !setup.on(part)) { return [null]; }
            const [lo, hi] = setup.constants().find((c) => c.name === name).uncertainty.range;
            return Array.from({'length': BUILD_STEPS}, (_, kx) => +(lo * (hi / lo) ** (kx / (BUILD_STEPS - 1))).toPrecision(6));
        };
        // (the stopped end's absorption only where a curve is fretted)
        const stops = m.curves.some((curve) => curve.fret > 0) ? factorSteps('stoppedEndAbsorption', 'stoppedEnd') : [null];
        const builds = [];
        for (const neck of scales) {
            for (const nutFit of factorSteps('nutFit', 'nut')) {
                for (const saddleSeating of factorSteps('saddleSeating', 'bridge')) {
                    for (const stoppedEndAbsorption of stops) {
                        builds.push({neck, nutFit, saddleSeating, stoppedEndAbsorption});
                    }
                }
            }
        }
        const variants = builds.map(({neck, nutFit, saddleSeating, stoppedEndAbsorption}) => setup.with({'overrides': {
            ...(neck === 1 ? {} : {'neckModes': setup.value('neckModes').map((mode) => ({...mode, 'frequency': mode.frequency * neck}))}),
            ...(nutFit === null ? {} : {nutFit}),
            ...(saddleSeating === null ? {} : {saddleSeating}),
            ...(stoppedEndAbsorption === null ? {} : {stoppedEndAbsorption})
        }}));
        const cases = [];
        for (const curve of m.curves) {
            const t30s = (inst) => {
                const {modes} = noteModes(inst, curve.string, curve.fret ?? 0);
                return new Map(modes.filter((x) => x.direction === 'z').map((x) => [x.n, 3 * Math.LN10 / 2 / x.sigma]));
            };
            const centre = t30s(setup), others = variants.map(t30s);
            const pairs = [];
            curve.points.forEach(([frequency, measured], px) => {
                const n = px + 1;
                if (frequency < m.bands.at(-1) && centre.has(n)) {
                    pairs.push({n, frequency, measured});
                }
            });
            m.bands.slice(0, -1).forEach((low, bx) => {
                const inBand = pairs.filter((p) => p.frequency >= low && p.frequency < m.bands[bx + 1]);
                if (!inBand.length) { return; }
                const mean = (pick) => Math.exp(inBand.reduce((sum, p) => sum + Math.log(pick(p)), 0) / inBand.length);
                const measured = mean((p) => p.measured), model = mean((p) => centre.get(p.n));
                const ratio = measured / model;
                const unitsAt = others.map((t30) => benchmarkUnits('decay', measured / mean((p) => t30.get(p.n)), thresholds));
                cases.push({'label': `${curve.label}: ${low} - ${m.bands[bx + 1]} Hz (partials ${inBand[0].n} - ${inBand.at(-1).n})`, measured, model,
                    'units': benchmarkUnits('decay', ratio, thresholds), 'rangeUnits': null, unitsAt, 'guitar': curve.guitar, 'error': `decay rate x${ratio.toFixed(2)}`});
            });
        }
        const span = (list) => [Math.min(...list), Math.max(...list)];
        for (const guitar of new Set(cases.map((c) => c.guitar))) {
            const its = cases.filter((c) => c.guitar === guitar);
            const passes = builds.map((build, bx) => its.filter((c) => c.unitsAt[bx] <= 1).length);
            const best = builds.map((build, bx) => bx).filter((bx) => passes[bx] === Math.max(...passes));
            const chosen = best.map((bx) => builds[bx]);
            const ranges = Object.fromEntries(['neck', 'nutFit', 'saddleSeating', 'stoppedEndAbsorption'].map((key) => [key, chosen[0][key] === null ? null : span(chosen.map((b) => b[key]))]));
            for (const c of its) {
                const pass = best.filter((bx) => c.unitsAt[bx] <= 1).length;
                c.verdict = pass === best.length ? 'pass' : pass === 0 ? 'fail' : 'undecided';
                c.build = {'count': best.length, 'of': builds.length, ranges, 'units': span(best.map((bx) => c.unitsAt[bx])),
                    'least': Math.min(...c.unitsAt)};
            }
        }
        return cases;
    },
    'flux': (bench, under) => {
        const Delta = under.value('pickupFluxLaw').Delta;
        return bench.measured.cases.map((c) => {
            const G = Delta + c.d, N = 4096;
            let r1 = 0, i1 = 0, r2 = 0, i2 = 0;
            for (let k = 0; k < N; k++) {
                const ph = 2 * Math.PI * k / N, x = c.amplitude * Math.sin(ph), v = c.amplitude * Math.cos(ph);
                const e = v * (G / (G - x)) ** 2;
                r1 += e * Math.cos(ph); i1 += e * Math.sin(ph); r2 += e * Math.cos(2 * ph); i2 += e * Math.sin(2 * ph);
            }
            const level = 20 * Math.log10(Math.hypot(r2, i2) / Math.hypot(r1, i1));
            return {'label': `${(c.amplitude * 1e3).toFixed(2)} mm at ${(c.d * 1e3).toFixed(1)} mm`, 'measured': c.level, 'model': level,
                'units': benchmarkUnits('partialLevel', level - c.level, thresholds), 'error': `${(level - c.level).toFixed(1)} dB`, 'rangeUnits': null};
        });
    }
};

// A strike benchmark's renders - each case's displacement at the sensor (m), its force set so that it holds the case's
// displacement at the pluck point (the stretched string's, two corrections), and the model's options - at the contact's
// converged resolution
export function strikeRenders(bench, setup, options = {}) {
    const m = bench.measured;
    const str = stringConstants(setup, m.string);
    const at = setup.value('pluckPosition'), length = str.length * 2 ** (-m.fret / 12);
    const base = {'noCircuit': true, 'noNonlinear': true, 'noAperture': true, 'direction': 'z', 'output': 'displacement', contactResolution, ...options};
    return m.cases.map((c) => {
        let force = c.amplitude * str.tension * length / (at * (length - at));
        for (let pass = 0; pass < 2; pass++) {
            const held = renderNote(setup, m.string, m.fret, null, {...base, force, 'seconds': 1 / 44100}).static.deflection;
            force *= c.amplitude / Math.abs(held);
        }
        return renderNote(setup, m.string, m.fret, null, {...base, force, 'seconds': m.seconds});
    });
}

// The ensemble's realizations of a strike benchmark's setup: each fret's height moved by up to the jitter (seeded - the
// first is the setup's own)
function strikeEnsemble(bench, setup) {
    const m = bench.measured;
    let seed = 12345;
    const random = () => {
        seed = (seed * 1103515245 + 12345) % 2147483648;
        return seed / 2147483648;
    };
    const profile = setup.value('fretProfile');
    return Array.from({'length': m.realizations}, (_, rx) => setup.with({'overrides': {
        'fretProfile': profile.map(([xx, gap]) => [xx, gap + (rx === 0 ? 0 : (2 * random() - 1) * m.profileJitter)])
    }}));
}

function strikeCases(bench, setup) {
    const m = bench.measured;
    const sampleRate = 44100;
    const describeCase = (u) => {
        const g = glide(u, sampleRate, m.guess, m.glideTimes);
        return {'reference': g.reference, 'glide': g.relative, 'bands': bands(u, sampleRate, m.bandSpan[0], m.bandSpan[1], m.bandCentres)};
    };
    // Each realization's quantities: per case after the first, its glide's first plateau, its glide's mean after it (%),
    // and its bands' changes from the first case, less the fundamental band's (dB)
    const [first, ...rest] = m.cases.map((c) => c.name);
    const quantities = (described) => Object.fromEntries(rest.map((name) => {
        const d = described[name], a = described[first];
        return [name, {
            'plateau': d.glide[0] * 100,
            'mean': d.glide.slice(1).reduce((sum, value) => sum + value, 0) / (d.glide.length - 1) * 100,
            'reference': d.reference,
            'bands': d.bands.map((level, bx) => level - a.bands[bx] - (d.bands[0] - a.bands[0]))
        }];
    }));
    const measured = quantities(m.analysis);
    const ensemble = strikeEnsemble(bench, setup).map((variant) => {
        const renders = strikeRenders(bench, variant);
        return quantities(Object.fromEntries(m.cases.map((c, cx) => [c.name, describeCase(renders[cx].samples)])));
    });
    const out = [];
    const compare = (label, name, get, units) => {
        const values = ensemble.map((q) => get(q[name]));
        const mean = values.reduce((sum, value) => sum + value, 0) / values.length;
        const low = Math.min(...values), high = Math.max(...values), value = get(measured[name]);
        out.push({'label': `${name}: ${label} (the ensemble ${low.toFixed(1)} to ${high.toFixed(1)})`, 'measured': value, 'model': mean,
            'error': `${(mean - value).toFixed(1)}`, 'units': units(mean - value), 'rangeUnits': [units(low - value), units(high - value)]});
    };
    for (const name of rest) {
        const reference = measured[name].reference;
        const glideUnits = (percent) => Math.abs(percent / 100 * reference) / (24.7 * (4.37 * reference / 1000 + 1)) / thresholds.glide.value;
        compare(`the glide's first plateau, at ${(m.glideTimes[0] * 1e3).toFixed(0)} ms (%)`, name, (q) => q.plateau, glideUnits);
        compare(`the glide's mean, ${(m.glideTimes[1] * 1e3).toFixed(0)} - ${(m.glideTimes[m.glideTimes.length - 1] * 1e3).toFixed(0)} ms (%)`, name, (q) => q.mean, glideUnits);
        m.bandCentres.forEach((centre, bx) => {
            if (bx > 0) {
                compare(`${centre} Hz's change over ${first}, less ${m.bandCentres[0]} Hz's (dB)`, name, (q) => q.bands[bx],
                    (dB) => benchmarkUnits('partialLevel', dB, thresholds));
            }
        });
    }
    return out;
}

// A benchmark's result - an experimental part's, cached
const benchmarkResult = (bench, under, setupOverrides = {}) => (experimentalOf(bench)
    ? cachedResult(['benchmark', bench, under.resolved(), setupOverrides], () => runBenchmark(bench, under, setupOverrides))
    : runBenchmark(bench, under, setupOverrides));

function runBenchmark(bench, under, setupOverrides = {}) {
    // (a loud regime's benchmark plays the instrument with its frets on)
    const all = EVALUATORS[bench.kind](bench, bench.regime === 'c' ? under.with({'on': ['frets']}) : under, setupOverrides);
    // (a case outside the model's validated range, or whose quantity isn't stated, is recorded - not judged)
    const RECORDED = ['out of range', 'not judged'];
    const cases = all.filter((c) => !RECORDED.includes(c.verdict));
    const within = cases.filter((c) => c.units <= 1).length;
    // A case the measurement can't decide: its own interval reaches beyond the threshold, and the model is inside it
    // A case's verdict. Over the paper's unstated quantities (a case's unitsRange): it passes only if it's within the
    // threshold across their whole range, fails only if it's beyond it across the whole range, and is undecided
    // otherwise - not evidence. Without them: within (or within another build's spread) passes; beyond it fails,
    // unless the measurement's own interval reaches the model (undecided).
    for (const c of cases.filter((x) => !x.verdict)) {
        if (c.unitsRange) {
            c.verdict = c.unitsRange[1] <= 1 ? 'pass' : c.unitsRange[0] > 1 ? 'fail' : 'undecided';
        } else if (c.units <= 1) {
            c.verdict = 'pass';
        } else {
            c.verdict = c.rangeUnits && c.rangeUnits.some((r) => r >= c.units) ? 'undecided' : 'fail';
        }
    }
    const verdicts = (v) => cases.filter((c) => c.verdict === v).length;
    const undecided = verdicts('undecided');
    // (an assembled guitar's test: each guitar's builds)
    const builds = cases.some((c) => c.build) ? Object.fromEntries([...new Set(cases.map((c) => c.guitar))].map((g) => [g, cases.find((c) => c.guitar === g).build])) : null;
    const sorted = cases.map((c) => c.units).sort((a, b) => a - b);
    const recorded = all.length - cases.length;
    return {'cases': all, within, undecided, 'passed': verdicts('pass'), 'failed': verdicts('fail'), builds, 'count': cases.length, ...(recorded ? {recorded} : {}),
        'median': sorted[sorted.length >> 1], 'worst': sorted[sorted.length - 1]};
}

// ---- The run
const results = {'instrument': instrumentName, 'experimental': [...opted], 'exact': [], 'benchmarks': {}, 'importance': {}, 'uncertainty': {}};
say(`# Workbench run - ${instrumentName}, ${new Date(started).toISOString()}`);
say(`\nThe main model (regimes (a) and (b))${opted.size ? `, and the experimental parts ${[...opted].join(', ')}` : ` only - the experimental parts not run (${EXPERIMENTAL.map((part) => `--${part}`).join(', ')})`}`);

if (onlyBenchmark !== null) {
    const bench = JSON.parse(read(`${HERE}benchmarks/${onlyBenchmark}.json`));
    const setupAt = process.argv.indexOf('--setup');
    console.log(JSON.stringify(runBenchmark(bench, inst, setupAt === -1 ? {} : JSON.parse(process.argv[setupAt + 1])), null, 1));
    process.exit(0);
}

say('\n## Exact cases\n');
const limits = inst.has('contactLimit') ? await contactLimits(inst, {'recompute': process.argv.includes('--limits')}) : null;
const played = inst.has('contactLimitPlayed') ? await playedLimits(inst, {'recompute': process.argv.includes('--limits')}) : null;
if (limits) { say(`The contact limits: ${contactLimitsStatus()} (limits.json)${played ? `; the played limits: ${contactLimitsStatus('played')} (limitsPlayed.json)` : ''}\n`); }
results.exact = (opted.has('frets')
    ? await cachedResult(['exact', inst.resolved()], () => exactCases(inst, () => {}, limits, {'frets': true, played}))
    : exactCases(inst, () => {}, limits, {played})).map(({name, pass, detail}) => ({name, pass, detail}));
for (const c of results.exact) { say(`- ${c.pass ? 'PASS' : 'FAIL'} ${c.name}\n  - ${c.detail}`); }
if (!opted.has('frets')) { say('- (10 - 12 and 18, the frets\' own cases: --frets)'); }

// What plays is the model: the library's instrument's data is this instrument file's, resolved (module.mjs), and its
// notes are the exact renders (fidelity.mjs checks every note)
if (instrumentName === 'strat') {
    const {electricGuitarModel} = await import('../../lib/instruments/electricGuitarModel.js');
    const {values, on} = inst.resolved();
    const same = JSON.stringify({values, on}) === JSON.stringify({'values': electricGuitarModel.data.values, 'on': electricGuitarModel.data.on});
    results.plays = same;
    say(`- ${same ? 'PASS' : 'FAIL'} what plays: the library's instrument's data is this file's${same ? '' : ' - run module.mjs'}`);
}

say('\n## Benchmarks (errors in thresholds - 1 is the threshold of hearing)\n');
const allBenches = benchmarkFiles.map((name) => JSON.parse(read(`${HERE}benchmarks/${name}`)));
const benches = allBenches.filter((bench) => !experimentalOf(bench) || opted.has(experimentalOf(bench)))
    .sort((a, b) => a.regime.localeCompare(b.regime) || a.name.localeCompare(b.name));
let regimeHeading = null;
for (const bench of benches) {
    if (bench.regime !== regimeHeading) {
        regimeHeading = bench.regime;
        say(`## Regime (${bench.regime}) - its benchmarks\n`);
    }
    const r = await benchmarkResult(bench, inst);
    // The setup's own uncertainty (a constant of the paper's that it doesn't state): each end
    const ends = {};
    if (bench.setup) {
        for (const u of new Instrument(bench.setup, {}, [], (bench.measured.cases ?? []).flatMap((c) => c.on ?? [])).uncertain()) {
            ends[u.label] = await Promise.all(['low', 'high'].map(async (end) => (await benchmarkResult(bench, inst, u[end])).worst));
        }
    }
    // A setup that's the instrument under test has its own uncertain quantities (a force the paper didn't measure)
    for (const u of bench.setupUncertain ?? []) {
        ends[u.label] = await Promise.all(u.range.map(async (value) => (await benchmarkResult(bench, inst, {[u.name]: value})).worst));
    }
    results.benchmarks[bench.name] = {...r, 'setupEnds': ends, 'paper': bench.paper, 'tests': Object.keys(bench.tests ?? {}), 'regime': bench.regime, 'role': bench.role ?? null};
    const range = ([lo, hi], digits = 3) => (lo === hi ? `x${lo.toFixed(digits)}` : `x${lo.toFixed(digits)} - ${hi.toFixed(digits)}`);
    const buildOf = (b) => `${b.count} of ${b.of} builds tie - neck x${range(b.ranges.neck).slice(1)}${b.ranges.nutFit ? `, nut fit ${range(b.ranges.nutFit, 2)}` : ''}${b.ranges.saddleSeating ? `, saddle seating ${range(b.ranges.saddleSeating, 2)}` : ''}${b.ranges.stoppedEndAbsorption ? `, the stopped end's absorption ${range(b.ranges.stoppedEndAbsorption, 2)}` : ''}`;
    const spread = r.builds ? `; each guitar at one build - ${Object.entries(r.builds).map(([g, b]) => `${g}: ${buildOf(b)}`).join('; ')}` : '';
    say(`### ${bench.name}${bench.role ? ` (${ROLES[bench.role]})` : ''} - ${r.passed} pass, ${r.failed} fail, ${r.undecided} undecided, of ${r.count}${r.recorded ? ` (and ${r.recorded} recorded, not judged)` : ''} (${r.within} within the threshold at the centre${spread}); median ${r.median.toFixed(2)}, worst ${r.worst.toFixed(2)}`);
    say(`${bench.paper}${Object.keys(bench.tests ?? {}).length ? ` - tests ${Object.keys(bench.tests).join(', ')}` : ''}`);
    for (const [label, [lo, hi]] of Object.entries(ends)) { say(`- the setup's ${label} at its ends: worst ${lo.toFixed(2)} / ${hi.toFixed(2)}`); }
    say('');
    say('| case | measured | model | error | thresholds |');
    say('|---|---|---|---|---|');
    for (const c of r.cases) {
        const fmt = (x) => (typeof x === 'number' ? (Math.abs(x) >= 100 ? x.toFixed(0) : Math.abs(x) >= 1 ? x.toFixed(2) : x.toExponential(2)) : x);
        const interval = c.rangeUnits ? ` (its interval ${c.rangeUnits.map((x) => x.toFixed(1)).join(' to ')})` : '';
        const neck = c.build ? ` (at its guitar's builds: ${c.build.units.map((x) => x.toFixed(2)).join(' - ')}; across the whole spread at least ${c.build.least.toFixed(2)}${c.build.least > 1 ? ' - fails under every build' : ''})` : '';
        const over = c.unitsRange ? ` (over the unknowns ${c.unitsRange.map((x) => x.toFixed(2)).join(' - ')})` : '';
        say(`| ${c.label} | ${fmt(c.measured)} | ${c.model === null ? '-' : fmt(c.model)} | ${c.error} | ${c.units === null ? '-' : c.units.toFixed(2)}${interval}${neck}${over} - ${c.verdict} |`);
    }
    say('');
}

const skipped = allBenches.filter((bench) => experimentalOf(bench) && !opted.has(experimentalOf(bench)));
if (skipped.length) { say(`(not run - their experimental parts' flags: ${skipped.map((bench) => `${bench.name} --${experimentalOf(bench)}`).join(', ')})\n`); }

// The benchmarks are independent of each other: run again in the reverse order, every case is the same (the main
// model's - an experimental part's are cached)
{
    const again = [...benches].filter((bench) => !experimentalOf(bench)).reverse().map((bench) => [bench.name, runBenchmark(bench, inst).cases]);
    const same = again.every(([name, cases]) => JSON.stringify(cases) === JSON.stringify(results.benchmarks[name].cases));
    results.orderIndependent = same;
    say(`- ${same ? 'PASS' : 'FAIL'} the benchmarks run in the reverse order give identical results\n`);
}

const centre = await notesOf(inst);
// Which notes strike the frets, and when - each note's strikes (a fret's contact begun) in spans of time, its ensemble's
// mean; a note is struck at its attack only (all before 0.1 s), late (after 0.1 s, none after 1 s), or throughout
if (opted.has('frets')) {
    say(`## Regime (c) - which notes strike the frets, and when (strikes per span, the mean of ${ENSEMBLE} realizations)\n`);
    const spans = STRIKE_SPANS.slice(0, -1).map((from, k) => `${from}-${STRIKE_SPANS[k + 1]} s`);
    say(`| note | ${spans.join(' | ')} | regime |`);
    say(`|---|${spans.map(() => '---').join('|')}|---|`);
    results.regime = {};
    for (const [k, note] of NOTES.entries()) {
        if (note.regime !== 'c') { continue; }
        if (!struck(centre[k])) { results.regime[`${NAMES[note.ix]} fret ${note.fret} ${note.dynamic}`] = 'clean'; continue; }
        const {strikes} = await cachedResult(['strikes', note, inst.resolved()], async () => ({'strikes': (await ensembleOf(inst, note)).strikes}));
        const after = (time) => strikes.some((count, sx) => STRIKE_SPANS[sx] >= time && count >= 0.5);
        const regime = after(1) ? 'throughout' : after(0.1) ? 'late' : 'attack';
        results.regime[`${NAMES[note.ix]} fret ${note.fret} ${note.dynamic}`] = regime;
        say(`| ${NAMES[note.ix]} fret ${note.fret} ${note.dynamic} | ${strikes.map((count) => count.toFixed(0)).join(' | ')} | ${regime} |`);
    }
    const counts = {};
    for (const regime of Object.values(results.regime)) { counts[regime] = (counts[regime] ?? 0) + 1; }
    say(`\n${Object.entries(counts).map(([regime, count]) => `${regime}: ${count}`).join(', ')} (of ${NOTES.filter((note) => note.regime === 'c').length} notes)\n`);
}

say(`## Importance - each part switched off: how far the output moves (thresholds; the largest over frets 0, 5, 12 - each column a regime's: a, b${opted.has('frets') ? ', and c\'s dynamics' : ''})\n`);
for (const part of inst.switchable()) {
    results.importance[part] = await moved(inst, inst.with({'off': [part]}));
}
// An experimental part that's opted in (--magnet): switched on - how far the output moves
for (const part of ['magnet'].filter((name) => opted.has(name) && inst.parts().includes(name) && !inst.on(name))) {
    results.importance[`${part} (experimental - switched on)`] = await moved(inst, inst.with({'on': [part]}));
}
const cellNames = [];
for (const name of NAMES) { for (const label of LABELS) { cellNames.push(`${name} ${label}`); } }
const table = (rows) => {
    say(`| | ${cellNames.join(' | ')} | largest |`);
    say(`|---|${cellNames.map(() => '---').join('|')}|---|`);
    for (const [label, m] of rows) {
        const cells = cellNames.map((cell) => {
            const values = Object.entries(m.cells[cell] ?? {});
            if (!values.length) { return '-'; }
            const [attribute, units] = values.reduce((a, b) => (b[1] > a[1] ? b : a));
            return units < 0.1 ? '0' : `${units.toFixed(1)} ${ABBREVIATIONS[attribute] ?? attribute}`;
        });
        say(`| ${label} | ${cells.join(' | ')} | ${m.worst.units.toFixed(1)} ${m.worst.attribute ?? ''} (${m.worst.note ?? ''}) |`);
    }
};
const ABBREVIATIONS = {'pitch': 'P', 'glide': 'G', 'inharmonicity': 'B', 'decay': 'D', 'decayLate': 'DL', 'level': 'L', 'spectrum': 'S', 'onset': 'O'};
// The ensemble's floor: a note that strikes the frets is judged by its ensemble, and two independent ensembles of the
// same note differ by this much - a movement under it, on such a note, is the ensemble's, not the part's
if (opted.has('frets')) {
    results.importance[`(the ensemble's floor: two independent ensembles of ${ENSEMBLE})`] = await cachedResult(['floor', NOTES, inst.resolved()], async () => {
        const pairs = await Promise.all(NOTES.map(async (note, k) => (struck(centre[k])
            ? Promise.all([ensembleOf(inst, note, 1), ensembleOf(inst, note, 2)]) : [centre[k], centre[k]])));
        return movement(pairs.map((p) => p[0]), pairs.map((p) => p[1]));
    });
}
table(Object.entries(results.importance));
say(`\n(each cell: the largest attribute's thresholds, and which - ${Object.entries(ABBREVIATIONS).map(([k, v]) => `${v} ${k}`).join(', ')})`);
say('\n## Uncertainty - each constant at its range\'s ends: how far the output moves, and each benchmark that tests it\n');
const rows = [];
// (the main model's constants - and the frets', which regime (c) plays, with --frets)
for (const u of (opted.has('frets') ? inst.with({'on': ['frets']}) : inst).uncertain()) {
    const ends = {};
    for (const end of ['low', 'high']) {
        const variant = inst.with({'overrides': u[end]});
        const m = await moved(inst, variant);
        const benchMoves = {};
        for (const bench of benches.filter((b) => u.constant in (b.tests ?? {}))) {
            benchMoves[bench.name] = (await benchmarkResult(bench, variant)).worst;
        }
        ends[end] = {...m, 'benchmarks': benchMoves};
    }
    const worst = ends.low.worst.units >= ends.high.worst.units ? ends.low : ends.high;
    const constant = inst.constants().find((c) => c.name === u.constant);
    const kind = u.status === 'player' ? 'gesture' : constant.kind ?? 'property';
    results.uncertainty[u.label] = {'part': u.part, 'status': u.status, kind, 'measurement': constant.measurement ?? null, 'basis': u.basis, ends};
    rows.push([u.label, worst, ends, kind]);
}
say('The properties of the materials and the parts (an audible range needs a stated measurement):\n');
table(rows.filter((row) => row[3] === 'property').map(([label, worst]) => [label, worst]));
say('\nThe construction\'s choices (ours to specify - each a stated value that a real guitar has; exempt):\n');
table(rows.filter((row) => row[3] === 'construction').map(([label, worst]) => [label, worst]));
say('\nThe player\'s gesture (a performance\'s, not the guitar\'s - its range is what players do, not an uncertainty to measure away):\n');
table(rows.filter((row) => row[3] === 'gesture').map(([label, worst]) => [label, worst]));
say('\nBenchmarks that test an uncertain constant - their worst error at its ends (thresholds):\n');
for (const [label, , ends] of rows) {
    const names = Object.keys(ends.low.benchmarks);
    if (!names.length) { continue; }
    say(`- ${label}: ${names.map((name) => `${name} ${ends.low.benchmarks[name].toFixed(2)} (low) / ${ends.high.benchmarks[name].toFixed(2)} (high), centre ${results.benchmarks[name].worst.toFixed(2)}`).join('; ')}`);
}

// ---- The main model's contact limits, and regime (a) on the plain strings - the first milestone's own result
say('\n## The contact limits - the largest pluck that reaches no fret (N; limits.mjs - a stronger one is refused)\n');
{
    const limits = inst.value('contactLimit');
    say(`| string | open | fret 5 | fret 12 | lowest (its fret) |`);
    say('|---|---|---|---|---|');
    limits.forEach((row, ix) => {
        const lowest = Math.min(...row);
        say(`| ${NAMES[ix]} | ${row[0].toFixed(2)} | ${row[5].toFixed(2)} | ${row[12].toFixed(2)} | ${lowest.toFixed(2)} (${row.indexOf(lowest)}) |`);
    });
    if (inst.has('contactLimitPlayed')) {
        const [angle, pluckAt] = inst.value('contactLimitGesture');
        say(`\nThe played limits - at the player's own gesture (${angle} degrees, ${pluckAt * 100} cm from the bridge), which the playing instrument's notes are all plucked at (N):\n`);
        say(`| string | open | fret 5 | fret 12 | lowest (its fret) |`);
        say('|---|---|---|---|---|');
        inst.value('contactLimitPlayed').forEach((row, ix) => {
            const lowest = Math.min(...row);
            say(`| ${NAMES[ix]} | ${row[0].toFixed(2)} | ${row[5].toFixed(2)} | ${row[12].toFixed(2)} | ${lowest.toFixed(2)} (${row.indexOf(lowest)}) |`);
        });
        const forces = inst.value('pluckForce'), all = inst.value('contactLimitPlayed').flat();
        say(`\nNotes plucked at their dynamic's own force (within the played limit), of ${all.length}: ${Object.entries(forces).map(([dyn, force]) =>
            `${dyn} (${force} N) ${all.filter((x) => x >= force).length}`).join(', ')} - the others at their limit, made louder`);
    }
}
say('\n## Regime (a), the plain strings (E4, B3, G3)\n');
{
    const plainCells = PLAIN.map((ix) => `${NAMES[ix]} a`);
    const largestIn = (m, cells) => Math.max(0, ...cells.flatMap((cell) => Object.values(m.cells[cell] ?? {})));
    const largest = (m) => largestIn(m, plainCells);
    const regimeA = Object.entries(results.benchmarks).filter(([, x]) => x.regime === 'a');
    const count = (cases) => {
        const v = (x) => cases.filter((c) => c.verdict === x).length;
        return `${v('pass')} pass, ${v('fail')} fail, ${v('undecided')} undecided, of ${cases.length}`;
    };
    const line = ([name, r]) => {
        // (a benchmark whose cases each test the coupling or another's string's own loss: the plain strings need the
        // coupling's)
        const judged = r.cases.some((c) => c.dominant) ? r.cases.filter((c) => c.dominant === 'coupling') : r.cases;
        const others = r.cases.filter((c) => c.dominant && c.dominant !== 'coupling');
        const failing = judged.filter((c) => c.verdict === 'fail');
        const scope = others.length ? 'the coupling\'s cases: ' : '';
        const rest = others.length ? `; (not the plain strings': its own string's loss, ${count(others)})` : '';
        const status = failing.length ? 'FAIL' : judged.some((c) => c.verdict === 'pass') ? 'PASS' : 'NO DECIDED CASE';
        return `- ${status} ${name}: ${scope}${count(judged)}${rest}; worst at the centre ${r.worst.toFixed(2)}${failing.length ? ` - failing: ${failing.map((c) => `${c.label.split(' (')[0].split(' - ')[0]} ${c.units.toFixed(2)}`).join(', ')}` : ''}`;
    };
    say('Item 1 - the part-level benchmarks:\n');
    for (const entry of regimeA.filter(([, r]) => !r.role)) { say(line(entry)); }
    say('\nThe neck\'s coupling (the joints\' admittance, Paté\'s eq. 20) has no decided part-level test: every case where the coupling dominates the string\'s loss - Fleischer\'s, and Paté\'s with the capo or the hand - is undecided over its paper\'s unstated quantities, and Paté\'s two decided passes are the cases where the coupling is a small share of the loss (23% and 10% - his measured isolated Q dominates). Exact case 9 checks the formula against the coupled string\'s exact modes; the assembled Strats\' decays (zollner-strat-decays) are its only measured check.');
    say('\nItem 2 - the assembled guitars\' tests (judges only - another build\'s guitar, within the spread between builds - the neck\'s modes, the nut\'s fit, and the saddle\'s seating: one build for each measured guitar):\n');
    for (const entry of regimeA.filter(([, r]) => r.role === 'test')) { say(line(entry)); }
    say('\nNot counted - the formula\'s shape only (each run with its own fitted values), and input checks (the measurement an input came from):\n');
    for (const entry of regimeA.filter(([, r]) => r.role === 'form' || r.role === 'input')) { say(`${line(entry)} (${ROLES[entry[1].role]})`); }
    say('\nThe plain strings\' own loss is air\'s, and their bending\'s (plainLoss - derived, and off: under hearing on every gauge to the wire\'s 0.7 mm); the bending\'s input is Zollner\'s wire (an input check). The decay is accounted for conditional on the build: the terminations above 1 kHz are construction choices, and the assembled Strats\' decays pass within the build spread - not an independent validation; a guitar\'s own saddles and nut slots, measured (rig/README.md section 9, rows 6 and 7), would test it on that guitar.');

    // Rule 10, across the regimes the main model plays: a part stays on if it's audible in any of them (any string)
    const regimeCells = (label) => NAMES.map((name) => `${name} ${label}`);
    const mainRegimes = Object.keys(REGIMES).filter((regime) => regime !== 'c');
    say('\nItem 8 - rule 10 across the main model\'s regimes (each part off: its largest movement on any string, in thresholds):\n');
    say(`| part | ${mainRegimes.map((regime) => `(${regime})`).join(' | ')} | the plain strings in (a) | |`);
    say(`|---|${mainRegimes.map(() => '---').join('|')}|---|---|`);
    results.rule10 = {};
    for (const [part, m] of Object.entries(results.importance).filter(([part]) => !part.startsWith('('))) {
        const per = Object.fromEntries(mainRegimes.map((regime) => [regime, largestIn(m, regimeCells(regime))]));
        const audible = mainRegimes.filter((regime) => per[regime] >= 1);
        results.rule10[part] = {...per, 'on': audible.length > 0};
        const verdict = audible.length ? `stays on - audible in ${audible.map((regime) => `(${regime})`).join(' and ')}` : 'under hearing in every regime the main model plays - to switch off';
        say(`| ${part} | ${mainRegimes.map((regime) => per[regime].toFixed(1)).join(' | ')} | ${largest(m).toFixed(1)} | ${verdict} |`);
    }

    const plainA = {
        'importance': Object.fromEntries(Object.entries(results.importance).map(([part, m]) => [part, largest(m)])),
        'uncertainty': Object.fromEntries(Object.entries(results.uncertainty).map(([label, u]) => [label,
            {'units': Math.max(largest(u.ends.low), largest(u.ends.high)), 'kind': u.kind, 'measurement': u.measurement}]))
    };
    results.plainA = plainA;
    const audible = (kind) => Object.entries(plainA.uncertainty).filter(([, u]) => u.kind === kind && u.units >= 1).sort((a, b) => b[1].units - a[1].units);
    say('\nItem 3 - the properties of the materials and the parts whose range is audible on these notes, and the measurement that would settle each:\n');
    for (const [label, u] of audible('property')) { say(`- ${u.measurement ? 'stated' : 'NONE'} ${label} ${u.units.toFixed(1)}${u.measurement ? ` - ${u.measurement}` : ' - no measurement stated'}`); }
    if (!audible('property').length) { say('- none'); }
    say(`\nThe construction's choices whose range is audible on these notes (exempt - each a stated value of a real guitar's): ${audible('construction').map(([label, u]) => `${label} ${u.units.toFixed(1)}`).join(', ') || 'none'}`);
    say(`\nImportance on these notes (thresholds): ${Object.entries(plainA.importance).sort((a, b) => b[1] - a[1]).map(([label, units]) => `${label} ${units.toFixed(1)}`).join(', ')}`);
}

// ---- What moved since the previous run
const RUNS = `${HERE}runs/`;
mkdirSync(RUNS, {'recursive': true});
// (the previous run with the same experimental parts - a run before the flags ran them all)
const sameParts = (name) => JSON.stringify(JSON.parse(read(`${RUNS}${name}/results.json`)).experimental ?? EXPERIMENTAL) === JSON.stringify([...opted]);
const previous = readdirSync(RUNS).filter((name) => existsSync(`${RUNS}${name}/results.json`) && sameParts(name)).sort().pop();
say('\n## Since the previous run\n');
if (previous) {
    const before = JSON.parse(read(`${RUNS}${previous}/results.json`));
    const beforeManifest = JSON.parse(read(`${RUNS}${previous}/manifest.json`));
    const changedFiles = Object.keys({...manifest.files, ...beforeManifest.files}).filter((file) => manifest.files[file] !== beforeManifest.files[file]);
    say(`Previous: ${previous}. Files changed: ${changedFiles.join(', ') || 'none'}`);
    const moved = [];
    for (const c of results.exact) {
        const b = before.exact.find((x) => x.name === c.name);
        if (!b) { moved.push(`exact: new - ${c.name} (${c.pass ? 'pass' : 'FAIL'})`); } else if (b.pass !== c.pass) { moved.push(`exact: ${c.name} ${b.pass ? 'pass' : 'FAIL'} -> ${c.pass ? 'pass' : 'FAIL'}`); }
    }
    for (const [name, r] of Object.entries(results.benchmarks)) {
        const b = before.benchmarks[name];
        if (!b) { moved.push(`benchmark ${name}: new (${r.within} of ${r.count}, worst ${r.worst.toFixed(2)})`); continue; }
        if (b.within !== r.within || Math.abs(b.worst - r.worst) > 0.05 || Math.abs(b.median - r.median) > 0.05) {
            const f = (x) => (typeof x === 'number' ? x.toFixed(2) : 'none');
            moved.push(`benchmark ${name}: ${b.within} -> ${r.within} of ${r.count} within; median ${f(b.median)} -> ${f(r.median)}; worst ${f(b.worst)} -> ${f(r.worst)}`);
        }
    }
    for (const kind of ['importance', 'uncertainty']) {
        for (const [label, r] of Object.entries(results[kind])) {
            const worstOf = (x) => (kind === 'importance' ? x.worst.units : Math.max(x.ends.low.worst.units, x.ends.high.worst.units));
            const b = before[kind][label];
            if (!b) { moved.push(`${kind} ${label}: new (${worstOf(r).toFixed(2)})`); continue; }
            if (Math.abs(worstOf(b) - worstOf(r)) > 0.1) { moved.push(`${kind} ${label}: ${worstOf(b).toFixed(2)} -> ${worstOf(r).toFixed(2)}`); }
        }
    }
    say(moved.length ? moved.map((line) => `- ${line}`).join('\n') : 'Nothing moved.');
} else {
    say('No previous run.');
}

const stats = pool.stats();
await pool.close();
const pruned = pool.prune();
const cachedResults = opted.size ? `; the experimental parts' results: ${cacheStats.computed} computed, ${cacheStats.cached} from the cache` : '';
say(`\n(${stats.rendered} notes rendered, ${stats.cached} from the cache${cachedResults}; ${((Date.now() - started) / 1000).toFixed(0)} s; ${pruned} unused notes pruned from the cache)`);
const stamp = new Date(started).toISOString().replace(/[:.]/g, '-');
mkdirSync(`${RUNS}${stamp}`, {'recursive': true});
writeFileSync(`${RUNS}${stamp}/manifest.json`, JSON.stringify(manifest, null, 1));
writeFileSync(`${RUNS}${stamp}/results.json`, JSON.stringify(results));
writeFileSync(`${RUNS}${stamp}/report.md`, `${log.join('\n')}\n`);
console.log(`-> runs/${stamp}/report.md`);
// A milestone's run is kept (committed - milestones/<name>/), so that its numbers can be checked without rendering
const milestone = process.argv.find((arg) => arg.startsWith('--milestone='))?.slice('--milestone='.length);
if (milestone) {
    mkdirSync(`${HERE}milestones/${milestone}`, {'recursive': true});
    for (const file of ['manifest.json', 'results.json', 'report.md']) {
        writeFileSync(`${HERE}milestones/${milestone}/${file}`, readFileSync(`${RUNS}${stamp}/${file}`));
    }
    console.log(`-> milestones/${milestone}/report.md`);
}
