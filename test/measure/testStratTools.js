// Licensed under the MIT License
// https://github.com/craigahobbs/picosong/blob/main/LICENSE

// The modeled electric guitar's research tools (measure/strat/) - each one's main answer, on a small case. They're the
// research's own tests of the model, so they aren't tested further here.

import {Instrument, instrumentPath, readInstrument} from '../../measure/strat/instrument.js';
import {bands, glide} from '../../measure/strat/strike.js';
import {benchmarkUnits, noteDistance, readThresholds} from '../../measure/strat/audibility.js';
import {fitPlainLoss, wireRates} from '../../measure/strat/plainloss.js';
import {join, resolve} from 'node:path';
import {meanDescription, realizations, struck} from '../../measure/strat/ensemble.js';
import {measureFolder, projectRoot} from './util.js';
import {mkdirSync, readFileSync} from 'node:fs';
import {strict as assert} from 'node:assert';
import {describe} from '../../measure/strat/describe.js';
import {execFileSync} from 'node:child_process';
import {fitPluck} from '../../measure/strat/plectrum.js';
import {magnetSplit} from '../../measure/strat/magnet.js';
import {main as measuredGlideMain} from '../../measure/strat/benchmarks/issanchou2018/measured-glide.js';
import {main as measuredMain} from '../../measure/strat/benchmarks/issanchou2018/measured.js';
import process from 'node:process';
import test from 'node:test';
import {writeWav} from '../../measure/wav.js';
import {yardstick} from '../../measure/strat/yardstick.js';


const sampleRate = 44100;
const strat = readInstrument(instrumentPath('strat'));
const thresholds = readThresholds();


// Assert that a value is within a distance of what's expected
function assertWithin(actual, expected, distance, message) {
    assert.equal(Math.abs(actual - expected) <= distance, true, `${message ?? 'value'}: ${actual}, not ${expected}`);
}


// Run a script as its command line does, its caches in a folder of its own
function runTool(context, script, ...args) {
    const cache = measureFolder(context).root;
    return execFileSync(process.execPath, [resolve(projectRoot, 'measure/strat', script), ...args], {
        'encoding': 'utf-8', 'env': {...process.env, 'STRAT_CACHE': cache, 'STRAT_WORKERS': '1'}
    });
}


// A note of twelve partials, each fading at a rate (dB/s), and its even ones raised (dB) - its samples, and its description
function fadingSound(frequency, rate, {inharmonicity = 0, level = 0, raised = 0} = {}) {
    const modes = Array.from(Array(12).keys(), (index) => {
        const number = index + 1;
        return {'n': number, 'direction': 'z', 'frequency': number * frequency * Math.sqrt(1 + inharmonicity * number * number)};
    });
    const samples = Float64Array.from(Array(3 * sampleRate).keys(), (index) => {
        const time = index / sampleRate;
        const partial = (mode) => Math.sin(2 * Math.PI * mode.frequency * time) / mode.n * (mode.n % 2 ? 1 : 10 ** (raised / 20));
        return modes.reduce((sum, mode) => sum + partial(mode), 0) * 10 ** ((level + rate * time) / 20);
    });
    return {samples, 'description': describe(samples, modes)};
}
const fadingNote = (...args) => fadingSound(...args).description;


test('describe', () => {
    const {f1, glide: cents, B: inharmonicity, partials} = fadingNote(196, -12, {'inharmonicity': 1e-4});
    assertWithin(f1, 196 * Math.sqrt(1 + 1e-4), 0.01, 'its fundamental');
    assertWithin(Math.max(...cents.map(Math.abs)), 0, 0.5, 'its glide');
    assertWithin(inharmonicity, 1e-4, 1e-6, 'its inharmonicity');
    assert.equal(partials.length, 12);
    for (const {n: number, levels, decay1, decay2} of partials) {
        assertWithin(decay1, -12, 0.1, `partial ${number}'s fade`);
        assertWithin(decay2, -12, 0.1, `partial ${number}'s later fade`);
        assertWithin(levels[1] - partials[0].levels[1], -20 * Math.log10(number), 0.1, `partial ${number}'s level`);
    }
});


test('noteDistance', () => {
    // A note is no distance from itself, and a change is what it is, in thresholds
    const note = fadingNote(196, -12);
    const same = noteDistance(note, note, thresholds);
    assert.deepEqual(Object.values(same).filter((units) => units !== 0), []);
    const louder = noteDistance(note, fadingNote(196, -12, {'level': 3}), thresholds);
    assertWithin(louder.level, 3 / thresholds.level.value, 0.01, 'louder');
    assertWithin(louder.spectrum, 0, 0.01, 'its spectrum');
    const sharper = noteDistance(note, fadingNote(196 * 2 ** (20 / 1200), -12), thresholds);
    assertWithin(sharper.pitch, 20 / thresholds.pitch.value, 0.05, 'sharper');
    const shorter = noteDistance(note, fadingNote(196, -24), thresholds);
    assertWithin(shorter.decay, benchmarkUnits('decay', 2, thresholds), 0.1, 'shorter');
    assert.equal(shorter.decay > 1, true);
});


test('yardstick', () => {
    // A note is no distance from itself, as a recording - and as a synthesized note, but for its background, which it hasn't
    const note = fadingSound(196, -12);
    assert.deepEqual(yardstick(note, note, true), {'pitch': 0, 'heard': 0, 'attack': 0, 'levels': 0, 'decay': 0, 'fall': 0});
    assertWithin(yardstick(note, note).heard, 0, 0.1, 'a synthesized note');

    // Each change is what it is - a note that's only louder is as near
    const louder = yardstick(note, fadingSound(196, -12, {'level': 6}), true);
    assertWithin(louder.heard + louder.levels + louder.decay + louder.fall, 0, 0.01, 'louder');
    assertWithin(yardstick(note, fadingSound(196 * 2 ** (5 / 1200), -12), true).pitch, 5, 0.1, 'sharper');
    const shorter = yardstick(note, fadingSound(196, -21), true);
    assertWithin(shorter.decay, 9, 0.1, 'shorter');
    assertWithin(shorter.levels, 0, 0.1, 'shorter - its levels');
    // (9 dB/s more, by 0.05, 0.1, 0.2, 0.4, and 0.8 s)
    assertWithin(shorter.fall, 9 * 0.31, 0.1, 'shorter - its loudness in time');
    assert.equal(shorter.heard > 1, true);
    const brighter = yardstick(note, fadingSound(196, -12, {'raised': 6}), true);
    assertWithin(brighter.levels, 3, 0.1, 'its even partials raised');
    assertWithin(brighter.decay, 0, 0.1, 'its even partials raised - its fade');
    assert.equal(brighter.attack > 0.5, true);

    // A silence after a note isn't a large error
    const cut = note.samples.map((value, index) => (index < 2 * sampleRate ? value : 0));
    assert.equal(yardstick(note, {'samples': cut, 'description': note.description}, true).heard < 10, true);
});


test('benchmarkUnits', () => {
    assert.equal(benchmarkUnits('level', -2 * thresholds.partialLevel.value, thresholds), 2);
    assert.equal(benchmarkUnits('decay', 1, thresholds), 0);
    const [[f0, threshold]] = thresholds.inharmonicity.points;
    assertWithin(benchmarkUnits('inharmonicity', {'model': 3 * threshold, 'measured': threshold, f0}, thresholds), 2, 1e-9);
    assert.throws(() => benchmarkUnits('color', 1, thresholds), {'message': 'no benchmark unit color'});
});


// A tone that starts sharp and settles - its frequency at a time is (1 + sharp exp(-time / 20 ms)) of its own
const glidingTone = (frequency, sharp, seconds) => Float64Array.from(Array(Math.round(seconds * sampleRate)).keys(), (index) => {
    const time = index / sampleRate;
    return Math.sin(2 * Math.PI * frequency * (time + sharp * 0.02 * (1 - Math.exp(-time / 0.02))));
});


test('strike', () => {
    const tone = glidingTone(98, 0.1, 1);
    const {reference, relative} = glide(tone, sampleRate, 98, [0.02, 0.2]);
    assertWithin(reference, 98, 0.05, 'the settled fundamental');
    assertWithin(relative[0], 0.1 * Math.exp(-1), 0.01, 'the glide');
    assertWithin(relative[1], 0, 0.001, 'the settled glide');
    const [low, own, high] = bands(tone, sampleRate, 0, 0.5, [25, 100, 1000]);
    assert.equal(own > low + 20 && own > high + 20, true);
});


test('the measured strikes', (context) => {
    // Recordings - silence, and then the note - are described in their benchmarks' files
    const names = ['issanchou2018-frets', 'issanchou2017-glide'];
    const folder = measureFolder(context, names.map((name) => `strat/benchmarks/${name}.json`));
    const measuredOf = (name) => JSON.parse(readFileSync(join(folder.root, `strat/benchmarks/${name}.json`), 'utf-8')).measured;
    const [frets, bench] = names.map(measuredOf);
    const recordings = join(folder.root, 'strat/benchmarks/issanchou2018/dl');
    mkdirSync(recordings, {'recursive': true});
    const record = (file, tone) => {
        const samples = new Float32Array(20000 + tone.length);
        samples.set(tone.map((value) => 0.5 * value), 20000);
        writeWav(join(recordings, `${file}_44p1.wav`), samples);
    };
    frets.cases.forEach(({file, simulated}, ix) => {
        record(file, glidingTone(98, 0.1 * ix, 1.2));
        record(simulated, glidingTone(98, 0, 1.2));
    });
    record(bench.file, glidingTone(196, 0.01, 3));

    measuredMain([], folder);
    const {analysis, analysisSimulated} = measuredOf(names[0]);
    const glides = frets.cases.map(({name}) => analysis[name].glide[2]);
    assert.equal(glides[0] < 0.005 && glides[1] > 0.02 && glides[2] > glides[1], true, `${glides}`);
    assertWithin(analysisSimulated[frets.cases[2].name].glide[2], 0, 0.005);
    measuredGlideMain([], folder);
    const traced = measuredOf(names[1]).analysis;
    assertWithin(traced.reference, 196, 0.1);
    assertWithin(traced.glide.at(-1), 0, 0.001);
    assert.equal(folder.lines.length, 2);
});


test('ensemble', () => {
    // The realizations are seeded, and each is its gesture moved a little
    const [first, second] = realizations(strat, 2);
    const position = strat.value('pluckPosition');
    assert.equal(first.value('pluckPosition'), realizations(strat, 1)[0].value('pluckPosition'));
    assert.notEqual(first.value('pluckPosition'), second.value('pluckPosition'));
    assertWithin(first.value('pluckPosition'), position, 2e-5);
    assertWithin(first.value('pluckForce').mf / strat.value('pluckForce').mf, 1, 0.001);

    // An ensemble's description is its notes' mean
    const notes = [-10, -14].map((rate, ix) => ({...fadingNote(196, rate), 'strikes': [0, ix]}));
    assert.deepEqual(notes.map(struck), [false, true]);
    assert.equal(struck({'strikes': null}), false);
    const mean = meanDescription(notes);
    assert.deepEqual([mean.strikes, mean.realizations], [[0, 0.5], 2]);
    assertWithin(mean.partials[0].decay1, -12, 0.1);
    assert.equal(meanDescription([{...notes[0], 'strikes': null, 'B': null}]).B, null);
});


test('magnetSplit', () => {
    // The magnets pull a string's modes toward the pickups flat - each pickup its own share
    const inst = strat.with({'on': ['magnet']});
    const [all] = magnetSplit(inst, 0, 0, [1]);
    const shares = ['pickupPosition', 'pickupPositionMiddle', 'pickupPositionNeck'].map((name) => (
        magnetSplit(inst, 0, 0, [1], {'poles': [name]})[0].shift
    ));
    assert.equal(shares.every((shift) => shift < 0 && shift > all.shift), true);
    assertWithin(shares.reduce((sum, shift) => sum + shift, 0) / all.shift, 1, 0.05);
});


test('plainloss', () => {
    // A wire whose supports have a known compliance - its fit finds it, and the wire's tension
    const bench = JSON.parse(readFileSync(join(projectRoot, 'measure/strat/benchmarks/zollner-wire.json'), 'utf-8'));
    const value = Object.assign((name) => strat.value(name), {'range': () => [2e-5, 3e-4]});
    const {str} = fitPlainLoss(bench, value);
    const points = Array.from(bench.measured.points.keys(), (index) => {
        const number = index + 1;
        const frequency = number * str.f0 * Math.sqrt(1 + str.inharmonicity * number * number);
        const {air, bending, supports} = wireRates(str, value, frequency, value('plainLossAngle'), 5e-9);
        return [frequency, 3 * Math.LN10 / 2 / (air + bending + supports)];
    });
    const fit = fitPlainLoss({...bench, 'measured': {points}}, value);
    assertWithin(fit.str.tension / str.tension, 1, 1e-6);
    assertWithin(fit.compliance / 5e-9, 1, 1e-6);
    assert.equal(fit.range[0] < fit.compliance && fit.compliance < fit.range[1], true);
});


test('fitPluck', () => {
    // From the pick's committed angle and depth, its detachment's force and direction are its setup's own
    const bench = JSON.parse(readFileSync(join(projectRoot, 'measure/strat/benchmarks/brauchler2020-plectrum.json'), 'utf-8'));
    const setup = new Instrument(bench.setup);
    const start = {'angle': setup.value('pickAngle'), 'depth': setup.value('pickDepth').mf};
    const target = fitPluck(setup, bench.measured, start).pluck;
    const fit = fitPluck(setup, target, start);
    assertWithin(fit.cost, 0, 0.3);

    // A pick that misses the string, or that it doesn't slip off, is no fit
    const missed = fitPluck(setup, target, {...start, 'depth': -0.005});
    assert.deepEqual([missed.cost, missed.pluck], [Infinity, null]);
});


test('the command lines', (context) => {
    // The instrument file's tables are the measured curves', and what plays is the exact render
    assert.match(runTool(context, 'terminations.js'), /the instrument file's tables are these\n$/);
    assert.match(runTool(context, 'fidelity.js', '0.1'), /: 138 identical to the exact render/);

    // An experiment's notes go the way that it's expected to go
    assert.match(runTool(context, 'experiments.js', 'nut-lossier'), /\| 3 of 3 \|/);

    // A benchmark's cases have their verdicts
    const {cases} = JSON.parse(runTool(context, 'workbench.js', '--benchmark', 'zollner-wire'));
    assert.deepEqual([...new Set(cases.map(({verdict}) => verdict))], ['pass']);
});


test('createPool', async (context) => {
    // A note is rendered once, and then it's in the cache
    process.env.STRAT_CACHE = measureFolder(context).root;
    process.env.STRAT_WORKERS = '1';
    const {createPool} = await import('../../measure/strat/pool.js');
    const pool = createPool({'seconds': 2.1});
    const notes = await Promise.all([1, 2].map(() => pool.note(strat, 0, 0, 'a')));
    assertWithin(notes[0].f1, 329.63, 1);
    assert.deepEqual(notes[1], notes[0]);
    assert.deepEqual(await pool.note(strat, 0, 0, 'a'), notes[0]);
    assert.deepEqual(pool.stats(), {'rendered': 1, 'cached': 1});
    assert.equal(pool.prune(), 0);
    await pool.close();
});
