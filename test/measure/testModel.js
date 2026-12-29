// Licensed under the MIT License
// https://github.com/craigahobbs/picosong/blob/main/LICENSE

// The struck and plucked instruments' models (measure/gmodel.js, measure/piano/) - built from the kept measurements, and
// from recordings whose notes are known

import {DYNS, buildModel, main as modelMain, modelRows, stringOf, tableAt} from '../../measure/gmodel.js';
import {addNoise, addTone, measureFolder, pluckedRecording, silence} from './util.js';
import {measureNote, main as pianoMain} from '../../measure/piano/measure.js';
import {mkdirSync, readFileSync, writeFileSync} from 'node:fs';
import {noteFrequency, noteName} from '../../measure/dsp.js';
import {strict as assert} from 'node:assert';
import {join} from 'node:path';
import {measureRoot} from '../../measure/script.js';
import test from 'node:test';
import {writeFloatWav} from '../../measure/wav.js';


const readJSON = (path) => JSON.parse(readFileSync(path, 'utf-8'));


// Assert that a value is within a tolerance of what it should be
function assertNear(value, expected, tolerance, what = '') {
    assert.ok(Math.abs(value - expected) <= tolerance, `${what} ${value} isn't within ${tolerance} of ${expected}`);
}


// A note's row, as pluckedAnalyze.js measures it
const noteRow = (note, dyn, partials, other = {}) => (
    {note, dyn, 'cents': 0, 'B': 1e-4, 'tuning': 0, partials, 'fret': 0, 'string': 'E', ...other}
);


//
// measure/gmodel.js
//


test('stringOf', () => {
    const strings = {'A': 45, 'E': 40, 'D': 50};
    assert.deepEqual([40, 44, 45, 49, 60, 30].map((note) => stringOf(note, strings)), ['E', 'E', 'A', 'A', 'D', 'E']);
});


test('modelRows', () => {
    const partials = (level) => [[1, level, -5, 0, -5], [2, level - 10, -5, 0, -5]];
    const names = (rows) => rows.map(({note, dyn, string}) => `${dyn}.${note}.${string}`);

    // A note's row is its string's (the highest string that has it), or its lowest fret's
    const guitar = modelRows([
        noteRow(60, 'mf', partials(-20), {'string': 'sulG', 'fret': 5}), noteRow(60, 'mf', partials(-20), {'string': 'sulB', 'fret': 1}),
        noteRow(61, 'mf', partials(-20), {'string': 'sulD', 'fret': 11}), noteRow(61, 'mf', partials(-20), {'string': 'sulG', 'fret': 6})
    ], 'guitar');
    assert.deepEqual(names(guitar), ['mf.60.sulB', 'mf.61.sulG']);

    // A weak take - more than 12 dB below the median of its dynamic's notes within 5 semitones (two, at least) - is left out
    const raw = [
        ...[60, 61, 62, 63].map((note) => noteRow(note, 'mf', partials(-20))),
        noteRow(64, 'mf', partials(-33)), noteRow(65, 'mf', partials(-31)), noteRow(80, 'mf', partials(-60)),
        noteRow(60, 'ff', partials(-50), {'B': 0}), noteRow(61, 'ff', partials(-10))
    ];
    const rows = modelRows(raw, 'harp');
    assert.deepEqual(names(rows), ['mf.60.E', 'mf.61.E', 'mf.62.E', 'mf.63.E', 'mf.65.E', 'mf.80.E', 'ff.60.E', 'ff.61.E']);

    // - but not a piano's
    assert.equal(modelRows(raw, 'piano').length, raw.length);

    // A string's inharmonicity is more than zero
    assert.deepEqual(rows.slice(-2).map((row) => row.B), [1e-6, 1e-4]);
});


const MODELS = ['banjo', 'bass', 'ebass', 'eguitar', 'guitar', 'harp', 'harpsi', 'piano', 'pizz/cello', 'pizz/viola', 'pizz/violin'];
for (const name of MODELS) {
    test(`the model of the ${name}`, (context) => {
        const folder = measureFolder(context, [`${name}/raw.json`]);
        modelMain([name], folder);
        assert.deepEqual(readJSON(join(folder.root, name, 'model.json')), readJSON(join(measureRoot, name, 'model.json')));
    });
}


test('buildModel', () => {
    // A pp note's fades are its mf note's - but those of a partial that its mf note hasn't
    const partials = [[1, -10, -5, 0, -5], [2, -20, -9, 0, -9]];
    const notes = DYNS.flatMap((dyn) => [40, 44].map((note) => noteRow(note, dyn, partials)));
    notes[0].partials = [[1, -30, -5, 0, -5], [2, -30, -50, 0, -50], [3, -40, -60, 0.2, -30]];
    const [{'partials': [first, second, third]}, ...others] = buildModel(notes).notes;
    assert.deepEqual(first, [1, -30, -5, 0, -5]);
    assert.deepEqual(third, [3, -40, -60, 0.2, -30]);

    // - and its level is moved to be nearest its own over its start (a partial that fades slower starts lower)
    assert.deepEqual([second[0], ...second.slice(2)], [2, -9, 0, -9]);
    assertNear(second[1], -33, 1);
    others.forEach((row) => assert.deepEqual(row.partials, partials));
});


test('tableAt', () => {
    const levels = {'pp': -30, 'mf': -20, 'ff': -10};
    const model = {
        'notes': DYNS.flatMap((dyn) => [
            noteRow(60, dyn, [[1, levels[dyn], -4, 1, -2], [2, levels[dyn] - 10, -4, 1, -2]]),
            noteRow(64, dyn, [[1, levels[dyn] - 8, -8, 3, -4], [5, levels[dyn] - 20, -8, 3, -4]], {'cents': 4, 'B': 4e-4})
        ])
    };

    // A measured note's table is its measurements
    const table = tableAt(model, 60, 1);
    assert.deepEqual(table.partials, [[1, -20, -4, 1, -2], [2, -30, -4, 1, -2]]);
    assert.equal(table.cents, 0);

    // A note between two is halfway - a partial that the other hasn't fades toward it
    const between = tableAt(model, 62, 1);
    assert.deepEqual(between.partials, [[1, -24, -6, 2, -3], [2, -37.5, -4, 1, -2], [5, -47.5, -8, 3, -4]]);
    assert.equal(between.cents, 2);
    assertNear(between.B, 2e-4, 1e-10);

    // A dynamic between two is, too, and a note beyond the notes is the nearest's
    assert.deepEqual(tableAt(model, 60, 0.5).partials.map(([, level]) => level), [-25, -35]);
    assert.equal(tableAt(model, 70, 2).partials[0][1], -18);
    assert.equal(tableAt(model, 50, 0).partials[0][1], -30);

    // A partial that only one of the dynamics has
    model.notes[2].partials.push([3, -50, -4, 1, -2]);
    model.notes[4].partials.push([4, -40, -4, 1, -2]);
    assert.deepEqual(tableAt(model, 60, 1.5).partials.slice(2).map(([number, level]) => [number, level]), [[3, -51.5], [4, -50]]);
});


//
// measure/piano/
//


test('measureNote', () => {
    // A note's row is its measured note's, with its partials
    const {measured, row} = measureNote(pluckedRecording(noteFrequency(60.1), 3), 'mf', 60);
    assertNear(measured, 60.1, 0.01);
    assert.deepEqual([row.note, row.dyn], [60, 'mf']);
    assertNear(row.cents, 10, 1);
    assert.deepEqual(row.partials.slice(0, 3).map(([number, level]) => [number, Math.round(level)]), [[1, -20], [2, -23], [3, -26]]);
    assert.equal(measureNote(silence(2), 'mf', 60).row, null);

    // A high note has too few partials to fit its tuning to - it's where its fundamental is (a piano's highest notes are
    // tuned sharp), and a recording that's flat of its name is the note below
    const high = pluckedRecording(noteFrequency(105.45), 3, {'count': 2});
    for (const named of [105, 106]) {
        const sharp = measureNote(high, 'mf', named);
        assertNear(sharp.measured, 105.45, 0.01);
        assert.equal(sharp.row.note, 105);
        assertNear(sharp.row.cents, 45, 1);
        assert.deepEqual(sharp.row.partials.map(([number, level]) => [number, Math.round(level)]), [[1, -20], [2, -23]]);
    }

    // A recording that's mostly not its note isn't measured - a thump, with a little of its note
    const thump = addNoise(silence(3), -30, -20, 0.05);
    addTone(thump, noteFrequency(108.5), -75, -10, 0.05);
    assert.equal(measureNote(thump, 'pp', 108).row, null);
});


test('the piano\'s measurements', (context) => {
    // The recordings - one of a note that's mislabeled (it's a semitone higher than its name), one of noise, and one that's
    // another's, under a second name (it isn't used)
    const folder = measureFolder(context);
    const {root, lines} = folder;
    mkdirSync(join(root, 'piano/ref'), {'recursive': true});
    const write = (name, samples) => writeFloatWav(join(root, `piano/ref/Piano.${name}.wav`), samples);
    for (const [dyn, note] of [['pp', 60], ['mf', 40], ['ff', 72]]) {
        write(`${dyn}.${noteName(note)}`, pluckedRecording(noteFrequency(note), 3));
    }
    write('ff.A0', pluckedRecording(noteFrequency(22), 3));
    write('ff.B7', addNoise(silence(2), -30));
    write('pp.C1', pluckedRecording(noteFrequency(23), 3));
    writeFileSync(join(root, 'piano/ref/notes.txt'), '');
    pianoMain([], folder);
    assert.match(lines[0], /^skip Piano\.ff\.B7\.wav \d+\.\d\d$/);
    assert.equal(lines[1], 'rows 4');
    const rows = readJSON(join(root, 'piano/raw.json'));
    assert.deepEqual(rows.map(({note, dyn, file, from, to}) => [note, dyn, file, from, to]), [
        [22, 'ff', 'Piano.ff.A0.wav', 0, 132300], [72, 'ff', 'Piano.ff.C5.wav', 0, 132300],
        [40, 'mf', 'Piano.mf.E2.wav', 0, 132300], [60, 'pp', 'Piano.pp.C4.wav', 0, 132300]
    ]);
});
