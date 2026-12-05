// The workbench - one command runs everything: the exact cases, every benchmark (benchmarks/*.json), and the two tables
// (importance: each part switched off in turn; uncertainty: each constant moved across its range), every error and
// every movement in hearing's units (thresholds.json, audibility.mjs); then it compares the run with the previous one
// (what moved), and logs it with the files that produced it (runs/<time>/).
//
// Notes are rendered in parallel (worker.mjs) and cached by what made them (cache/notes/ - not kept; a run with nothing
// changed renders nothing).
//
// usage: node workbench.mjs [instrument]   (default: strat)  -> runs/<time>/report.md, results.json, manifest.json
//        node workbench.mjs [instrument] --benchmark <name> [--setup <json>]   (one benchmark only, its setup's constants
//            overridden - printed, no run is logged)

import {ENGINE_FILES, createPool} from './pool.mjs';
import {existsSync, mkdirSync, readFileSync, readdirSync, writeFileSync} from 'node:fs';
import {meanDescription, realizations, struck} from './ensemble.mjs';
import {STRIKE_SPANS} from './worker.mjs';
import {createHash} from 'node:crypto';
import {Instrument, instrumentPath, readInstrument} from './instrument.mjs';
import {benchmarkUnits, noteDistance, readThresholds} from './audibility.mjs';
import {circuitAnalog, circuitResponse, noteModes, plectrumPluck, renderNote, stringConstants} from '../../lib/instruments/stringModel.js';
import {bands, glide} from './strike.mjs';
import {describe} from './describe.mjs';
import {exactCases} from './exact.mjs';
import {fitPluck} from './plectrum.mjs';

const HERE = new URL('.', import.meta.url).pathname;
const NAMES = ['E4', 'B3', 'G3', 'D3', 'A2', 'E2'];
const DYNAMICS = ['pp', 'mf', 'ff'];
const FRETS = [0, 5, 12];
const SECONDS = 3;
const sha = (text) => createHash('sha256').update(text).digest('hex');
const read = (path) => readFileSync(path, 'utf8');

// The files that produce a run - their hashes are its log, and the engine's are its notes' cache key
const RUN_FILES = [...ENGINE_FILES, 'workbench.mjs', 'pool.mjs', 'ensemble.mjs', 'audibility.mjs', 'exact.mjs', 'thresholds.json'];
// The ensemble's size, for a note that strikes the frets (ensembleSize.mjs: from 16 to 32 its floor halves, and
// doubling 32 moves its mean by 0.5 thresholds or less on all but one note)
const ENSEMBLE = 32;

const only = process.argv.indexOf('--benchmark');
const onlyBenchmark = only === -1 ? null : process.argv[only + 1];
const instrumentName = (only === 2 ? null : process.argv[2]) ?? 'strat';
const inst = readInstrument(instrumentPath(instrumentName));
const thresholds = readThresholds();
const benchmarkFiles = readdirSync(`${HERE}benchmarks`).filter((name) => name.endsWith('.json')).sort();
const manifest = {
    'instrument': instrumentName,
    'files': Object.fromEntries([...RUN_FILES, `instruments/${instrumentName}.json`, ...benchmarkFiles.map((name) => `benchmarks/${name}`)]
        .map((file) => [file, sha(read(HERE + file)).slice(0, 16)]))
};
const started = Date.now();
const log = [];
const say = (line = '') => { log.push(line); console.log(line); };
const pool = createPool({'seconds': SECONDS});

// The notes of the tables: each string's frets, at each dynamic - for a variant of the instrument
const NOTES = [];
for (let ix = 0; ix < 6; ix++) { for (const fret of FRETS) { for (const dynamic of DYNAMICS) { NOTES.push({ix, fret, dynamic}); } } }
const notesOf = (variant) => Promise.all(NOTES.map(({ix, fret, dynamic}) => pool.note(variant, ix, fret, dynamic)));

// A note's ensemble (ensemble.mjs) - its realizations' mean description
const ensembleOf = async (variant, {ix, fret, dynamic}, seed = 1) =>
    meanDescription(await Promise.all(realizations(variant, ENSEMBLE, seed).map((v) => pool.note(v, ix, fret, dynamic))));

// Two variants' notes, to compare: each note's single renders, or - where either strikes the frets (chaotic) - their
// ensembles
async function comparable(centreVariant, otherVariant) {
    const [a, b] = await Promise.all([notesOf(centreVariant), notesOf(otherVariant)]);
    const pairs = await Promise.all(NOTES.map(async (note, k) => ((struck(a[k]) || struck(b[k]))
        ? Promise.all([ensembleOf(centreVariant, note), ensembleOf(otherVariant, note)]) : [a[k], b[k]])));
    return [pairs.map((pair) => pair[0]), pairs.map((pair) => pair[1])];
}
const moved = async (centreVariant, otherVariant) => movement(...await comparable(centreVariant, otherVariant));

// A variant's movement from the instrument, per string and dynamic - each attribute's largest over the frets, in
// thresholds; and its largest anywhere
function movement(centre, other) {
    const cells = {};
    let worst = {'units': 0, 'attribute': null, 'note': null};
    NOTES.forEach((note, k) => {
        const d = noteDistance(centre[k], other[k], thresholds, note);
        const cell = `${NAMES[note.ix]} ${note.dynamic}`;
        cells[cell] ??= {};
        for (const [attribute, units] of Object.entries(d)) {
            if (units === null) { continue; }
            cells[cell][attribute] = Math.max(cells[cell][attribute] ?? 0, units);
            if (units > worst.units) { worst = {units, attribute, 'note': `${NAMES[note.ix]} fret ${note.fret} ${note.dynamic}`}; }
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

const EVALUATORS = {
    // Each case's mode: its Q (pi f / sigma) or its T30 (30 dB / its decay), against the measured
    'modes': (bench, under, setupOverrides = {}) => {
        const m = bench.measured;
        return m.cases.map((c) => {
            const caseOverrides = {...setupOverrides, ...(c.overrides ?? {})};
            if (c.G !== undefined) { caseOverrides.supportAdmittance = {'z': [[1, c.G, 0]], 'y': [[1, c.G, 0]]}; }
            // A case's own state: the parts its experiment had on (a player's hand, say) that the setup has off
            const setup = setupOf(bench, under, caseOverrides, c.on ?? []);
            const {modes} = noteModes(setup, m.string ?? 0, c.fret ?? m.fret ?? 0);
            const n = c.n ?? m.n, direction = c.direction ?? m.direction;
            const mode = modes.find((x) => x.n === n && x.direction === direction);
            const quantity = m.quantity;
            const model = quantity === 'Q' ? Math.PI * mode.frequency / mode.sigma : 30 / (mode.sigma * 20 / Math.LN10);
            // The decay rate's ratio, model over measured (Q and T30 both go as 1 / rate)
            const ratio = c[quantity] / model;
            const range = c.range ? c.range.map((r) => c[quantity] / r) : null;
            return {'label': c.label ?? `fret ${c.fret ?? m.fret ?? 0} partial ${n} ${direction}`, 'measured': c[quantity], 'model': model, quantity,
                'units': benchmarkUnits('decay', ratio, thresholds), 'rangeUnits': range ? range.map((r) => benchmarkUnits('decay', r, thresholds)) : null, 'error': `decay rate x${ratio.toFixed(2)}`};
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
            const {samples, pluck} = renderNote(setup, m.string, m.fret, null, {force, 'seconds': m.seconds});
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
// displacement at the pluck point (the stretched string's, two corrections), and the model's options
export function strikeRenders(bench, setup, options = {}) {
    const m = bench.measured;
    const str = stringConstants(setup, m.string);
    const at = setup.value('pluckPosition'), length = str.length * 2 ** (-m.fret / 12);
    const base = {'noCircuit': true, 'noNonlinear': true, 'noAperture': true, 'direction': 'z', 'output': 'displacement', ...options};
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

function runBenchmark(bench, under, setupOverrides = {}) {
    const cases = EVALUATORS[bench.kind](bench, under, setupOverrides);
    const within = cases.filter((c) => c.units <= 1).length;
    // A case the measurement can't decide: its own interval reaches beyond the threshold, and the model is inside it
    const undecided = cases.filter((c) => c.units > 1 && c.rangeUnits && c.rangeUnits.some((r) => r >= c.units)).length;
    const sorted = cases.map((c) => c.units).sort((a, b) => a - b);
    return {cases, within, undecided, 'count': cases.length, 'median': sorted[sorted.length >> 1], 'worst': sorted[sorted.length - 1]};
}

// ---- The run
const results = {'instrument': instrumentName, 'exact': [], 'benchmarks': {}, 'importance': {}, 'uncertainty': {}};
say(`# Workbench run - ${instrumentName}, ${new Date(started).toISOString()}`);

if (onlyBenchmark !== null) {
    const bench = JSON.parse(read(`${HERE}benchmarks/${onlyBenchmark}.json`));
    const setupAt = process.argv.indexOf('--setup');
    console.log(JSON.stringify(runBenchmark(bench, inst, setupAt === -1 ? {} : JSON.parse(process.argv[setupAt + 1])), null, 1));
    process.exit(0);
}

say('\n## Exact cases\n');
results.exact = exactCases(inst, () => {}).map(({name, pass, detail}) => ({name, pass, detail}));
for (const c of results.exact) { say(`- ${c.pass ? 'PASS' : 'FAIL'} ${c.name}\n  - ${c.detail}`); }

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
const benches = benchmarkFiles.map((name) => JSON.parse(read(`${HERE}benchmarks/${name}`)));
for (const bench of benches) {
    const r = runBenchmark(bench, inst);
    // The setup's own uncertainty (a constant of the paper's that it doesn't state): each end
    const ends = {};
    if (bench.setup) {
        for (const u of new Instrument(bench.setup, {}, [], (bench.measured.cases ?? []).flatMap((c) => c.on ?? [])).uncertain()) {
            ends[u.label] = ['low', 'high'].map((end) => runBenchmark(bench, inst, u[end]).worst);
        }
    }
    // A setup that's the instrument under test has its own uncertain quantities (a force the paper didn't measure)
    for (const u of bench.setupUncertain ?? []) {
        ends[u.label] = u.range.map((value) => runBenchmark(bench, inst, {[u.name]: value}).worst);
    }
    results.benchmarks[bench.name] = {...r, 'setupEnds': ends, 'paper': bench.paper, 'tests': Object.keys(bench.tests ?? {})};
    say(`### ${bench.name} - ${r.within} of ${r.count} within the threshold${r.undecided ? `; ${r.undecided} more that the measurement can't decide` : ''}; median ${r.median.toFixed(2)}, worst ${r.worst.toFixed(2)}`);
    say(`${bench.paper}${Object.keys(bench.tests ?? {}).length ? ` - tests ${Object.keys(bench.tests).join(', ')}` : ''}`);
    for (const [label, [lo, hi]] of Object.entries(ends)) { say(`- the setup's ${label} at its ends: worst ${lo.toFixed(2)} / ${hi.toFixed(2)}`); }
    say('');
    say('| case | measured | model | error | thresholds |');
    say('|---|---|---|---|---|');
    for (const c of r.cases) {
        const fmt = (x) => (typeof x === 'number' ? (Math.abs(x) >= 100 ? x.toFixed(0) : Math.abs(x) >= 1 ? x.toFixed(2) : x.toExponential(2)) : x);
        say(`| ${c.label} | ${fmt(c.measured)} | ${fmt(c.model)} | ${c.error} | ${c.units.toFixed(2)}${c.rangeUnits ? ` (its interval ${c.rangeUnits.map((x) => x.toFixed(1)).join(' to ')})` : ''} |`);
    }
    say('');
}

// The benchmarks are independent of each other: run again in the reverse order, every case is the same
{
    const again = [...benches].reverse().map((bench) => [bench.name, runBenchmark(bench, inst).cases]);
    const same = again.every(([name, cases]) => JSON.stringify(cases) === JSON.stringify(results.benchmarks[name].cases));
    results.orderIndependent = same;
    say(`- ${same ? 'PASS' : 'FAIL'} the benchmarks run in the reverse order give identical results\n`);
}

const centre = await notesOf(inst);
// Which notes strike the frets, and when - each note's strikes (a fret's contact begun) in spans of time, its ensemble's
// mean; a note is struck at its attack only (all before 0.1 s), late (after 0.1 s, none after 1 s), or throughout
if (inst.on('frets')) {
    say(`## The frets - which notes strike them, and when (strikes per span, the mean of ${ENSEMBLE} realizations)\n`);
    const spans = STRIKE_SPANS.slice(0, -1).map((from, k) => `${from}-${STRIKE_SPANS[k + 1]} s`);
    say(`| note | ${spans.join(' | ')} | regime |`);
    say(`|---|${spans.map(() => '---').join('|')}|---|`);
    results.regime = {};
    for (const [k, note] of NOTES.entries()) {
        if (!struck(centre[k])) { results.regime[`${NAMES[note.ix]} fret ${note.fret} ${note.dynamic}`] = 'clean'; continue; }
        const {strikes} = await ensembleOf(inst, note);
        const after = (time) => strikes.some((count, sx) => STRIKE_SPANS[sx] >= time && count >= 0.5);
        const regime = after(1) ? 'throughout' : after(0.1) ? 'late' : 'attack';
        results.regime[`${NAMES[note.ix]} fret ${note.fret} ${note.dynamic}`] = regime;
        say(`| ${NAMES[note.ix]} fret ${note.fret} ${note.dynamic} | ${strikes.map((count) => count.toFixed(0)).join(' | ')} | ${regime} |`);
    }
    const counts = {};
    for (const regime of Object.values(results.regime)) { counts[regime] = (counts[regime] ?? 0) + 1; }
    say(`\n${Object.entries(counts).map(([regime, count]) => `${regime}: ${count}`).join(', ')} (of ${NOTES.length} notes)\n`);
}

say('## Importance - each part switched off: how far the output moves (thresholds; the largest over frets 0, 5, 12)\n');
for (const part of inst.switchable()) {
    results.importance[part] = await moved(inst, inst.with({'off': [part]}));
}
const cellNames = [];
for (const name of NAMES) { for (const dynamic of DYNAMICS) { cellNames.push(`${name} ${dynamic}`); } }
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
if (inst.on('frets')) {
    const pairs = await Promise.all(NOTES.map(async (note, k) => (struck(centre[k])
        ? Promise.all([ensembleOf(inst, note, 1), ensembleOf(inst, note, 2)]) : [centre[k], centre[k]])));
    results.importance[`(the ensemble's floor: two independent ensembles of ${ENSEMBLE})`] = movement(pairs.map((p) => p[0]), pairs.map((p) => p[1]));
}
table(Object.entries(results.importance));
say(`\n(each cell: the largest attribute's thresholds, and which - ${Object.entries(ABBREVIATIONS).map(([k, v]) => `${v} ${k}`).join(', ')})`);
// With the frets, a part can decide whether a note strikes them at all (a note at the edge of buzzing) - each part's own
// effect is read with the frets off, too
if (inst.on('frets')) {
    say('\nWith the frets off - each part\'s own effect, apart from whether a note strikes the frets:\n');
    const fretless = inst.with({'off': ['frets']});
    results.importanceFretless = {};
    for (const part of fretless.switchable()) {
        results.importanceFretless[part] = await moved(fretless, fretless.with({'off': [part]}));
    }
    table(Object.entries(results.importanceFretless));
}

say('\n## Uncertainty - each constant at its range\'s ends: how far the output moves, and each benchmark that tests it\n');
const rows = [];
for (const u of inst.uncertain()) {
    const ends = {};
    for (const end of ['low', 'high']) {
        const variant = inst.with({'overrides': u[end]});
        const m = await moved(inst, variant);
        const benchMoves = {};
        for (const bench of benches.filter((b) => u.constant in (b.tests ?? {}))) {
            benchMoves[bench.name] = runBenchmark(bench, variant).worst;
        }
        ends[end] = {...m, 'benchmarks': benchMoves};
    }
    const worst = ends.low.worst.units >= ends.high.worst.units ? ends.low : ends.high;
    results.uncertainty[u.label] = {'part': u.part, 'status': u.status, 'basis': u.basis, ends};
    rows.push([u.label, worst, ends, u.status]);
}
say('The guitar\'s constants:\n');
table(rows.filter((row) => row[3] !== 'player').map(([label, worst]) => [label, worst]));
say('\nThe player\'s gesture (a performance\'s, not the guitar\'s - its range is what players do, not an uncertainty to measure away):\n');
table(rows.filter((row) => row[3] === 'player').map(([label, worst]) => [label, worst]));
say('\nBenchmarks that test an uncertain constant - their worst error at its ends (thresholds):\n');
for (const [label, , ends] of rows) {
    const names = Object.keys(ends.low.benchmarks);
    if (!names.length) { continue; }
    say(`- ${label}: ${names.map((name) => `${name} ${ends.low.benchmarks[name].toFixed(2)} (low) / ${ends.high.benchmarks[name].toFixed(2)} (high), centre ${results.benchmarks[name].worst.toFixed(2)}`).join('; ')}`);
}

// ---- What moved since the previous run
const RUNS = `${HERE}runs/`;
mkdirSync(RUNS, {'recursive': true});
const previous = readdirSync(RUNS).filter((name) => existsSync(`${RUNS}${name}/results.json`)).sort().pop();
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
say(`\n(${stats.rendered} notes rendered, ${stats.cached} from the cache; ${((Date.now() - started) / 1000).toFixed(0)} s)`);
const stamp = new Date(started).toISOString().replace(/[:.]/g, '-');
mkdirSync(`${RUNS}${stamp}`, {'recursive': true});
writeFileSync(`${RUNS}${stamp}/manifest.json`, JSON.stringify(manifest, null, 1));
writeFileSync(`${RUNS}${stamp}/results.json`, JSON.stringify(results));
writeFileSync(`${RUNS}${stamp}/report.md`, `${log.join('\n')}\n`);
console.log(`-> runs/${stamp}/report.md`);
