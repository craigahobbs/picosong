// Licensed under the MIT License
// https://github.com/craigahobbs/picosong/blob/main/LICENSE

// The modeled bars' constants (measure/bars/constants.js), which their structures are computed from, and their scoring
// (measure/bars/score.js)

import {CONSTANTS, CONTROLS, main as constantsMain, value} from '../../measure/bars/constants.js';
import {addNoise, addTone, measureFolder, sampleRate, silence} from './util.js';
import {distance, highPass, profile, main as scoreMain} from '../../measure/bars/score.js';
import {mkdirSync, readFileSync, writeFileSync} from 'node:fs';
import {strict as assert} from 'node:assert';
import {barsInstrumentControls} from '../../measure/bars/voiced.js';
import {celesta} from '../../lib/instruments/celesta.js';
import {join} from 'node:path';
import {noteFrequency} from '../../measure/dsp.js';
import test from 'node:test';
import {writeFloatWav} from '../../measure/wav.js';


const readJSON = (path) => JSON.parse(readFileSync(path, 'utf-8'));


// Assert that a value is within a millionth of what it should be
function assertClose(actual, expected) {
    assert.ok(Math.abs(actual / expected - 1) < 1e-6, `${actual} isn't ${expected}`);
}


test('constants', () => {
    // Every constant says where it comes from
    for (const [name, constant] of Object.entries(CONSTANTS)) {
        assert.equal(value(name), constant.value);
        assert.match(constant.status, /^(published|derived|estimated)$/, name);
        assert.ok(constant.source.length > 0, name);
        assert.ok(constant.unit.length > 0, name);
        assert.ok(constant.instruments.length > 0, name);
    }

    // The celesta's bars are 2 mm thick at C3, and 2.5 mm at C8
    assert.deepEqual(value('celestaBar')(48), {'width': 0.025, 'thickness': 0.002});
    assert.deepEqual(value('celestaBar')(108), {'width': 0.025, 'thickness': 0.0025});
    const mouth = value('celestaResonator').mouth({'length': 0.2, 'width': 0.025});
    assertClose(mouth.length, 0.06);
    assertClose(mouth.width, 0.015);

    // Its hammers are a piano's, by Stulov's fits - middle C's key is the 40th, and the 88th is the last
    const hammer = value('celestaHammer');
    assertClose(hammer(60).mass, 0.008274);
    assertClose(hammer(108).mass, 0.0053364);
    assert.deepEqual(hammer(109), hammer(108));
    const felt = value('hammerFelt');
    assertClose(felt(60).p, 4.3);
    assertClose(felt(60).Q0, 15500 * Math.exp(2.36) * 1000 ** 4.3);
    assertClose(felt(60).gamma, 0.99292);
    assertClose(felt(60).tau, 2.064e-6);
    assert.deepEqual(felt(109), felt(108));
});


test('constants, the table', (context) => {
    // The table has the constants, and the voicings' controls - each control's value is its voicing file's
    const folder = measureFolder(context, [
        'bars/data/glockenspiel.json', 'bars/data/glockenspiel-voicing.json', 'bars/data/celesta.json', 'bars/data/celesta-voicing.json'
    ]);
    const data = join(folder.root, 'bars/data');
    writeFileSync(join(data, 'celesta-voicing.json'), JSON.stringify({...readJSON(join(data, 'celesta-voicing.json')), 'ring': 9.25}));
    constantsMain([], folder);
    const [heading, , ...rows] = folder.lines.map((line) => line.slice(2, -2).split(' | '));
    assert.deepEqual(heading, ['constant', 'value', 'unit', 'status', 'instruments', 'source']);
    const byName = Object.fromEntries(rows.map(([name, ...cells]) => [name, cells]));
    const controlNames = Object.entries(CONTROLS).flatMap(([name, controls]) => Object.keys(controls).map((key) => `${name}.${key}`));
    assert.deepEqual(rows.map(([name]) => name), [...Object.keys(CONSTANTS), ...controlNames]);
    assert.deepEqual(byName.malletGrip.slice(0, 4), ['0.06', 'm', 'estimated', 'glockenspielModel']);
    assert.deepEqual(byName['celesta.ring'].slice(0, 4), ['9.25', 's', 'derived', 'celestaModel']);
    assert.equal(byName['glockenspiel.ring'][0], '7.5');
    assert.equal(byName.barLength[0], 'per note');
    assert.equal(byName.celestaHammer[0], 'per note (see its source)');
    assert.equal(byName.glockenspielSpeeds[0], '0.5, 1.5, 4');
    assert.match(byName.glockenspielMalletHead[0], /^radius 0.0125, mass 0.009817, E 2400000000, /);
    assert.match(byName.celestaBox[0], /^width 2, length 1, walls 0.0065, wood \(EL 9000000000, .*, loss 0.015\)$/);

    // Every control of an instrument has its source, and its value
    for (const [name, controls] of Object.entries(CONTROLS)) {
        const controlled = barsInstrumentControls(readJSON(join(data, `${name}.json`))).map((control) => control.name);
        assert.deepEqual(Object.keys(controls), controlled);
        assert.deepEqual(Object.keys(readJSON(join(data, `${name}-voicing.json`))), ['instrument', ...controlled]);
    }
});


test('score', async (context) => {
    // A distance is each group of moments' difference, and their mean
    const flat = (level) => new Array(4).fill(level);
    const quiet = new Array(7).fill(flat(-20));
    assert.deepEqual(distance(quiet, quiet), {'attack': 0, 'balance': 0, 'decay': 0, 'total': 0});
    assert.deepEqual(distance(quiet, [flat(-11), flat(-11), ...quiet.slice(2)]), {'attack': 9, 'balance': 0, 'decay': 0, 'total': 3});

    // Two notes that have both faded are no distance from each other
    const faded = [...quiet.slice(0, 4), flat(-60), flat(-60), flat(-60)];
    assert.deepEqual(distance(faded, faded), {'attack': 0, 'balance': 0, 'decay': 0, 'total': 0});

    // The measured celesta's own note is its reference, and as another real instrument's three takes, 3, 12, and 6 dB quieter
    // as it fades - the measured celesta is no distance from its own, the modeled one is some, and the two references are
    // what they are
    const folder = measureFolder(context, [
        'bars/data/glockenspiel.json', 'bars/data/glockenspiel-voicing.json', 'bars/data/celesta.json', 'bars/data/celesta-voicing.json'
    ]);
    const own = profile(highPass(celesta.samples(72, 1, sampleRate, {'seconds': 4}), 120));
    const fading = (quieter) => own.map((bands, ix) => (ix < 4 ? bands : bands.map((level) => level - quieter)));
    writeFileSync(join(folder.root, 'bars/references.json'), JSON.stringify([
        {'source': 'own', 'instrument': 'celesta', 'note': 72, 'dynamic': 1, 'profile': own},
        ...[3, 12, 6].map((quieter) => (
            {'source': 'faded', 'instrument': 'celesta', 'note': 72, 'dynamic': 1, 'profile': fading(quieter)}
        )),
        {'source': 'other', 'instrument': 'glockenspiel', 'note': 84, 'dynamic': 1, 'profile': own}
    ]));
    await scoreMain(['celesta', 'measured', 'notes'], folder);
    const [title, ...lines] = folder.lines.splice(0);
    assert.match(title, /^celesta measured \(fitted\) - /);
    assert.deepEqual(lines, [
        '  vs own             1 takes - median distance (dB): attack 0.0  balance 0.0  decay 0.0  total 0.0',
        '  vs faded           3 takes - median distance (dB): attack 0.0  balance 0.0  decay 6.0  total 2.0',
        '    own           72 mf  attack 0.0  balance 0.0  decay 0.0  total 0.0',
        '    faded         72 mf  attack 0.0  balance 0.0  decay 3.0  total 1.0',
        '    faded         72 mf  attack 0.0  balance 0.0  decay 12.0  total 4.0',
        '    faded         72 mf  attack 0.0  balance 0.0  decay 6.0  total 2.0'
    ]);
    await scoreMain(['celesta', 'r5'], folder);
    const [modeledTitle, modeled, ...others] = folder.lines.splice(0);
    assert.match(modeledTitle, /^celesta r5 \(physics-only\) - /);
    assert.ok(Number(modeled.match(/total (.*)$/)[1]) > 5, modeled);
    assert.equal(others.length, 1);
    await scoreMain(['glockenspiel', 'r5'], folder);
    const [otherTitle, other] = folder.lines.splice(0);
    assert.match(otherTitle, /^glockenspiel r5 \(physics-only\) - /);
    assert.match(other, /^ {2}vs other {11}1 takes - median distance \(dB\): attack \d/);
    await scoreMain(['celesta', 'real'], folder);
    assert.deepEqual(folder.lines, [
        '  real: own/faded                      3 pairs - median distance (dB): attack 0.0  balance 0.0  decay 6.0  total 2.0'
    ]);
});


test('score, the references', async (context) => {
    // The references are measured from their recordings - each take is the note that it sounds (one that's too short to
    // measure is its name's), and a run's notes are found by their onsets, each once, and none below the run's range, or
    // that's cut short
    const folder = measureFolder(context);
    const recordings = join(folder.root, 'recordings');
    for (const name of ['bars', 'mallets', 'recordings']) {
        mkdirSync(join(folder.root, name));
    }
    writeFileSync(join(folder.root, 'mallets/measured.json'), JSON.stringify({
        'glockenspiel': [{'file': 'glock.wav', 'note': 84, 'dynamic': 0}],
        'celesta': [{'file': 'Celesta_A4_.wav', 'note': 69, 'dynamic': 1}, {'file': 'Celesta_B4_.wav', 'note': 71, 'dynamic': 1}]
    }));
    const record = (name, notes, {cents = 10, start = 0.2, seconds = 0.3 + 1.7 * notes.length} = {}) => {
        const samples = addNoise(silence(seconds), -100);
        notes.forEach((note, ix) => addTone(samples, noteFrequency(note, cents), -10, -60, start + 1.7 * ix));
        writeFloatWav(join(recordings, name), samples);
    };
    record('vcsl_glock.wav', [84], {'start': 0});
    record('macsat_Celesta_A4.wav', [70]);
    record('macsat_Celesta_B4.wav', [71], {'seconds': 0.6});
    for (const mallet of ['plastic.pp', 'plastic.mf', 'plastic.ff', 'brass']) {
        for (const [ix, range] of ['C5B5', 'C6B6', 'C7B7', 'C8E8'].entries()) {
            record(`bells.${mallet}.${range}.wav`, ix === 0 ? [70, 74, 79, 77] : [79 + ix], ix === 0 ? {'seconds': 5.7} : {});
        }
    }
    for (const name of ['A#3', 'A#4', 'C#4', 'F#4', 'F#5', 'F#6', 'F3', 'F4', 'F5', 'G#3', 'G#4']) {
        record(`pj_Celesta_${name}.wav`, [60], {'cents': -10});
    }
    await scoreMain(['references', recordings], folder);
    assert.deepEqual(folder.lines, [
        'vcsl          1 takes, notes 84+10',
        'macsat        2 takes, notes 70+10 71NaN',
        `iowa-plastic  15 takes, notes ${new Array(3).fill('74+10 79+10 80+10 81+10 82+10').join(' ')}`,
        'iowa-brass    5 takes, notes 74+10 79+10 80+10 81+10 82+10',
        `pjcohen       11 takes, notes ${new Array(11).fill('60-10').join(' ')}`
    ]);
    const takes = readJSON(join(folder.root, 'bars/references.json'));
    assert.equal(takes.length, 34);
    assert.deepEqual([takes[2].note, takes[2].cents], [71, null]);
    assert.deepEqual(takes.slice(3, 18).map(({dynamic}) => dynamic), [0, 1, 2].flatMap((dynamic) => new Array(5).fill(dynamic)));
    assert.equal(Math.max(...takes[0].profile.flat()), 0);
});
