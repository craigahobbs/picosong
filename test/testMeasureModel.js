// Licensed under the MIT License
// https://github.com/craigahobbs/picosong/blob/main/LICENSE

// The struck and plucked instruments' models (measure/gmodel.js, measure/piano/) - built from the kept measurements, and
// from recordings whose notes are known

import {DYNS, buildModel, knockCalibration, main as modelMain, modelRows, stringOf, synthesize, tableAt} from '../measure/gmodel.js';
import {
    KNOCK_BANDS, knockLater, knockLaterSeconds, knockLevel, measureKnock, measureNoteKnock, measurePluck, pluckOnset
} from '../measure/pluckedNote.js';
import {SR, dB, findOnset, mean, noteFrequency, noteName, peakNear, peakOf, spectrum} from '../measure/dsp.js';
import {addNoise, addTone, measureFolder, pluckedRecording, silence} from './measureUtil.js';
import {components, main as resynthMain, resynthesize} from '../measure/piano/resynth.js';
import {existsSync, mkdirSync, readFileSync, writeFileSync} from 'node:fs';
import {joinSamples, readWav, writeFloatWav} from '../measure/wav.js';
import {measureNote, main as pianoMain, tableAt as pianoTableAt} from '../measure/piano/model.js';
import {main as analyzeMain} from '../measure/piano/analyze.js';
import {strict as assert} from 'node:assert';
import {join} from 'node:path';
import {main as knockMain} from '../measure/piano/knock.js';
import {measureRoot} from '../measure/script.js';
import test from 'node:test';


const readJSON = (path) => JSON.parse(readFileSync(path, 'utf-8'));


// Assert that a value is within a tolerance of what it should be
function assertNear(value, expected, tolerance, what = '') {
    assert.ok(Math.abs(value - expected) <= tolerance, `${what} ${value} isn't within ${tolerance} of ${expected}`);
}


// A knock whose bands are a level, each - and a note's row, as pluckedAnalyze.js measures it
const flatKnock = (level, decay = -200) => ({'bands': KNOCK_BANDS.map(() => level), decay});
const noteRow = (note, dyn, partials, other = {}) => (
    {note, dyn, 'cents': 0, 'B': 1e-4, 'tuning': 0, partials, 'knock': flatKnock(-60), 'fret': 0, 'string': 'E', ...other}
);


// The level of a frequency in samples, in dB, at a time
const levelAt = (samples, frequency, seconds) => (
    dB(peakNear(spectrum(samples, Math.round(seconds * SR), 8192), SR / 8192, frequency, 15).amplitude)
);


//
// measure/gmodel.js - the model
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
    const rows = modelRows([
        ...[60, 61, 62, 63].map((note) => noteRow(note, 'mf', partials(-20))),
        noteRow(64, 'mf', partials(-33)), noteRow(65, 'mf', partials(-31)), noteRow(80, 'mf', partials(-60)),
        noteRow(60, 'ff', partials(-50), {'knock': flatKnock(-60, -10), 'B': 0}), noteRow(61, 'ff', partials(-10), {'knock': null})
    ], 'harp');
    assert.deepEqual(names(rows), ['mf.60.E', 'mf.61.E', 'mf.62.E', 'mf.63.E', 'mf.65.E', 'mf.80.E', 'ff.60.E', 'ff.61.E']);

    // A knock that doesn't fade isn't a knock, and a string's inharmonicity is more than zero
    assert.deepEqual(rows.map(({knock}) => knock?.decay ?? null), [-200, -200, -200, -200, -200, -200, null, null]);
    assert.deepEqual(rows.slice(-2).map((row) => row.B), [1e-6, 1e-4]);
});


const MODELS = ['banjo', 'bass', 'ebass', 'eguitar', 'guitar', 'harp', 'harpsi', 'piano', 'pizz/cello', 'pizz/viola', 'pizz/violin'];
for (const name of MODELS) {
    test(`the model of the ${name}`, (context) => {
        const folder = measureFolder(context, [`${name}/raw.json`]);
        if (name === 'piano') {
            pianoMain(['build'], folder);
        } else {
            modelMain([name, 'build'], folder);
        }
        assert.deepEqual(readJSON(join(folder.root, name, 'model.json')), readJSON(join(measureRoot, name, 'model.json')));
        assert.deepEqual(folder.lines.map((line) => line.split(' ', 2).join(' ')), ['pp knock', 'mf knock', 'ff knock']);
    });
}


test('buildModel', () => {
    // The knock's level rises 0.5 dB each note - it's -60 dB at middle C, which isn't the notes' middle - and its lowest
    // and highest bands, and one between, are missing
    const notes = DYNS.flatMap((dyn) => [40, 44, 54].map((note) => {
        const knock = flatKnock(-60 + (note - 60) / 2);
        knock.bands[5] += 6;
        knock.bands[0] = null;
        knock.bands[3] = null;
        knock.bands[KNOCK_BANDS.length - 1] = -99;
        return noteRow(note, dyn, [[1, -10, -5, 1, -2], [2, -20, -9, 1, -3]], {knock});
    }));

    // A pp note's fades are its mf note's - but those of a partial that its mf note hasn't
    notes[0].partials = [[1, -30, -50, 0.1, -40], [3, -40, -60, 0.2, -30]];
    const lines = [];
    const {knocks, 'notes': rows} = buildModel(notes, (...values) => lines.push(values.join(' ')));
    assert.equal(knocks.mf.level[1], 0.5);
    assertNear(knocks.mf.level[0], -60, 2);
    assert.equal(knocks.mf.decay, -200);
    assert.deepEqual(knocks.mf.shape.slice(0, 7), [-6, 0, 0, 0, 0, 6, 0].map((value, ix) => (ix === 0 ? knocks.mf.shape[0] : value)));
    assert.equal(knocks.mf.shape[0], knocks.mf.shape[1]);
    assert.equal(knocks.mf.shape.at(-1), knocks.mf.shape.at(-2) - 6);
    assert.deepEqual(rows[0].partials, [[1, -30, -5, 1, -2], [3, -40, -60, 0.2, -30]]);
    assert.equal(lines[1], `mf knock ${JSON.stringify(knocks.mf)}`);
});


test('buildModel, the knock\'s level', () => {
    // Notes that are synthesized with a knock, and measured as recordings are - each a stiff string's twelve partials. As a
    // note starts, its partials' start is measured as a knock, far louder than its knock is.
    const measuredNotes = (knockDb) => [48, 55, 60, 64, 70].flatMap((note) => {
        const partials = Array.from({'length': 12}, (unused, ix) => [ix + 1, -13 - 3 * ix, -10 - 2 * ix, 0, -10 - 2 * ix]);
        const samples = synthesize({'cents': 0, 'B': 4e-4, partials, 'knock': flatKnock(knockDb, -150)}, note, 1);
        const measured = measurePluck(joinSamples([silence(0.2), samples]), note);
        return DYNS.map((dyn) => ({note, dyn, 'fret': 0, 'string': 'E', ...measured, 'B': 4e-4}));
    });
    const notes = measuredNotes(-50);
    const started = mean(notes.map(({knock}) => knockLevel(knock.bands)));
    assert.ok(started > -45, `${started}`);

    // The model's knock is the notes' own - its level is moved until the model's notes measure as their recordings do a
    // tenth of a second in, where there's only what's between the partials. (Its decay is measured from the note's start,
    // so it's faster than the knock's own, and its level as the note starts is a little higher.)
    for (const {level} of Object.values(buildModel(notes, () => null).knocks)) {
        assertNear(level[0], -50, 3);
    }

    // Notes that have no knock - their partials' start is measured as one, and their model's is no louder than what's
    // between their partials a tenth of a second in
    const unknocked = measuredNotes(-150);
    const unknockedStarted = mean(unknocked.map(({knock}) => knockLevel(knock.bands)));
    assert.ok(unknockedStarted > -45, `${unknockedStarted}`);
    assert.ok(buildModel(unknocked, () => null).knocks.mf.level[0] < unknockedStarted - 8);

    // A knock is moved 40 dB down at most (its partials alone are louder than its recording, there) - and 10 dB up (a knock
    // that's too quiet to synthesize)
    const strong = [[1, -10, -5, 0, -5], [2, -20, -9, 0, -9]];
    const lost = DYNS.flatMap((dyn) => [50, 60].map((note) => noteRow(note, dyn, strong, {'knock': flatKnock(-150)})));
    assert.deepEqual(buildModel(lost, () => null).knocks.mf.level, [-190, 0]);
    const quiet = DYNS.flatMap((dyn) => [50, 60].map((note) => noteRow(note, dyn, [[1, -150, -5, 0, -5]], {'knock': flatKnock(-115)})));
    assert.deepEqual(buildModel(quiet, () => null).knocks.mf.level, [-105, 0]);
});


test('knockLater', () => {
    // A knock's later frame is the frame that its decay is measured to, a tenth of a second into the note - a lower note's
    // frames are longer
    const knock = flatKnock(-40, -100);
    for (const [note, frame] of [[36, 4096], [60, 2048], [84, 1024]]) {
        const f0 = noteFrequency(note);
        const samples = joinSamples([silence(0.2), synthesize({'cents': 0, 'B': 0, 'partials': [], knock}, note, 0.5)]);
        const analysis = {'partials': []};
        const {bands, decay} = measureNoteKnock(samples, analysis, f0);
        const later = knockLevel(knockLater(samples, analysis, f0, pluckOnset(samples)));
        assertNear(later, knockLevel(bands) + decay * knockLaterSeconds(f0), 1e-9);
        assertNear(knockLaterSeconds(f0), 0.1 - (frame / 4 + 256) / SR, 256 / SR);
    }
});


test('tableAt', () => {
    const levels = {'pp': -30, 'mf': -20, 'ff': -10};
    const model = {
        'notes': DYNS.flatMap((dyn) => [
            noteRow(60, dyn, [[1, levels[dyn], -4, 1, -2], [2, levels[dyn] - 10, -4, 1, -2]]),
            noteRow(64, dyn, [[1, levels[dyn] - 8, -8, 3, -4], [5, levels[dyn] - 20, -8, 3, -4]], {'cents': 4, 'B': 4e-4})
        ]),
        'knocks': Object.fromEntries(DYNS.map((dyn) => (
            [dyn, {'level': [levels[dyn] - 40, 0.5], 'shape': KNOCK_BANDS.map((_center, ix) => -ix), 'decay': levels[dyn] * 10}]
        )))
    };

    // A measured note's table is its measurements
    const table = tableAt(model, 60, 1);
    assert.deepEqual(table.partials, [[1, -20, -4, 1, -2], [2, -30, -4, 1, -2]]);
    assert.deepEqual([table.cents, table.knock.decay, table.knock.bands[0], table.knock.bands[3]], [0, -200, -60, -63]);

    // A note between two is halfway - a partial that the other hasn't fades toward it
    const between = tableAt(model, 62, 1);
    assert.deepEqual(between.partials, [[1, -24, -6, 2, -3], [2, -37.5, -4, 1, -2], [5, -47.5, -8, 3, -4]]);
    assert.equal(between.cents, 2);
    assertNear(between.B, 2e-4, 1e-10);
    assert.equal(between.knock.bands[0], -59);

    // A dynamic between two is, too, and a note beyond the notes is the nearest's
    assert.deepEqual(tableAt(model, 60, 0.5).partials.map(([, level]) => level), [-25, -35]);
    assert.equal(tableAt(model, 60, 1.5).knock.decay, -150);
    assert.equal(tableAt(model, 70, 2).partials[0][1], -18);
    assert.equal(tableAt(model, 50, 0).partials[0][1], -30);

    // Without its own measurements, a note is its neighbors'
    assert.equal(tableAt(model, 60, 1, {'exclude': true}).partials[0][1], -28);

    // A partial that only one of the dynamics has
    model.notes[2].partials.push([3, -50, -4, 1, -2]);
    model.notes[4].partials.push([4, -40, -4, 1, -2]);
    assert.deepEqual(tableAt(model, 60, 1.5).partials.slice(2).map(([number, level]) => [number, level]), [[3, -51.5], [4, -50]]);

    // The piano's knock is no quieter below C3
    assert.equal(tableAt(model, 40, 1).knock.bands[0], -70);
    assert.equal(pianoTableAt(model, 40, 1).knock.bands[0], -66);
});


//
// measure/gmodel.js - the synthesis
//


test('synthesize, the partials', () => {
    // A stiff string's partials - one that fades steadily, one that fades 40 dB per second for half a second and then 4, and
    // one beyond the sample rate's
    const table = {
        'cents': 10, 'B': 1e-3, 'partials': [[1, -10, -6, 0, -6], [2, -20, -40, 0.5, -4], [200, 0, -1, 0, -1]], 'knock': flatKnock(-200)
    };
    const samples = synthesize(table, 60, 2, {'knock': false});
    assert.equal(samples.length, 2 * SR);
    const f0 = noteFrequency(60.1);
    const frequencies = [1, 2].map((number) => number * f0 * Math.sqrt(1 + 1e-3 * number * number));
    const half = 4096 / SR;
    assertNear(levelAt(samples, frequencies[0], 0), -10 - 6 * half, 0.3);
    assertNear(levelAt(samples, frequencies[0], 1), -16 - 6 * half, 0.3);
    assertNear(levelAt(samples, frequencies[1], 0), -20 - 40 * half, 1);
    assertNear(levelAt(samples, frequencies[1], 1.5) - levelAt(samples, frequencies[1], 1), -2, 1);
    assert.ok(levelAt(samples, 3 * f0, 0) < -70);

    // An attack rises from silence
    const attack = synthesize(table, 60, 0.5, {'knock': false, 'attackMs': 50});
    const ratio = (ix) => attack[ix] / samples[ix];
    assertNear(ratio(441), 0.2, 0.001);
    assertNear(ratio(4410), 1, 0.001);
});


test('synthesize, the knock', () => {
    // A knock's bands measure as their levels, and fade at its rate
    assert.equal(knockCalibration().length, KNOCK_BANDS.length);
    const knock = flatKnock(-150, -100);
    knock.bands[12] = -20;
    knock.bands[18] = -30;
    const bandsOf = (samples) => {
        const frames = measureKnock(samples, {'partials': []}, 0, 4096, 1024, 0.3);
        return [12, 18].map((ix) => mean(frames.slice(1, 5).map(({time, bands}) => bands[ix] + 100 * time)));
    };
    const table = {'cents': 0, 'B': 0, 'partials': [], knock};
    const levels = bandsOf(synthesize(table, 60, 0.5));
    assertNear(levels[0], -20, 3);
    assertNear(levels[1], -30, 3);

    // - and are louder by its decibels, after its bands were calibrated or before
    const louder = bandsOf(synthesize(table, 60, 0.5, {'knockDb': 6}));
    louder.forEach((level, ix) => assertNear(level - levels[ix], 6, 1e-3));
    assert.equal(peakOf(synthesize(table, 60, 0.5, {'knock': false})), 0);
});


//
// measure/gmodel.js - the command line
//


// A folder with a model of an instrument, and its notes' recordings - each the model's own synthesized note, after a silence
function modelFolder(context, options) {
    const folder = measureFolder(context);
    const directory = join(folder.root, 'test');
    mkdirSync(join(directory, 'ref'), {'recursive': true});
    const notes = DYNS.flatMap((dyn, ixDyn) => [55, 60, 65].map((note, ixNote) => {
        const level = -30 + 6 * ixDyn;
        const partials = [1, 2, 3, 4].map((number) => [number, level - (3 + ixNote) * number, -6 - number, 0, -6 - number]);
        return noteRow(note, dyn, partials, {'tuning': 20, 'file': `${note}.${dyn}.wav`, 'from': SR / 2, 'knock': flatKnock(-40)});
    }));
    const model = buildModel(notes, () => null);
    writeFileSync(join(directory, 'model.json'), JSON.stringify(model));
    for (const {note, dyn, file} of notes) {
        const samples = synthesize(tableAt(model, note, DYNS.indexOf(dyn)), note + 0.2, 6, options);
        writeFloatWav(join(directory, 'ref', file), joinSamples([silence(0.7), samples]));
    }
    return folder;
}

// The notes' distances that a score printed
const scoresOf = (lines) => [0, 2, 4].map((ix) => lines[ix].split(' ').slice(1).map((text) => Number(text.split(':')[1])));


test('score', (context) => {
    // The recordings are the model's own notes, so there's no distance between them - but from the other notes', there is
    const folder = modelFolder(context);
    modelMain(['test', 'score', 'self'], folder);
    assert.deepEqual(folder.lines.map((line) => line.trim().split(' ')[0]), ['pp', 'mean', 'mf', 'mean', 'ff', 'mean']);
    const self = scoresOf(folder.lines).flat();
    assert.equal(self.length, 9);
    self.forEach((score) => assert.ok(score < 1, `${score}`));
    folder.lines.length = 0;
    modelMain(['test', 'score'], folder);
    const others = scoresOf(folder.lines).flat();
    assert.ok(mean(self) < 0.4 && mean(others) > 0.8);

    // A synthesized note without its knock, or with a louder one, or a slow attack, is farther
    for (const env of [{'KNOCK': '0'}, {'KNOCKDB': '12'}, {'ATTACK': '80'}]) {
        folder.lines.length = 0;
        modelMain(['test', 'score', 'self'], {...folder, env});
        assert.ok(mean(scoresOf(folder.lines).flat()) > mean(self) + 0.3, JSON.stringify(env));
    }
});


test('listen', (context) => {
    // The recording, half a second, and the model's note - from the other notes', so its first partial is 1 dB louder
    const folder = modelFolder(context, {'knock': false});
    modelMain(['test', 'listen', 'mf.55', 'ff.65'], {...folder, 'env': {'KNOCK': '0'}});
    assert.ok(existsSync(join(folder.root, 'test/out/mf.55.model.wav')));
    const samples = readWav(join(folder.root, 'test/out/ff.65.model.wav'));
    assert.equal(samples.length, 8.5 * SR);
    assertNear(peakOf(samples.subarray(0, 4 * SR)), 0.5, 0.001);
    assert.equal(peakOf(samples.subarray(4 * SR, 4.5 * SR)), 0);
    for (const seconds of [0.5, 2]) {
        const [recorded, synthesized] = [0, 4.5].map((start) => levelAt(samples, noteFrequency(65.2), start + seconds));
        assertNear(synthesized - recorded, 1, 0.1);
    }
});


//
// measure/piano/
//


// The piano's recordings - and one of a note that's mislabeled (it's a semitone higher than its name), and one of noise
function pianoFolder(context) {
    const folder = measureFolder(context);
    mkdirSync(join(folder.root, 'piano/ref'), {'recursive': true});
    const write = (dyn, name, samples) => writeFloatWav(join(folder.root, `piano/ref/Piano.${dyn}.${name}.wav`), samples);
    DYNS.forEach((dyn, ix) => {
        for (const note of [40, 60, 72]) {
            write(dyn, noteName(note), pluckedRecording(noteFrequency(note), 3, {'knock': -30 + 5 * ix}));
        }
    });
    write('ff', 'A0', pluckedRecording(noteFrequency(22), 3));
    write('ff', 'B7', addNoise(silence(2), -30));
    writeFileSync(join(folder.root, 'piano/ref/notes.txt'), '');
    return folder;
}


test('measureNote', () => {
    // A note's row is its measured note's, with its partials
    const {measured, row} = measureNote(pluckedRecording(noteFrequency(60.1), 3), 'mf', 60);
    assertNear(measured, 60.1, 0.01);
    assert.deepEqual([row.note, row.dyn], [60, 'mf']);
    assertNear(row.cents, 10, 1);
    assert.deepEqual(row.partials.slice(0, 3).map(([number, level]) => [number, Math.round(level)]), [[1, -20], [2, -23], [3, -26]]);
    assertNear(row.knock.decay, -200, 50);

    // A low note's knock isn't measured, nor a steady noise's
    assert.equal(measureNote(pluckedRecording(noteFrequency(40), 3), 'mf', 40).row.knock, null);
    assert.equal(measureNote(addNoise(pluckedRecording(noteFrequency(60), 3), -30), 'mf', 60).row.knock, null);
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


test('the piano\'s model', (context) => {
    const folder = pianoFolder(context);
    const {root, lines} = folder;
    // (a recording that's another's, under a second name, isn't used)
    writeFloatWav(join(root, 'piano/ref/Piano.pp.C1.wav'), pluckedRecording(noteFrequency(23), 3));
    pianoMain(['measure'], folder);
    assert.match(lines[0], /^skip Piano\.ff\.B7\.wav \d+\.\d\d$/);
    assert.equal(lines[1], 'rows 10');
    pianoMain(['build'], folder);
    const {notes, knocks} = readJSON(join(root, 'piano/model.json'));
    assert.equal(readJSON(join(root, 'piano/raw.json')).length, notes.length);
    assert.deepEqual(notes.map(({note, dyn}) => `${note} ${dyn}`).sort(), [
        '22 ff', '40 ff', '40 mf', '40 pp', '60 ff', '60 mf', '60 pp', '72 ff', '72 mf', '72 pp'
    ]);
    // A knock's level between its two notes (C4 and C5 - a lower note's knock isn't measured)
    const meanLevel = ({'level': [level, slope]}) => level + 6 * slope;
    // (a quiet knock is measured louder than it is - with what its partials leave in its bands)
    assertNear(meanLevel(knocks.ff) - meanLevel(knocks.pp), 8, 2);
    assert.ok(meanLevel(knocks.pp) < meanLevel(knocks.mf) && meanLevel(knocks.mf) < meanLevel(knocks.ff));

    // With recordings that are its own notes, there's little distance from them - and from its other notes', there's more. (The
    // mislabeled recording's note has none of its own name)
    for (const {note, dyn} of notes.filter((row) => row.note !== 22)) {
        const samples = synthesize(pianoTableAt({notes, knocks}, note, DYNS.indexOf(dyn)), note, 6);
        writeFloatWav(join(root, `piano/ref/Piano.${dyn}.${noteName(note)}.wav`), joinSamples([silence(0.2), samples]));
    }
    lines.length = 0;
    pianoMain(['score', 'self'], folder);
    const self = scoresOf(lines);
    assert.deepEqual(self.map((scores) => scores.length), [3, 3, 3]);
    self.flat().forEach((score) => assert.ok(score < 3, `${score}`));
    lines.length = 0;
    pianoMain(['score'], folder);
    assert.ok(mean(scoresOf(lines).flat()) > mean(self.flat()) + 1);

    pianoMain(['listen', 'Piano.mf.C4'], folder);
    const samples = readWav(join(root, 'piano/out/Piano.mf.C4.model.wav'));
    assert.equal(samples.length, 8.5 * SR);
    assertNear(peakOf(samples.subarray(0, 4 * SR)), 0.5, 0.001);
    assertNear(levelAt(samples, noteFrequency(60), 5) - levelAt(samples, noteFrequency(60), 0.5), 0, 3);
});


test('the piano\'s analysis', (context) => {
    const folder = pianoFolder(context);
    analyzeMain([], folder);
    const analysis = readJSON(join(folder.root, 'piano/analysis.json'));
    assert.equal(analysis.length, 11);
    const {note, dyn, f0, partials} = analysis.find(({name}) => name === 'C4');
    assert.deepEqual([note, dyn], [60, 'ff']);
    assertNear(1200 * Math.log2(f0 / noteFrequency(60)), 0, 0.5);
    assertNear(partials[0].level0, -20, 1);
    const line = folder.lines.find((text) => text.startsWith('C4   ff'));
    assert.match(line, /^C4 {3}ff f0=261\.\d\d \(-?0\.\dc\) B=\S+ partials=\d+ p1: -(19|20)\.\ddB -\S+\/-\S+ dB\/s knee \d\.\d\d$/);
    assert.ok(folder.lines.some((text) => /^B7 .* p1: -$/.test(text)));
});


test('the piano\'s knock', (context) => {
    const folder = pianoFolder(context);
    knockMain(['Piano.ff.C5', 'Piano.pp.E2'], folder);
    assert.equal(folder.lines.length, 26);
    assert.match(folder.lines[0], /^Piano\.ff\.C5 bands: 50 63 79 100 /);
    const rows = folder.lines.slice(1, 13).map((line) => line.trim().split(/\s+/));
    rows.slice(1).forEach(([time], ix) => assertNear(time - rows[ix][0], 3 * 256 / SR, 0.0011));

    // The knock fades, and a low note's bands that are all partials' have no level
    const levelOf = (row) => mean(row.slice(12, 20).map(Number).filter(Number.isFinite));
    assert.ok(levelOf(rows[3]) > levelOf(rows[8]) + 5);
    assert.ok(folder.lines.slice(14).some((line) => line.includes('  .')));
});


test('the piano\'s resynthesis', (context) => {
    // A partial's two sounds - a steady fade is one, and a knee's is two
    const LN = Math.log(10) / 20;
    assert.deepEqual(components({'level0': 0, 'slope1': -10, 'knee': 0, 'slope2': -10}), [
        {'amplitude': 1, 'rate': 10 * LN}, {'amplitude': 0, 'rate': 10 * LN}
    ]);
    const [fast, slow] = components({'level0': 0, 'slope1': -40, 'knee': 1, 'slope2': -10});
    assertNear(dB(slow.amplitude), -30, 1e-9);
    assertNear(fast.amplitude + slow.amplitude, 1, 1e-12);
    assertNear(slow.rate, 10 * LN, 1e-12);

    // A resynthesized partial is at its frequency, level, and fade
    const samples = resynthesize({'partials': [
        {'frequency': 500, 'level0': -10, 'slope1': -20, 'knee': 0, 'slope2': -20},
        {'frequency': 900, 'level0': -10, 'slope1': -400, 'knee': 0, 'slope2': -400}
    ]}, 1);
    assert.equal(samples.length, SR);
    assertNear(levelAt(samples, 500, 0), -10 - 20 * 4096 / SR, 0.5);
    assertNear(levelAt(samples, 500, 0.5), -20 - 20 * 4096 / SR, 0.5);
    assert.ok(levelAt(samples, 900, 0.5) < -80);

    const folder = pianoFolder(context);
    resynthMain(['Piano.mf.C4'], folder);
    assert.match(folder.lines[0], /^Piano\.mf\.C4 partials \d+$/);
    const compared = readWav(join(folder.root, 'piano/out/Piano.mf.C4.compare.wav'));
    assert.equal(compared.length, 10.5 * SR);
    const recorded = compared.subarray(0, 5 * SR), synthesized = compared.subarray(5.5 * SR);
    assertNear(levelAt(recorded, noteFrequency(60), 1), levelAt(synthesized, noteFrequency(60), 1), 0.6);
    assert.equal(findOnset(synthesized), 0);
});
