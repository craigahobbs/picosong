// The workbench - one command runs everything: the exact cases, every benchmark (benchmarks/*.json), and the two tables
// (importance: each part switched off in turn; uncertainty: each constant moved across its range), every error and
// every movement in hearing's units (thresholds.json, audibility.js); then it compares the run with the previous one
// (what moved), and logs it with the files that produced it (runs/<time>/).
//
// Notes are rendered in parallel (worker.js) and cached by what made them (cache/notes/ - not kept; a run with nothing
// changed renders nothing).
//
// A run is of the main model: regimes (a) and (b). The experimental parts (README.md - off in the main model) are each
// opted into by a flag: --frets (regime (c): its notes and their ensembles, its benchmarks, the frets' exact cases, and
// the frets' constants), --plectrum (the plectrum's benchmark), --magnet (the magnets' benchmarks, and the part's
// importance switched on), --neckBeam (the neck's modes from its construction: a benchmark that takes three minutes, of a
// part that failed it and isn't in the guitar). Their results are cached by what made them
// (cache/results/ - not kept), so that a run with nothing of theirs changed doesn't wait on them.
//
// usage: node workbench.js [instrument] [--frets] [--plectrum] [--magnet] [--neckBeam] [--limits] [--milestone=<name>]   (default: strat)
//     -> runs/<time>/report.md, ... (and milestones/<name>/, kept)
// STRAT_CACHE=<folder> puts the caches elsewhere (a cold run's), STRAT_WORKERS=<n> sets the render workers' count (every core by
// default; 1 for one core).
// --limits computes the contact limits again (limits.js - otherwise its committed record, if its inputs match). A run
// that completes prunes the note cache of every note it didn't use (pool.js)
//        node workbench.js [instrument] --benchmark <name> [--setup <json>]   (one benchmark only, its setup's constants
//            overridden - printed, no run is logged: a second or so for most - what to try an idea with)

import {CACHE_ROOT, ENGINE_FILES, createPool} from './pool.js';
import {contactLimits, contactLimitsStatus, playedLimits} from './limits.js';
import {existsSync, mkdirSync, readFileSync, readdirSync, writeFileSync} from 'node:fs';
import {experimentalOf, runBenchmark} from './benchmark.js';
import {meanDescription, realizations, strikeRegime, struck} from './ensemble.js';
import {noteDistance, readThresholds} from './audibility.js';
import {runScript, scriptContext} from '../script.js';
import {Instrument, readInstrument} from './instrument.js';
import {STRIKE_SPANS} from './worker.js';
import {createHash} from 'node:crypto';
import {exactCases} from './exact.js';

const HERE = new URL('.', import.meta.url).pathname;
const NAMES = ['E4', 'B3', 'G3', 'D3', 'A2', 'E2'];
// The regimes (README.md): each one's notes' plucks - (a) soft: worker.js's REGIME_A_FORCE; (b) medium: each note's
// contact limit (the playing instrument's ff); (c) loud: the player's dynamics, with the frets on (experimental)
const EXPERIMENTAL = ['frets', 'plectrum', 'magnet', 'neckBeam'];
// A benchmark's role: a part-level benchmark (none - item 1 of the definition of done), or not one - 'form' (run with
// its own fitted values: it tests the formula's shape only), 'input' (the measurement the model's input came from: an
// input check), 'test' (an assembled guitar's: a judge only - item 2)
const ROLES = {'form': 'form: its own fitted values - the formula\'s shape only', 'input': 'input check', 'test': 'assembled-guitar test'};
const PLAIN = [0, 1, 2];
const FRETS = [0, 5, 12];
const SECONDS = 3;
const sha = (text) => createHash('sha256').update(text).digest('hex');
const read = (path) => readFileSync(path, 'utf8');

// The files that produce a run - their hashes are its log, and the engine's are its notes' cache key
const RUN_FILES = [...ENGINE_FILES, 'workbench.js', 'benchmark.js', 'magnet.js', '../eigen.js', 'beam.js', 'neck.js', 'pool.js', 'ensemble.js', 'audibility.js', 'exact.js', 'limits.js', 'plainloss.js',
    'plectrum.js', 'strike.js', 'thresholds.json', 'materials.json'];
// The ensemble's size, for a note that strikes the frets (ensembleSize.md: from 16 to 32 its floor halves, and
// doubling 32 moves its mean by 0.5 thresholds or less on all but one note)
const ENSEMBLE = 32;
const verdictOf = (pass) => (pass ? 'PASS' : 'FAIL');
const ABBREVIATIONS = {'pitch': 'P', 'glide': 'G', 'inharmonicity': 'B', 'decay': 'D', 'decayLate': 'DL', 'level': 'L', 'spectrum': 'S', 'onset': 'O'};

// A run. Its context's "strings", "frets", "seconds", and "ensemble" are the tables' notes and an ensemble's size - a
// smaller run's - and its "exact" is the exact cases' function
export async function main(args, context) {
    // (its pool's workers are closed however it ends - they'd keep a run that throws waiting)
    let pool = null;
    try {
        await run(args, context, (options) => { pool = createPool(options); return pool; });
    } finally {
        await pool?.close();
    }
}

async function run(args, context, openPool) {
    const {root, log, strings, frets, seconds, ensemble, exact} = {
        'strings': [0, 1, 2, 3, 4, 5], 'frets': FRETS, 'seconds': SECONDS, 'ensemble': ENSEMBLE, 'exact': exactCases, ...scriptContext(context)
    };
    const FOLDER = `${root}/strat/`;
    const option = (name) => (args.includes(name) ? args[args.indexOf(name) + 1] : null);
    const opted = new Set(EXPERIMENTAL.filter((part) => args.includes(`--${part}`)));
    const REGIMES = {'a': ['a'], 'b': ['b'], ...(opted.has('frets') ? {'c': ['pp', 'mf', 'ff']} : {})};
    const instrumentName = args.length && !args[0].startsWith('--') ? args[0] : 'strat';
    const inst = readInstrument(`${FOLDER}instruments/${instrumentName}.json`);
    const onlyBenchmark = option('--benchmark');
    if (onlyBenchmark !== null) {
        const bench = JSON.parse(read(`${FOLDER}benchmarks/${onlyBenchmark}.json`));
        log(JSON.stringify(runBenchmark(bench, inst, JSON.parse(option('--setup') ?? '{}')), null, 1));
        return;
    }

    const thresholds = readThresholds();
    const benchmarkFiles = readdirSync(`${FOLDER}benchmarks`).filter((name) => name.endsWith('.json')).sort();
    const manifest = {
        'instrument': instrumentName,
        'files': Object.fromEntries([
            ...[...RUN_FILES, ...(inst.spec.player ? [`instruments/players/${inst.spec.player}.json`] : [])].map((file) => [HERE, file]),
            ...['limits.json', `instruments/${instrumentName}.json`, ...benchmarkFiles.map((name) => `benchmarks/${name}`)].map((file) => [FOLDER, file])
        ].map(([folder, file]) => [file, sha(read(folder + file)).slice(0, 16)]))
    };
    const started = Date.now();
    const report = [];
    const say = (line = '') => { report.push(line); log(line); };
    const pool = openPool({seconds});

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
        for (const ix of strings) {
            for (const fret of frets) {
                for (const dynamic of dynamics) { NOTES.push({ix, fret, dynamic, regime, 'label': regime === 'c' ? `c ${dynamic}` : regime}); }
            }
        }
    }
    const LABELS = [...new Set(NOTES.map((note) => note.label))];
    // A variant as a note's regime plays it - in (c), the frets on
    const playing = (variant, note) => (note.regime === 'c' ? variant.with({'on': ['frets']}) : variant);
    const notesOf = (variant) => Promise.all(NOTES.map((note) => pool.note(playing(variant, note), note.ix, note.fret, note.dynamic)));

    // A note's ensemble (ensemble.js) - its realizations' mean description
    const ensembleOf = async (variant, note, seed = 1) => meanDescription(await Promise.all(
        realizations(playing(variant, note), ensemble, seed).map((v) => pool.note(v, note.ix, note.fret, note.dynamic))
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

    // A benchmark's result - an experimental part's, cached
    const benchmarkResult = (bench, under, setupOverrides = {}) => (experimentalOf(bench)
        ? cachedResult(['benchmark', bench, under.resolved(), setupOverrides], () => runBenchmark(bench, under, setupOverrides))
        : runBenchmark(bench, under, setupOverrides));

    // ---- The run
    const results = {'instrument': instrumentName, 'experimental': [...opted], 'exact': [], 'benchmarks': {}, 'importance': {}, 'uncertainty': {}};
    say(`# Workbench run - ${instrumentName}, ${new Date(started).toISOString()}`);
    say(`\nThe main model (regimes (a) and (b))${opted.size ? `, and the experimental parts ${[...opted].join(', ')}` : ` only - the experimental parts not run (${EXPERIMENTAL.map((part) => `--${part}`).join(', ')})`}`);

    say('\n## Exact cases\n');
    const limitsOptions = {'recompute': args.includes('--limits'), 'folder': FOLDER};
    const limits = await contactLimits(inst, limitsOptions), played = await playedLimits(inst, limitsOptions);
    say(`The contact limits: ${contactLimitsStatus()} (limits.json); the played limits: ${contactLimitsStatus('played')} (limitsPlayed.json)\n`);
    results.exact = (opted.has('frets')
        ? await cachedResult(['exact', inst.resolved()], () => exact(inst, limits, {'frets': true, played}))
        : exact(inst, limits, {played})).map(({name, pass, detail}) => ({name, pass, detail}));
    for (const c of results.exact) { say(`- ${verdictOf(c.pass)} ${c.name}\n  - ${c.detail}`); }
    if (!opted.has('frets')) { say('- (10 - 12 and 18, the frets\' own cases: --frets)'); }

    // What plays is the model: the library's instrument's data is this instrument file's, resolved (module.js), and its
    // notes are the exact renders (fidelity.js checks every note)
    if (instrumentName === 'strat') {
        const {electricGuitarModel} = await import('../../lib/instruments/electricGuitarModel.js');
        const {values, on} = inst.resolved();
        const same = JSON.stringify({values, on}) === JSON.stringify({'values': electricGuitarModel.data.values, 'on': electricGuitarModel.data.on});
        results.plays = same;
        say(`- ${verdictOf(same)} what plays: the library's instrument's data is this file's (if not, run module.js)`);
    }

    say('\n## Benchmarks (errors in thresholds - 1 is the threshold of hearing)\n');
    const allBenches = benchmarkFiles.map((name) => JSON.parse(read(`${FOLDER}benchmarks/${name}`)));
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
        const buildOf = ({count, of, ranges}) => `${count} of ${of} builds tie - neck ${range(ranges.neck)}, nut fit ${range(ranges.nutFit, 2)}, saddle seating ${range(ranges.saddleSeating, 2)}, the stopped end's absorption ${range(ranges.stoppedEndAbsorption, 2)}`;
        const spread = r.builds ? `; each guitar at one build - ${Object.entries(r.builds).map(([g, b]) => `${g}: ${buildOf(b)}`).join('; ')}` : '';
        say(`### ${bench.name}${bench.role ? ` (${ROLES[bench.role]})` : ''} - ${r.passed} pass, ${r.failed} fail, ${r.undecided} undecided, of ${r.count}${r.recorded ? ` (and ${r.recorded} recorded, not judged)` : ''} (${r.within} within the threshold at the centre${spread}); median ${r.median.toFixed(2)}, worst ${r.worst.toFixed(2)}`);
        say(`${bench.paper}${Object.keys(bench.tests ?? {}).length ? ` - tests ${Object.keys(bench.tests).join(', ')}` : ''}`);
        for (const [label, [lo, hi]] of Object.entries(ends)) { say(`- the setup's ${label} at its ends: worst ${lo.toFixed(2)} / ${hi.toFixed(2)}`); }
        say('');
        say('| case | measured | model | error | thresholds |');
        say('|---|---|---|---|---|');
        for (const c of r.cases) {
            const fmt = (x) => (Math.abs(x) >= 100 ? x.toFixed(0) : Math.abs(x) >= 1 ? x.toFixed(2) : x.toExponential(2));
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
        say(`- ${verdictOf(same)} the benchmarks run in the reverse order give identical results\n`);
    }

    const centre = await notesOf(inst);
    // Which notes strike the frets, and when - each note's strikes (a fret's contact begun) in spans of time, its ensemble's
    // mean; a note is struck at its attack only (all before 0.1 s), late (after 0.1 s, none after 1 s), or throughout
    if (opted.has('frets')) {
        say(`## Regime (c) - which notes strike the frets, and when (strikes per span, the mean of ${ensemble} realizations)\n`);
        const spans = STRIKE_SPANS.slice(0, -1).map((from, k) => `${from}-${STRIKE_SPANS[k + 1]} s`);
        say(`| note | ${spans.join(' | ')} | regime |`);
        say(`|---|${spans.map(() => '---').join('|')}|---|`);
        results.regime = {};
        for (const [k, note] of NOTES.entries()) {
            if (note.regime !== 'c') { continue; }
            if (!struck(centre[k])) { results.regime[`${NAMES[note.ix]} fret ${note.fret} ${note.dynamic}`] = 'clean'; continue; }
            const {strikes} = await cachedResult(['strikes', note, inst.resolved()], async () => ({'strikes': (await ensembleOf(inst, note)).strikes}));
            const regime = strikeRegime(strikes, STRIKE_SPANS);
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
                return units < 0.1 ? '0' : `${units.toFixed(1)} ${ABBREVIATIONS[attribute]}`;
            });
            say(`| ${label} | ${cells.join(' | ')} | ${m.worst.units.toFixed(1)} ${m.worst.attribute ?? ''} (${m.worst.note ?? ''}) |`);
        }
    };
    // The ensemble's floor: a note that strikes the frets is judged by its ensemble, and two independent ensembles of the
    // same note differ by this much - a movement under it, on such a note, is the ensemble's, not the part's
    if (opted.has('frets')) {
        results.importance[`(the ensemble's floor: two independent ensembles of ${ensemble})`] = await cachedResult(['floor', NOTES, inst.resolved()], async () => {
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
    say('\n## The contact limits - the largest pluck that reaches no fret (N; limits.js - a stronger one is refused)\n');
    {
        const limits = inst.value('contactLimit');
        say(`| string | open | fret 5 | fret 12 | lowest (its fret) |`);
        say('|---|---|---|---|---|');
        limits.forEach((row, ix) => {
            const lowest = Math.min(...row);
            say(`| ${NAMES[ix]} | ${row[0].toFixed(2)} | ${row[5].toFixed(2)} | ${row[12].toFixed(2)} | ${lowest.toFixed(2)} (${row.indexOf(lowest)}) |`);
        });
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
        say('\nItem 3 - the properties of the materials and the parts whose range is audible on these notes, and the measurement that would settle each (null, if none is stated):\n');
        for (const [label, u] of audible('property')) { say(`- ${label} ${u.units.toFixed(1)} - ${u.measurement}`); }
        if (!audible('property').length) { say('- none'); }
        say(`\nThe construction's choices whose range is audible on these notes (exempt - each a stated value of a real guitar's): ${audible('construction').map(([label, u]) => `${label} ${u.units.toFixed(1)}`).join(', ') || 'none'}`);
        say(`\nImportance on these notes (thresholds): ${Object.entries(plainA.importance).sort((a, b) => b[1] - a[1]).map(([label, units]) => `${label} ${units.toFixed(1)}`).join(', ')}`);
    }

    // ---- What moved since the previous run
    const RUNS = `${FOLDER}runs/`;
    mkdirSync(RUNS, {'recursive': true});
    // (the previous run with the same experimental parts)
    const sameParts = (name) => JSON.stringify(JSON.parse(read(`${RUNS}${name}/results.json`)).experimental) === JSON.stringify([...opted]);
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
            if (!b) { moved.push(`exact: new - ${c.name} (${verdictOf(c.pass)})`); } else if (b.pass !== c.pass) { moved.push(`exact: ${c.name} ${verdictOf(b.pass)} -> ${verdictOf(c.pass)}`); }
        }
        for (const [name, r] of Object.entries(results.benchmarks)) {
            const b = before.benchmarks[name];
            if (!b) { moved.push(`benchmark ${name}: new (${r.within} of ${r.count}, worst ${r.worst.toFixed(2)})`); continue; }
            if (b.within !== r.within || Math.abs(b.worst - r.worst) > 0.05 || Math.abs(b.median - r.median) > 0.05) {
                const f = (x) => x.toFixed(2);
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
    const pruned = pool.prune();
    const cachedResults = opted.size ? `; the experimental parts' results: ${cacheStats.computed} computed, ${cacheStats.cached} from the cache` : '';
    say(`\n(${stats.rendered} notes rendered, ${stats.cached} from the cache${cachedResults}; ${((Date.now() - started) / 1000).toFixed(0)} s; ${pruned} unused notes pruned from the cache)`);
    const stamp = new Date(started).toISOString().replace(/[:.]/g, '-');
    mkdirSync(`${RUNS}${stamp}`, {'recursive': true});
    writeFileSync(`${RUNS}${stamp}/manifest.json`, JSON.stringify(manifest, null, 1));
    writeFileSync(`${RUNS}${stamp}/results.json`, JSON.stringify(results));
    writeFileSync(`${RUNS}${stamp}/report.md`, `${report.join('\n')}\n`);
    log(`-> runs/${stamp}/report.md`);
    // A milestone's run is kept (committed - milestones/<name>/), so that its numbers can be checked without rendering
    const milestone = args.find((arg) => arg.startsWith('--milestone='))?.slice('--milestone='.length);
    if (milestone) {
        mkdirSync(`${FOLDER}milestones/${milestone}`, {'recursive': true});
        for (const file of ['manifest.json', 'results.json', 'report.md']) {
            writeFileSync(`${FOLDER}milestones/${milestone}/${file}`, readFileSync(`${RUNS}${stamp}/${file}`));
        }
        log(`-> milestones/${milestone}/report.md`);
    }
}

await runScript(import.meta, main);
