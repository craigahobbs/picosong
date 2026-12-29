// Licensed under the MIT License
// https://github.com/craigahobbs/picosong/blob/main/LICENSE

// The modeled electric guitar's benchmarks (measure/strat/benchmark.js, measure/strat/benchmarks/) - each one's verdicts

import {instrumentPath, readInstrument} from '../measure/strat/instrument.js';
import {strict as assert} from 'node:assert';
import {join} from 'node:path';
import {projectRoot} from './measureUtil.js';
import {readFileSync} from 'node:fs';
import {runBenchmark} from '../measure/strat/benchmark.js';
import test from 'node:test';


const benchmarks = join(projectRoot, 'measure/strat/benchmarks');
const readBenchmark = (name) => JSON.parse(readFileSync(join(benchmarks, `${name}.json`), 'utf-8'));
const strat = readInstrument(instrumentPath('strat'));


// Get a benchmark's counts - its cases that pass, that fail, and that are undecided
function counts(bench, setup = {}) {
    const {passed, failed, undecided} = runBenchmark(bench, strat, setup);
    return [passed, failed, undecided];
}


test('the benchmarks', () => {
    assert.deepEqual(counts(readBenchmark('brauchler2020-release')), [1, 0, 0]);
    assert.deepEqual(counts(readBenchmark('fleischer2006-squier')), [4, 5, 13]);
    assert.deepEqual(counts(readBenchmark('issanchou2017')), [19, 1, 0]);
    assert.deepEqual(counts(readBenchmark('issanchou2017-friction')), [3, 0, 0]);
    assert.deepEqual(counts(readBenchmark('issanchou2017-glide')), [10, 0, 0]);
    assert.deepEqual(counts(readBenchmark('issanchou2017-stiffness')), [1, 0, 0]);
    assert.deepEqual(counts(readBenchmark('pate2014-coupled')), [2, 0, 4]);
    assert.deepEqual(counts(readBenchmark('pate2014-isolated')), [15, 0, 0]);
    assert.deepEqual(counts(readBenchmark('zollner-circuit')), [7, 0, 0]);
    assert.deepEqual(counts(readBenchmark('zollner-fluxlaw')), [6, 2, 0]);
    assert.deepEqual(counts(readBenchmark('zollner-strat-decays')), [44, 2, 0]);
    assert.deepEqual(counts(readBenchmark('zollner-wire')), [6, 0, 0]);
});


test('the benchmarks, the experimental parts\'', () => {
    // The neck's - over two of its unknowns (over all of them, which takes minutes, one of its cases is undecided)
    const neck = readBenchmark('fleischer2001-srv-neck');
    for (const {constants} of Object.values(neck.setup.parts)) {
        for (const [name, constant] of Object.entries(constants)) {
            if (!['neckModulus', 'headstockLength'].includes(name)) { delete constant.uncertainty; }
        }
    }
    assert.deepEqual(counts(neck), [0, 6, 0]);

    assert.deepEqual(counts(readBenchmark('zollner-dynamics')), [0, 5, 0]);
    assert.deepEqual(counts(readBenchmark('zollner-magnet-force')), [4, 0, 0]);
    assert.deepEqual(counts(readBenchmark('zollner-magnet-stiffness')), [4, 0, 0]);

    // Cases that are out of the model's range, or not judged, are recorded
    const beat = runBenchmark(readBenchmark('zollner-magnet-beat'), strat);
    assert.deepEqual([beat.passed, beat.undecided, beat.count, beat.recorded], [1, 1, 2, 2]);

    // The frets' - two realizations, of a case and the lightest
    const frets = readBenchmark('issanchou2018-frets');
    frets.measured.cases.splice(2);
    frets.measured.realizations = 2;
    const {cases} = runBenchmark(frets, strat);
    assert.equal(cases.length > 0 && cases.every(({label, units}) => label.startsWith('B: ') && Number.isFinite(units)), true);

    // The plectrum's - with its own pick, which its file's angle and depth are fitted to
    const plectrum = readBenchmark('brauchler2020-plectrum');
    plectrum.tests = {};
    assert.equal(runBenchmark(plectrum, strat).count, 1);
});


test('the benchmarks, cases that another guitar or setup would give', () => {
    // Without friction, a string's sideways motion never falls to the measured levels
    const friction = readBenchmark('issanchou2017-friction');
    assert.deepEqual(counts(friction, {'fretFrictionCoefficient': 0}), [0, 3, 0]);

    // Two measurements of a band that no one build explains - some builds explain the one, and as many the other
    const decays = readBenchmark('zollner-strat-decays'), {measured} = decays;
    const curve = measured.curves.find(({label}) => label.startsWith('B3 (0.013")'));
    const scaled = (factor) => ({...curve, 'points': curve.points.map(([frequency, time]) => [frequency, factor * time])});
    decays.measured = {...measured, 'bands': [150, 300], 'curves': [scaled(1 / 1.4), scaled(1.4)]};
    assert.deepEqual(counts(decays), [0, 0, 2]);
});
