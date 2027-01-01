// Licensed under the MIT License
// https://github.com/craigahobbs/picosong/blob/main/LICENSE

// The modeled electric guitar's scripts that write files (measure/strat/) - each run in a temporary folder, on a small case

import {Instrument, instrumentPath, readInstrument} from '../../measure/strat/instrument.js';
import {main as auditMain, lossShares} from '../../measure/strat/audit.js';
import {cpSync, existsSync, mkdirSync, readFileSync, writeFileSync} from 'node:fs';
import {fitPluck, main as plectrumMain} from '../../measure/strat/plectrum.js';
import {instrumentGet, instrumentsLoad} from '../../lib/instruments/index.js';
import {measureFolder, projectRoot} from './util.js';
import {pluckOf, readPreset} from '../../measure/strat/fit/preset.js';
import test, {after} from 'node:test';
import {strict as assert} from 'node:assert';
import {join} from 'node:path';
import {main as plainlossMain} from '../../measure/strat/plainloss.js';
import process from 'node:process';
import {renderNote} from '../../lib/instruments/stringModel.js';
import {main as terminationsMain} from '../../measure/strat/terminations.js';
import {writePcm24} from './stratFitUtil.js';


// The scripts' caches, in a folder of their own - set before a script that has one is loaded
process.env.STRAT_CACHE = measureFolder({after}).root;
process.env.STRAT_WORKERS = '';
const {'main': experimentsMain} = await import('../../measure/strat/experiments.js');
const {contactLimits, contactLimitsStatus, 'main': limitsMain} = await import('../../measure/strat/limits.js');
const {
    FORCES, 'main': takesMain, measuredGuitars, measuredHash, measuredWithout, parseTake, placeOf
} = await import('../../measure/strat/takes.js');


// A folder's JSON file, read and written
const readJSON = ({root}, path) => JSON.parse(readFileSync(join(root, 'strat', path), 'utf-8'));
const writeJSON = ({root}, path, value) => writeFileSync(join(root, 'strat', path), `${JSON.stringify(value, null, 4)}\n`);


test('audit', (context) => {
    const folder = measureFolder(context, ['strat/instruments/strat.json']);
    auditMain([], folder);
    assert.equal(folder.lines.length, 14);
    assert.match(folder.lines[2], /^\| E4 fret 0 \| 86%, 85%, 88% \| 0%, 0%, 0% \|/);
    const shares = lossShares(readInstrument(instrumentPath('strat')), 5, 5, 1, 1);
    assert.equal(Math.abs(shares.reduce((sum, share) => sum + share, 0) - 1) < 1e-9, true);
});


test('experiments', (context) => {
    const names = ['action-raised', 'heavier-strings', 'nut-lossier', 'pickups-nearer'];
    const files = names.map((name) => `strat/instruments/experiments/${name}.json`);
    const folder = measureFolder(context, ['strat/instruments/strat.json', ...files]);

    // Each experiment on a few of its notes - the pickups' two ways, so that the wound strings' beat grows more and less -
    // but the nut's, which is quick
    const smaller = {
        'action-raised': {'a': [[[0, 0], [0, 7]]], 'c': [[[5, 0], [0, 20]]]},
        'heavier-strings': {'a': [[[0, 0]]], 'c': []},
        'pickups-nearer': {'a': [[[0, 0], [5, 0]], [[2, 0], [5, 0]]]}
    };
    for (const [name, notes] of Object.entries(smaller)) {
        const path = `instruments/experiments/${name}.json`, experiment = readJSON(folder, path);
        experiment.runs = experiment.runs.flatMap((run) => notes[run.regime].map((its) => ({...run, 'notes': its})));
        writeJSON(folder, path, experiment);
    }
    experimentsMain([], folder);
    const report = readFileSync(join(folder.root, 'strat/experiments.md'), 'utf-8');
    for (const name of names) {
        assert.equal(report.includes(`\n## ${name} - `), true, name);
    }
    assert.match(report, /; most on the wound strings: yes - /);
    assert.match(report, /; most on the wound strings: no - /);
    assert.match(report, /\| contacts down \| .* E2 0 ff: \d+ -> \d+/);
    assert.match(report, /; most from the neck pickup's poles on 2 of 2 - /);

    // An experiment by its name - its report is printed, not written
    writeFileSync(join(folder.root, 'strat/experiments.md'), '');
    folder.lines.length = 0;
    experimentsMain(['nut-lossier'], folder);
    assert.match(folder.lines.join('\n'), /Audible: the largest change/);
    assert.equal(readFileSync(join(folder.root, 'strat/experiments.md'), 'utf-8'), '');
});


test('limits', async (context) => {
    const folder = measureFolder(context, ['strat/instruments/strat.json']);
    const committed = JSON.parse(readFileSync(join(projectRoot, 'measure/strat/limits.json'), 'utf-8')).limits;
    const played = JSON.parse(readFileSync(join(projectRoot, 'measure/strat/limitsPlayed.json'), 'utf-8')).limits;

    // The first string's first and last notes' limits, computed - they're the committed ones. (The cache's others are
    // deleted.)
    const small = {...folder, 'strings': [0], 'frets': [0, 21]};
    mkdirSync(join(process.env.STRAT_CACHE, 'limits'));
    writeFileSync(join(process.env.STRAT_CACHE, 'limits/old.json'), '');
    await limitsMain([], small);
    assert.deepEqual(readJSON(folder, 'limits.json').limits, [[committed[0][0], committed[0][21]]]);
    assert.deepEqual(readJSON(folder, 'limitsPlayed.json').limits, [[played[0][0], played[0][21]]]);
    assert.equal(existsSync(join(process.env.STRAT_CACHE, 'limits/old.json')), false);
    assert.equal(folder.lines[0], 'the range\'s limits: computed again (no record)');
    assert.equal(folder.lines.at(-1), 'the instrument file\'s limits differ - run with --write');

    // Written into the instrument's file - computed again, from the cache
    await limitsMain(['--write', '--limits'], small);
    assert.equal(contactLimitsStatus(), 'computed again, on request');
    const {contactLimit} = readJSON(folder, 'instruments/strat.json').parts.frets.constants;
    assert.deepEqual(contactLimit.value, [[committed[0][0], committed[0][21]]]);

    // The record's, and an input changed
    folder.lines.length = 0;
    await limitsMain([], small);
    assert.equal(folder.lines[0], 'the range\'s limits: the record\'s (its inputs\' hash matches)');
    assert.equal(folder.lines.at(-1), 'the instrument file\'s limits are these');
    writeJSON(folder, 'limits.json', {'inputs': 'other', 'limits': []});
    const options = {'folder': join(folder.root, 'strat/'), 'strings': [0], 'frets': [0]};
    assert.deepEqual(await contactLimits(readInstrument(instrumentPath('strat')), options), [[committed[0][0]]]);
    assert.equal(contactLimitsStatus(), 'computed again (an input changed)');
});


test('plainloss', (context) => {
    const folder = measureFolder(context, ['strat/instruments/strat.json', 'strat/benchmarks/zollner-wire.json']);
    plainlossMain([], folder);
    assert.match(folder.lines[0], /^the wire: f0 155\.1 Hz/);
    assert.match(folder.lines[1], /6\.721e-8 m\/N/);
});


test('plectrum', (context) => {
    // The benchmark's setup is fitted already - its file's values are kept, to their digits
    const benchmark = 'benchmarks/brauchler2020-plectrum.json', player = 'instruments/players/default.json';
    const folder = measureFolder(context, ['strat/instruments/strat.json', `strat/${player}`, `strat/${benchmark}`]);
    const constantsOf = ({setup}) => setup.parts.plectrum.constants;
    const {pickAngle} = constantsOf(readJSON(folder, benchmark));
    plectrumMain([], folder);
    assert.match(folder.lines[0], /^angle -\d+\.\d\d degrees, .* 1 plucks\)$/);
    assert.equal(constantsOf(readJSON(folder, benchmark)).pickAngle.value.toFixed(3), pickAngle.value.toFixed(3));

    // A pluck's angle and depth, found from others
    const {setup, measured} = readJSON(folder, benchmark);
    const {cost, pluck, runs} = fitPluck(new Instrument(setup), measured, {'angle': -26, 'depth': 0.000045});
    assert.equal(cost < 0.3 && runs > 1, true);
    assert.equal(Math.abs(pluck.force - measured.force) < 0.01, true);

    // A dynamic's depth - a harder pluck is deeper
    const spec = readJSON(folder, player);
    const {pluckForce} = spec.parts.player.constants;
    pluckForce.value = {'pp': 1.5};
    pluckForce.uncertainty.ranges = {'pp': [1]};
    writeJSON(folder, player, spec);
    plectrumMain(['--depths'], folder);
    const {pickDepth} = readJSON(folder, player).parts.plectrum.constants;
    assert.equal(pickDepth.uncertainty.ranges.pp[0] > 0 && pickDepth.uncertainty.ranges.pp[0] < pickDepth.value.pp, true);
});


test('takes', async (context) => {
    for (const [file, named, expected] of [
        ['twang_bb3_mf_rr2.wav', 12, {'note': 46, 'dynamic': 'mf', 'take': 2, 'string': null}],
        ['gb3_vl2_rr1_2.wav', 0, {'note': 54, 'dynamic': 'vl2', 'take': 1, 'string': null}],
        ['a2_ff_rr1_s5.wav', 0, {'note': 45, 'dynamic': 'ff', 'take': 1, 'string': 4}]
    ]) { assert.deepEqual(parseTake(file, named), {file, ...expected}); }
    assert.equal(parseTake('readme.txt'), null);
    assert.deepEqual(placeOf([64, 59, 55, 50, 45, 40], 46), [4, 1]);

    // A guitar that is the modeled one, plucked twice - the modeled guitar is as near to its takes as they're to each
    // other, and the measured guitar isn't
    const learned = ['gretsch', 'growlybass'].flatMap((name) => [`strat/fit/${name}.json`, `strat/instruments/presets/${name}.json`]);
    const folder = measureFolder(context, ['strat/instruments/strat.json', ...learned]);
    const strat = readInstrument(instrumentPath('strat'));
    [1, 1.02].forEach((scale, index) => {
        const {samples} = renderNote(strat, 0, 0, null, {'force': scale * FORCES.mf, 'seconds': 3.2, 'refuse': false});
        const peak = samples.reduce((most, value) => Math.max(most, Math.abs(value)), 0);
        writePcm24(join(folder.root, `strat/takes/dl/twang_e5_mf_rr${index + 1}.wav`), samples.map((value) => 0.9 * value / peak), 44100);
    });
    writeFileSync(join(folder.root, 'strat/takes/dl/readme.txt'), '');

    // Its next note, and one on another string
    for (const [file, ix, fret] of [['twang_f5_mf_rr1.wav', 0, 1], ['twang_b4_mf_rr1.wav', 1, 0]]) {
        const {samples} = renderNote(strat, ix, fret, null, {'force': FORCES.mf, 'seconds': 3.4, 'refuse': false});
        const peak = samples.reduce((most, value) => Math.max(most, Math.abs(value)), 0);
        writePcm24(join(folder.root, `strat/gretsch/dl/${file}`), samples.map((value) => 0.9 * value / peak), 44100);
    }
    await takesMain([], folder);
    const {notes, rows} = readJSON(folder, 'takes/takes.json');
    assert.equal(notes, 1);
    for (const name of ['heard', 'levels', 'decay']) {
        assert.equal(rows['take against take'][name][0] < 0.5, true, name);
        assert.equal(rows['the modeled guitar'][name][0] < 0.5, true, name);
        assert.equal(rows['the measured guitar'][name][0] > 2, true, name);
        assert.equal(rows['the learned guitar'][name][0] > 2, true, name);
    }

    // Its next note is moved to its pitch, and it's nearer than another guitar's note
    assert.equal(rows['the next real note'].pitch[0] < 1, true);
    assert.equal(rows['the next real note'].heard[0] < rows['the measured guitar'].heard[0], true);
    assert.equal(folder.lines.length, 11);

    // No two of the learned guitar's plucks are alike
    assert.equal(rows['the learned guitar, pluck against pluck'].heard[0] > 0.2, true);

    // A bass has strings of its own, and its notes are where its file says: F#1 is on its E string, and so is the E1 beside it
    folder.lines.length = 0;
    const bass = readPreset('growlybass');
    for (const [file, fret, scale] of [['growlybassTakes/dl/gb2_p_rr1.wav', 2, 1], ['growlybassTakes/dl/gb2_p_rr2.wav', 2, 1.02],
        ['growlybass/dl/e2_p_rr1.wav', 0, 1]]) {
        const pluck = pluckOf(bass, 3, fret, 'p');
        const options = {...pluck, 'force': scale * pluck.force, 'seconds': 3.2, 'refuse': false};
        const {samples} = renderNote(bass.instrument, 3, fret, null, options);
        const peak = samples.reduce((most, value) => Math.max(most, Math.abs(value)), 0);
        writePcm24(join(folder.root, `strat/${file}`), samples.map((value) => 0.9 * value / peak), 44100);
    }
    await takesMain(['growlybass'], folder);
    const {'notes': bassNotes, 'rows': bassRows} = readJSON(folder, 'growlybassTakes/takes.json');
    assert.equal(bassNotes, 1);
    assert.equal(bassRows['the learned guitar'].heard[0] < 0.5, true);
    assert.equal(bassRows['the next real note'].pitch[0] < 2, true);
    assert.equal(bassRows['the measured guitar'].heard[0] > 2, true);
    assert.equal(bassRows['the modeled guitar'], undefined);

    // The measured guitar without a note plays the others as it did, and that one from the notes beside it
    const measures = Object.fromEntries(['gretsch', 'growlybass'].map((name) => [name, readJSON(folder, `fit/${name}.json`)]));
    await instrumentsLoad(['electricGuitar']);
    const measured = instrumentGet('electricGuitar'), without = measuredWithout(measured, measures.gretsch.measured, new Set([60]));
    const partialsOf = (guitar, note) => guitar.data.notes[note - guitar.data.low][2];
    assert.deepEqual(partialsOf(without, 61).slice(0, 2), partialsOf(measured, 61).slice(0, 2));
    const [level, below, above] = [partialsOf(without, 60)[1], partialsOf(measured, 59)[1], partialsOf(measured, 61)[1]];
    assert.equal(Math.abs(level - (below + above) / 2) <= 0.5, true);

    // The committed records' measured guitars and bass are the library's - if they aren't, run takes.js again
    // (the archtop's is its own)
    const strats = join(projectRoot, 'measure/strat/');
    for (const name of [...Object.keys(measures), 'archtop', 'archtopPickup', 'classical']) {
        const guitar = JSON.parse(readFileSync(`${strats}fit/${name}.json`, 'utf-8'));
        const record = JSON.parse(readFileSync(`${strats}${guitar.goal}/takes.json`, 'utf-8'));
        assert.equal(record.measured, measuredHash(await measuredGuitars(strats, name, guitar, []), guitar.measured));
    }
});


test('terminations', (context) => {
    const folder = measureFolder(context, ['strat/instruments/strat.json']);
    mkdirSync(join(folder.root, 'strat/inputs'));
    cpSync(join(projectRoot, 'measure/strat/inputs'), join(folder.root, 'strat/inputs'), {'recursive': true});
    const path = join(folder.root, 'strat/instruments/strat.json'), text = readFileSync(path, 'utf-8');
    terminationsMain([], folder);
    assert.equal(folder.lines.at(-1), 'the instrument file\'s tables are these');

    // Written again - the same values
    const spec = JSON.parse(text);
    spec.parts.nut.constants.nutTable.value = [];
    writeJSON(folder, 'instruments/strat.json', spec);
    folder.lines.length = 0;
    terminationsMain([], folder);
    assert.equal(folder.lines.at(-1), 'the instrument file\'s tables differ - run with --write');
    terminationsMain(['--write'], folder);
    assert.deepEqual(readJSON(folder, 'instruments/strat.json').parts.nut.constants.nutTable.value,
        JSON.parse(text).parts.nut.constants.nutTable.value);
    assert.equal(existsSync(path), true);
});
