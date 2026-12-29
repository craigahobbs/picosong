// Licensed under the MIT License
// https://github.com/craigahobbs/picosong/blob/main/LICENSE

// The plucked instruments' measuring (measure/) - synthesized recordings, whose notes, partials, and fades are known, are
// measured as the real ones were

import {
    KNOCK_BANDS, analyzeNote, fitPitch, highPass, keptPartials, knockLevel, measureKnock, measureNoteKnock, measurePluck, partialsShare,
    pluckOnset, truePitch
} from '../measure/pluckedNote.js';
import {NOTE_FILES, main as analyzeMain} from '../measure/pluckedAnalyze.js';
import {STRINGS, f0Of, findNotes, noteScores, runNotes, runOf, main as runsMain, segments, stringsOf} from '../measure/runs.js';
import {addNoise, addTone, heldRecording, measureFolder, pluckedRecording, silence} from './measureUtil.js';
import {main as convertMain, lowestPeak, numberedName} from '../measure/convert.js';
import {dynamicShift, main as dynamicsMain} from '../measure/dynamics.js';
import {existsSync, mkdirSync, readFileSync, writeFileSync} from 'node:fs';
import {main as filterMain, keepPlucks} from '../measure/pizz/filter.js';
import {findOnset, noteFrequency, spectrum} from '../measure/dsp.js';
import {joinSamples, readWav, writeFloatWav, writeWav} from '../measure/wav.js';
import {main as rateMain, resampled} from '../measure/rate.js';
import {strict as assert} from 'node:assert';
import {main as banjoSurveyMain} from '../measure/banjo/survey.js';
import {findOnsetNotes} from '../measure/pizz/onsets.js';
import {join} from 'node:path';
import {measureRoot} from '../measure/script.js';
import {main as sitarMain} from '../measure/sitar/analyze.js';
import test from 'node:test';


const keptJSON = (path) => JSON.parse(readFileSync(join(measureRoot, path), 'utf-8'));


// Assert that a value is within a tolerance of what it should be
function assertNear(value, expected, tolerance, what = '') {
    assert.ok(Math.abs(value - expected) <= tolerance, `${what} ${value} isn't within ${tolerance} of ${expected}`);
}


// Assert that the partials of a plucked recording (see measureUtil.js's pluckedRecording) are what it was made with
function assertPartials(partials, tolerance = 1) {
    const [numbers, levels, fades] = [0, 1, 2].map((ix) => partials.slice(0, 5).map((partial) => partial[ix]));
    assert.deepEqual(numbers, [1, 2, 3, 4, 5]);
    levels.forEach((level, ix) => assertNear(level, -20 - 3 * ix, tolerance, `partial ${ix + 1}'s level`));
    fades.forEach((fade, ix) => assertNear(fade, -10 - 2 * ix, tolerance, `partial ${ix + 1}'s fade`));
}


// Write a folder's recordings
function writeRecordings(directory, recordings, write = writeFloatWav) {
    mkdirSync(directory, {'recursive': true});
    for (const [name, samples] of Object.entries(recordings)) {
        write(join(directory, name), samples);
    }
}


// A run's recording - its notes in turn, a number of seconds each
const pluckedRun = (notes, seconds) => joinSamples(notes.map((note) => pluckedRecording(noteFrequency(note), seconds)));


//
// measure/pluckedNote.js
//


test('highPass', () => {
    // A tone at the cutoff is 3 dB quieter, one ten times above is as it was, and one ten times below is 40 dB quieter
    const levelOf = (frequency) => {
        const samples = highPass(addTone(silence(2), frequency, 0), 50);
        return 20 * Math.log10(samples.subarray(44100).reduce((peak, value) => Math.max(peak, Math.abs(value)), 0));
    };
    assertNear(levelOf(50), -3.01, 0.05);
    assertNear(levelOf(500), 0, 0.01);
    assertNear(levelOf(5), -40, 0.1);
});


test('truePitch, fitPitch', () => {
    // A note that's 30 cents sharp, whose string is stiff
    const samples = pluckedRecording(noteFrequency(57.3), 3);
    const pitch = truePitch(samples, 57, 4410);
    assertNear(pitch, 57.3, 0.03);
    const {f0, 'B': inharmonicity} = fitPitch(samples, pitch, 4410);
    assertNear(1200 * Math.log2(f0 / noteFrequency(57.3)), 0, 1);
    assertNear(inharmonicity, 1e-4, 1e-5);

    // A note with one harmonic in the recording can't be fitted - it's the nominal's
    assert.deepEqual(fitPitch(addTone(silence(1), 11000, -20), 125, 0), {'f0': noteFrequency(125), 'B': 0});

    // A high note's twelfth harmonic is beyond the recording's
    const high = pluckedRecording(noteFrequency(101.2), 2, {'count': 7});
    assertNear(truePitch(high, 101, 4410), 101.2, 0.03);
    assertNear(fitPitch(high, 101.2, 4410).f0, noteFrequency(101.2), 2);
});


test('pluckOnset', () => {
    // A quiet sound before a pluck (a twentieth of its level) isn't its onset
    const samples = addTone(addTone(silence(1), 300, -36, 0, 0.1), 220, -10, -10, 0.5);
    assertNear(findOnset(samples) / 44100, 0.1, 0.003);
    assertNear(pluckOnset(samples) / 44100, 0.5, 0.003);
});


test('analyzeNote', () => {
    // A low, a middle, and a high note - each one's pitch, inharmonicity, and partials
    for (const [note, inharmonicity] of [[33, 2e-4], [50, 1e-4], [76, 5e-4]]) {
        const analysis = analyzeNote(pluckedRecording(noteFrequency(note + 0.1), 4, {inharmonicity}), note);
        assertNear(analysis.cents, 10, 1, `${note}'s tuning`);
        assertNear(analysis.B, inharmonicity, inharmonicity / 5, `${note}'s inharmonicity`);
        assertPartials(keptPartials(analysis.partials));
        assert.ok(analysis.peak < -20 && analysis.peak > -30);
    }

    // With a known tuning, its partials are where it says
    const {f0, 'B': fixed, partials} = analyzeNote(pluckedRecording(220, 3), 57, {'f0': 220, 'B': 0});
    assert.deepEqual([f0, fixed], [220, 0]);
    assert.deepEqual(partials.slice(0, 3).map(({frequency}) => frequency), [220, 440, 660]);
});


test('analyzeNote, two fades', () => {
    // A partial that fades 60 dB per second for half a second, and then 6 dB per second
    const samples = addNoise(silence(5), -95);
    for (let ix = 2205; ix < samples.length; ix++) {
        const time = (ix - 2205) / 44100;
        const level = -10 - 60 * Math.min(time, 0.5) - 6 * Math.max(time - 0.5, 0);
        samples[ix] += 10 ** (level / 20) * Math.sin(2 * Math.PI * 440 * time);
    }
    addTone(samples, 880, -20, -10, 0.05);
    const [first, second] = analyzeNote(samples, 69).partials;
    assertNear(first.level0, -10, 1.5);
    assertNear(first.slope1, -60, 3);
    assertNear(first.knee, 0.5, 0.05);
    assertNear(first.slope2, -6, 1);
    assertNear(second.slope1, -10, 1);
    assertNear(second.slope2, -10, 1);

    // A partial's fades are fitted to its level by its loudness - a quick fall at its start is its first fade, and its bend
    // isn't its long, quiet end's (it falls 60 dB per second for three tenths of a second, then 10 dB per second for two
    // seconds, and then 2 dB per second - fitted with every moment weighed the same, it starts 10 dB too low, and bends
    // after 1.8 seconds)
    const bent = addNoise(silence(9), -120);
    for (let ix = 2205; ix < bent.length; ix++) {
        const time = (ix - 2205) / 44100;
        const level = -10 - 60 * Math.min(time, 0.3) - 10 * Math.min(Math.max(time - 0.3, 0), 2) - 2 * Math.max(time - 2.3, 0);
        bent[ix] += 10 ** (level / 20) * Math.sin(2 * Math.PI * 440 * time);
    }
    const [loud] = analyzeNote(bent, 69).partials;
    assertNear(loud.level0, -10, 1.5);
    assertNear(loud.slope1, -55, 10);
    assertNear(loud.knee, 0.4, 0.1);
    assert.ok(loud.slope2 > -8 && loud.slope2 < -2);

    // A partial that fades from its first frame started above the frame's level - its level at the frame's middle - by its
    // fade's, 6 dB at most
    const fading = (fade) => analyzeNote(addTone(addNoise(silence(2), -120), 440, -10, fade, 0.05), 69).partials[0];
    const [slow, fast, faster] = [fading(-30), fading(-200), fading(-600)];
    assertNear(slow.level0, -10, 0.5);
    assertNear(fast.level0, -10, 1);
    assert.ok(fast.level < -13);
    assertNear(faster.level0 - faster.level, 7, 0.1);

    // A recording that's too short to measure a fade in has a fast one
    const [short] = analyzeNote(addTone(silence(0.07), 440, -10), 69).partials;
    assertNear(short.level0, -10, 1);
    assert.deepEqual([short.slope1, short.knee, short.slope2, short.end], [-200, 0, -200, 0]);

    // A silence has none
    assert.deepEqual(analyzeNote(silence(2), 69).partials, []);
});


test('measureKnock', () => {
    // White noise's third-octave bands rise a decibel each, and a partial's bins are left out
    const noise = addNoise(silence(1), -30);
    const levelsOf = (samples, partials) => {
        const frames = measureKnock(samples, {partials}, 0, 4096, 1024, 0.9).slice(1, -4);
        return KNOCK_BANDS.map((_center, ix) => frames.reduce((sum, {bands}) => sum + bands[ix], 0) / frames.length);
    };
    const bands = levelsOf(noise, []);
    assertNear(bands[20] - bands[14], 6, 1);
    const withPartial = levelsOf(addTone(noise.slice(), 800, -10), [{'frequency': 800}]);
    assertNear(withPartial[12], bands[12], 2);
    assert.ok(levelsOf(addTone(noise.slice(), 800, -10), [])[12] > bands[12] + 10);

    // A band that's all partials' has no level
    const [{'bands': [, , , , , , , narrow]}] = measureKnock(noise, {'partials': [{'frequency': 252}]}, 0, 1024, 256, 0.1);
    assert.equal(narrow, null);
});


test('knockLevel, measureNoteKnock', () => {
    const bands = KNOCK_BANDS.map((_center, ix) => (ix === 8 ? null : -ix));
    assert.equal(knockLevel(bands), -10.5);
    assert.equal(knockLevel(bands.map(() => null)), null);

    // A knock that fades 200 dB per second
    const samples = pluckedRecording(440, 2, {'knock': -25, 'count': 3});
    const {decay} = measureNoteKnock(samples, {'partials': [440, 880, 1320].map((frequency) => ({frequency}))}, 440);
    assertNear(decay, -200, 40);

    // A low note's partials leave no knock to measure
    const partials = Array.from({'length': 40}, (_unused, ix) => ({'frequency': 41 * (ix + 1)}));
    assert.equal(measureNoteKnock(samples, {partials}, 41), null);
});


test('measurePluck', () => {
    const {cents, 'B': inharmonicity, tuning, partials, knock, share} = measurePluck(pluckedRecording(noteFrequency(45.2), 3), 45);
    assert.equal(cents, 0);
    assert.equal(share, 1);
    assertNear(inharmonicity, 1e-4, 2e-5);
    assertNear(tuning, 20, 2);
    assertPartials(partials);
    assert.equal(knock.bands.length, KNOCK_BANDS.length);
    assert.equal(measurePluck(silence(1), 45), null);

    // How much of a take is a note - all of its own, and of the note an octave below; a part of the note an octave above (its
    // even partials); and none of the next note, or of a silence
    const samples = pluckedRecording(220, 2);
    assertNear(partialsShare(samples, 220, 1e-4), 1, 1e-3);
    assertNear(partialsShare(samples, 110, 1e-4), 1, 1e-3);
    assertNear(partialsShare(samples, 440, 1e-4), 0.28, 0.02);
    assert.ok(partialsShare(samples, 233, 1e-4) < 0.01);
    assert.equal(partialsShare(silence(1), 220, 0), 0);
});


//
// measure/runs.js, measure/pizz/onsets.js
//


test('runOf', () => {
    assert.deepEqual(runOf('Cello.arco.mf.sulC.C2Eb2.wav', STRINGS.cello), {
        'dynamic': 'mf', 'string': 'sulC', 'open': 36, 'notes': [36, 37, 38, 39]
    });
    assert.deepEqual(runOf('Guitar.pp.sul_E.E4.mono.wav', STRINGS.guitar), {'dynamic': 'pp', 'string': 'sul_E', 'open': 64, 'notes': [64]});
    assert.deepEqual(runOf('AltoSax.NoVib.ff.Db3D3.wav', null), {'dynamic': 'ff', 'string': 'none', 'open': 49, 'notes': [49, 50]});
    assert.equal(stringsOf('pizz/cello'), STRINGS.cello);
    assert.equal(stringsOf('sax'), null);

    // The kept measurements' runs' names are read as their rows were
    for (const folder of ['bass', 'guitar']) {
        for (const {file, dyn, string, note, fret} of keptJSON(`${folder}/raw.json`)) {
            const run = runOf(file, STRINGS[folder]);
            assert.deepEqual([run.dynamic, run.string, note - run.open], [dyn, string, fret]);
            assert.ok(run.notes.includes(note));
        }
    }
    for (const folder of ['cello', 'viola', 'violin', 'sax', 'winds/flute', 'winds/tuba']) {
        for (const {file, dynamic, string, open} of keptJSON(`${folder}/notes.json`)) {
            const run = runOf(file, stringsOf(folder));
            assert.deepEqual([run.dynamic, run.string, run.open], [dynamic, string, open]);
        }
    }
});


test('noteScores', () => {
    // A note's harmonics are its own, and a note whose harmonics are beyond the spectrum's scores low
    const scores = noteScores(spectrum(heldRecording(noteFrequency(60), 1), 13230, 16384), 44100 / 16384, [48, 59, 60, 61, 72, 120]);
    assert.equal(scores.indexOf(Math.max(...scores)), 2);
    assert.equal(scores.indexOf(Math.min(...scores)), 5);
});


test('findNotes', () => {
    // A run of three notes, two seconds each - and a note that isn't in it isn't found
    const found = findNotes(pluckedRun([45, 46, 47], 2), [45, 46, 47, 50]);
    assert.deepEqual(found.map(({note}) => note), [45, 46, 47]);
    found.forEach(({start, seconds}, ix) => {
        assertNear(start / 44100, 2 * ix + 0.05, 0.02);
        assertNear(seconds, 1.8, 0.35);
    });
    assert.ok(found[1].rise > 10);

    // A note is its longest stretch
    const [again] = findNotes(joinSamples([pluckedRun([45], 1.2), pluckedRun([50], 2), pluckedRun([45], 3)]), [45, 50]);
    assertNear(again.start / 44100, 3.25, 0.02);
});


test('findOnsetNotes', () => {
    // Short plucks - and a false start, a knock before them, that isn't one of the notes
    const run = pluckedRun([48, 49, 51], 0.7);
    const {found, onsets} = findOnsetNotes(joinSamples([addNoise(silence(0.5), -90), run]), [48, 49, 50, 51]);
    assert.equal(onsets, 3);
    assert.deepEqual(found.map(({note}) => note), [48, 49, 51]);
    found.forEach(({start}, ix) => assertNear(start / 44100, 0.55 + 0.7 * ix, 0.02));

    // An onset whose notes don't fit it isn't found - nor a low note that's out of order
    const {'found': low} = findOnsetNotes(pluckedRun([38, 36, 37], 0.9), [36, 37]);
    assert.deepEqual(low.map(({note}) => note), [36, 37]);
    const {'found': other, 'onsets': otherOnsets} = findOnsetNotes(joinSamples([pluckedRun([60, 60], 0.8)]), [60, 72]);
    assert.equal(otherOnsets, 2);
    assert.deepEqual(other.map(({note}) => note), [60]);
});


test('segments, f0Of', () => {
    // Two notes between silences - the second to the recording's end - and a tick between them that's too short to be one
    const samples = addNoise(silence(4), -90);
    addTone(samples, 220, -20, 0, 0.5, 1.5);
    addTone(samples, 220, -20, 0, 2, 2.1);
    addTone(samples, 330, -20, 0, 2.5, 4);
    const {found, floor, peak} = segments(samples);
    assert.deepEqual(found.map(({start, end}) => [start, end].map((at) => Math.round(at / 4410) / 10)), [[0.5, 1.5], [2.5, 4]]);
    assertNear(floor, -90, 1);
    assertNear(peak, -23, 1);
    assertNear(f0Of(samples, found[0].start, found[0].end), 220, 0.2);
    assertNear(f0Of(samples, found[1].start, found[1].end), 330, 0.3);

    // A digitally silent run's floor is its notes' - its threshold is below its peak
    const silent = addTone(addTone(silence(3), 220, -20, 0, 0, 1), 330, -30, 0, 2, 3);
    assert.equal(segments(silent, true).found.length, 2);
    assert.ok(segments(silent, true).threshold <= segments(silent, true).peak - 20);

    // A noise's f0 is its best guess, and so is a silence's
    const lowest = 44100 / Math.round(44100 / 55);
    for (const samplesOf of [addNoise(silence(2), -20), silence(2)]) {
        const f0 = f0Of(samplesOf, 0, 88200);
        assert.ok(f0 > lowest / 1.1 && f0 < 3300);
    }
});


test('runNotes, a run\'s printed notes', (context) => {
    const folder = measureFolder(context);
    const {root, lines} = folder;
    const held = (notes) => joinSamples(notes.map((note) => heldRecording(noteFrequency(note), 1, 0.2)));
    writeRecordings(root, {
        'Viola.arco.mf.sulC.C3D3.wav': held([48.1, 49, 50]), 'Viola.arco.pp.sulC.C3D3.wav': held([48, 50]),
        'Guitar.mf.sulA.A2B2.mono.wav': pluckedRun([45, 46, 47], 2),
        // A wind's note whose measured pitch is an octave off is its expected note
        'Tuba.mf.C2D2.wav': held([36, 49, 38]), 'Tuba.ff.C2D2.wav': held([36, 38]), 'Tuba.pp.C2D2.wav': held([48.7, 37, 26])
    });
    const pathOf = (name) => join(root, name);

    const {run, notes} = runNotes('viola', pathOf('Viola.arco.mf.sulC.C3D3.wav'));
    assert.equal(run.string, 'sulC');
    assert.deepEqual(notes.map(({note}) => note), [48, 49, 50]);
    assertNear(notes[0].cents, 10, 1);

    runsMain(['viola', 'pitches', pathOf('Viola.arco.mf.sulC.C3D3.wav'), pathOf('Viola.arco.pp.sulC.C3D3.wav')], folder);
    assert.match(lines[0], /^Viola\.arco\.mf\.sulC\.C3D3 {4}chromatic C3\+10 Db3[+-]0 D3[+-]0$/);
    assert.match(lines[1], /^Viola\.arco\.pp\.sulC\.C3D3 {4}IRREGULAR C3[+-]0 D3[+-]0$/);
    lines.length = 0;
    runsMain(['viola', 'segments', pathOf('Viola.arco.mf.sulC.C3D3.wav'), pathOf('Viola.arco.pp.sulC.C3D3.wav')], folder);
    assert.match(lines[0], /^Viola\.arco\.mf\.sulC\.C3D3 {4}3\/3 ok floor -\d+ peak -\d+ 0\.2\+1\.0 1\.6\+1\.0 3\.0\+1\.0$/);
    assert.match(lines[1], /^Viola\.arco\.pp\.sulC\.C3D3 {4}2\/3 MISMATCH /);
    lines.length = 0;
    runsMain(['guitar', 'notes', pathOf('Guitar.mf.sulA.A2B2.mono.wav')], folder);
    assert.match(lines[0], /^Guitar\.mf\.sulA\.A2B2 3\/3: 45@0\.\ds\+\d\.\d 46@2\.\ds\+\d\.\d 47@4\.\ds\+\d\.\d$/);

    // A wind's run's notes are its expected notes, in order, folded by octaves - but one that's more than 50 cents off
    const tuba = (name) => runNotes('winds/tuba', pathOf(name)).notes.map(({note}) => note);
    assert.deepEqual(tuba('Tuba.mf.C2D2.wav'), [36, 37, 38]);
    assert.deepEqual(tuba('Tuba.pp.C2D2.wav'), [37, 38]);

    // - or, if a note is missing, they're found by their pitches
    assert.deepEqual(tuba('Tuba.ff.C2D2.wav'), [36, 38]);
});


//
// The instruments' recordings - measure/pluckedAnalyze.js, measure/convert.js
//


test('the measured notes\' files\' names', () => {
    // The kept measurements' files' names are read as their rows were
    for (const [folder, raw] of [
        ['ebass', 'raw.json'], ['eguitar', 'raw.json'], ['harp', 'raw.mf.json'], ['harpsi', 'raw.mf.json'], ['banjo', 'raw.json']
    ]) {
        const rows = keptJSON(`${folder}/${raw}`).filter(({dyn}) => folder !== 'banjo' || dyn === 'mf');
        assert.ok(rows.length > 20);
        for (const {file, note, dyn} of rows) {
            assert.deepEqual(NOTE_FILES[folder].noteOf(file), {note, dyn}, file);
        }
    }
    assert.equal(NOTE_FILES.ebass.noteOf('noise.wav').dyn, null);
    assert.equal(NOTE_FILES.ebass.noteOf('a2_xx_rr1.wav').dyn, null);
    assert.equal(NOTE_FILES.harp.noteOf('028_x.wav').dyn, null);
});


test('pluckedAnalyze, files of a note', (context) => {
    const folder = measureFolder(context);
    const {root, lines} = folder;
    writeRecordings(join(root, 'eguitar/ref'), {
        'twang_a3_mf_rr1.wav': pluckedRecording(noteFrequency(45), 3), 'twang_c4_f_rr1.wav': pluckedRecording(noteFrequency(48.1), 3),
        'twang_c4_x_rr1.wav': silence(1), 'twang_e4_p_rr1.wav': silence(2)
    });
    analyzeMain(['eguitar'], folder);
    const rows = JSON.parse(readFileSync(join(root, 'eguitar/raw.json'), 'utf-8'));
    assert.deepEqual(rows.map(({note, dyn, file, seconds, from, to}) => [note, dyn, file, seconds, from, to]), [
        [45, 'mf', 'twang_a3_mf_rr1.wav', 3, 0, 132300], [48, 'ff', 'twang_c4_f_rr1.wav', 3, 0, 132300]
    ]);
    assertNear(rows[1].tuning, 10, 1.5);
    for (const {partials} of rows) {
        assertPartials(partials);
    }
    assert.match(lines[0], /^twang_a3_mf_rr1\.wav mf note 45 tuning \S+ B \S+ partials \d+ knock -\d+ levels 1:-20\/-10 2:-23\/-12 /);
    assert.deepEqual(lines.slice(2), ['skip twang_e4_p_rr1.wav', 'rows 2']);

    // A banjo's note's take is its longest, but those that are skipped
    writeRecordings(join(root, 'banjo/ref'), {
        'E3.wav': pluckedRecording(noteFrequency(40), 2), 'E3_1.wav': pluckedRecording(noteFrequency(40), 2.5),
        'E3_2.wav': pluckedRecording(noteFrequency(40), 2.2), 'As4_11.wav': pluckedRecording(noteFrequency(58), 4),
        'As4.wav': pluckedRecording(noteFrequency(58), 2), 'C2.wav': pluckedRecording(noteFrequency(24), 2, {'count': 40, 'knock': -80})
    });
    lines.length = 0;
    analyzeMain(['banjo'], folder);
    const banjoRows = JSON.parse(readFileSync(join(root, 'banjo/raw.mf.json'), 'utf-8'));
    assert.deepEqual(banjoRows.map(({note, file}) => [note, file]), [[24, 'C2.wav'], [40, 'E3_1.wav'], [58, 'As4.wav']]);
    assert.equal(banjoRows[0].knock, null);
    assert.match(lines[0], / knock - levels /);
});


test('pluckedAnalyze, runs', (context) => {
    const folder = measureFolder(context);
    const {root, lines} = folder;
    writeRecordings(join(root, 'guitar/ref'), {'Guitar.mf.sulA.A2B2.mono.wav': pluckedRun([45, 46, 47], 2)});
    analyzeMain(['guitar'], folder);
    const rows = JSON.parse(readFileSync(join(root, 'guitar/raw.json'), 'utf-8'));
    assert.deepEqual(rows.map(({note, dyn, string, fret}) => [note, dyn, string, fret]), [
        [45, 'mf', 'sulA', 0], [46, 'mf', 'sulA', 1], [47, 'mf', 'sulA', 2]
    ]);
    rows.forEach(({partials, from, to}, ix) => {
        assertPartials(partials, 1.5);
        assertNear(from / 44100, 2 * ix, 0.02);
        assertNear(to / 44100, Math.min(2 * ix + 2.05, 6), 0.02);
    });
    assert.deepEqual(lines, ['Guitar.mf.sulA.A2B2.mono.wav 3/3', 'rows 3']);
    assert.deepEqual(rows.map(({share}) => share), [1, 1, 1]);

    // A take that's mostly another sound than its note is misread, and is left out
    const misread = pluckedRun([45, 46, 47], 2);
    addTone(misread, 1.37 * noteFrequency(46), -8, -3, 2.05, 4);
    writeRecordings(join(root, 'guitar/ref'), {'Guitar.mf.sulA.A2B2.mono.wav': misread});
    lines.length = 0;
    analyzeMain(['guitar'], folder);
    assert.deepEqual(JSON.parse(readFileSync(join(root, 'guitar/raw.json'), 'utf-8')).map(({note}) => note), [45, 47]);
    assert.deepEqual(lines, ['skip Guitar.mf.sulA.A2B2.mono.wav 46', 'Guitar.mf.sulA.A2B2.mono.wav 3/3', 'rows 2']);

    // A pizzicato's short notes are found by their onsets - one whose partials are under a hiss (a sweep from 2 to 8 kHz each
    // tenth of a second - it's as loud at each frequency) has none, and is skipped
    const noisy = addNoise(silence(0.9), -90);
    let phase = 0;
    for (let ix = 2205; ix < noisy.length; ix++) {
        phase += 2 * Math.PI * (2000 + 6000 * (ix % 4096) / 4096) / 44100;
        noisy[ix] += 0.1 * Math.sin(phase);
    }
    [1, 2, 3, 4, 5].forEach((number) => addTone(noisy, number * noteFrequency(38), -45, 0, 0.05));
    writeRecordings(join(root, 'pizz/cello/ref'), {
        'Cello.pizz.ff.sulC.C2D2.wav': joinSamples([silence(0.3), pluckedRun([36, 37], 0.9), noisy])
    });
    lines.length = 0;
    analyzeMain(['pizz/cello'], folder);
    const pizzRows = JSON.parse(readFileSync(join(root, 'pizz/cello/raw.json'), 'utf-8'));
    assert.deepEqual(pizzRows.map(({note, dyn, string}) => [note, dyn, string]), [[36, 'ff', 'sulC'], [37, 'ff', 'sulC']]);
    assert.deepEqual(lines, ['skip Cello.pizz.ff.sulC.C2D2.wav 38', 'Cello.pizz.ff.sulC.C2D2.wav 3/3', 'rows 2']);
});


test('convert', (context) => {
    assert.equal(numberedName('KSHarp_E1_mf1.wav'), '028_mf.wav');
    assert.equal(numberedName('KSHarp_F#4_p2.wav'), '066_p.wav');
    assert.equal(numberedName('Harpsi_C2_x.wav'), '036_mf.wav');
    assertNear(lowestPeak(pluckedRecording(110, 2)), 110, 0.5);

    // A folder's recordings are its dl folder's - the electric guitar's keep their names, and their mf's pitches are printed
    const folder = measureFolder(context);
    const {root, lines} = folder;
    writeRecordings(join(root, 'eguitar/dl'), {
        'twang_a3_mf_rr1.wav': pluckedRecording(220, 2), 'twang_a3_f_rr1.wav': pluckedRecording(220, 2)
    }, writeWav);
    convertMain(['eguitar'], folder);
    const samples = readWav(join(root, 'eguitar/ref/twang_a3_f_rr1.wav'));
    assert.deepEqual(samples, readWav(join(root, 'eguitar/dl/twang_a3_f_rr1.wav')));
    assert.deepEqual(lines, ['twang_a3_mf_rr1.wav 2.0s 219.4Hz note 56.95'.replace(/2\.0s.*/, lines[0].slice(20))]);
    assert.match(lines[0], /2\.0s 2(?:19\.\d|20\.\d)Hz note 5[67]\.\d\d$/);

    // The harp's are named for their note, and can be another folder's
    const other = join(root, 'downloaded');
    writeRecordings(other, {'KSHarp_E1_mf1.wav': pluckedRecording(41.2, 1), 'notes.txt': silence(0.1)}, writeWav);
    convertMain(['harp', other], folder);
    assert.ok(existsSync(join(root, 'harp/ref/028_mf.wav')));
    assert.equal(lines.length, 1);
});


test('rate', (context) => {
    // A 1 kHz tone at 96 kHz, in a file at 44.1 kHz, is at its own speed again - as long as it was, and as loud
    const tone = addTone(silence(1), 1000 * 44100 / 96000, -6);
    const samples = resampled(tone, 96000, 44100);
    assert.equal(samples.length, Math.floor(44100 * 44100 / 96000));
    const mag = spectrum(samples, 2048, 16384);
    assertNear(mag.indexOf(Math.max(...mag)) * 44100 / 16384, 1000, 2);
    assertNear(Math.max(...samples.subarray(1000, 19000)), 0.5, 0.005);

    // What's above the slower rate's half is gone
    const high = resampled(addTone(silence(1), 12000, -6), 96000, 44100);
    assert.ok(Math.max(...high.subarray(1000, 19000)) < 1e-4);

    // A folder's recordings are its dl folder's, at their own speed
    const folder = measureFolder(context);
    const {root, lines} = folder;
    writeRecordings(join(root, 'pizz/viola/dl'), {'Viola.pizz.sulC.mf.C3B3.wav': tone, 'notes.txt': silence(0.1)});
    rateMain(['pizz/viola', '96000'], folder);
    assert.deepEqual(readWav(join(root, 'pizz/viola/ref/Viola.pizz.sulC.mf.C3B3.wav')), samples);
    assert.deepEqual(lines, ['Viola.pizz.sulC.mf.C3B3.wav 0.5s']);
});


test('the banjo\'s survey', (context) => {
    const folder = measureFolder(context);
    writeRecordings(join(folder.root, 'banjo/ref'), {'E3.wav': pluckedRecording(noteFrequency(40.2), 2, {'knock': -90})});
    banjoSurveyMain([], folder);
    const [, pitch, end] = folder.lines[0].match(/^E3\.wav {9}named 52 pitch (\S+) len 2\.00 end (-\d+) dB$/);
    assertNear(Number(pitch), 40.2, 0.05);
    assertNear(Number(end), -21, 3);
    assert.equal(folder.lines.length, 1);
});


test('the pizzicato\'s filter', (context) => {
    // Notes in tune with each other, but one that's cut short, and one that's 20 dB quieter than its neighbors
    const row = (note, level, other = {}) => (
        {note, 'dyn': 'mf', 'seconds': 1, 'partials': [[1, level, -5, 1, -5], [2, level - 5, -5, 1, -5]], ...other}
    );
    const rows = [
        row(48, -20), row(49, -40), row(50, -22), row(51, -18), row(52, -20, {'seconds': 0.3}), row(70, -60),
        row(49, -40, {'dyn': 'pp'})
    ];
    assert.deepEqual(keepPlucks(rows), [rows[0], rows[2], rows[3], rows[5], rows[6]]);

    const folder = measureFolder(context);
    const [raw, all] = ['raw.json', 'raw.all.json'].map((name) => join(folder.root, 'pizz/cello', name));
    mkdirSync(join(folder.root, 'pizz/cello'), {'recursive': true});
    writeFileSync(raw, JSON.stringify(rows));
    for (let run = 0; run < 2; run++) {
        filterMain(['cello'], folder);
        assert.deepEqual(JSON.parse(readFileSync(all, 'utf-8')), rows);
        assert.deepEqual(JSON.parse(readFileSync(raw, 'utf-8')), keepPlucks(rows));
        assert.equal(folder.lines.at(-1), 'cello kept 5 of 7 dropped mf.49 mf.52');
    }
});


test('the sitar\'s note', (context) => {
    const folder = measureFolder(context);
    mkdirSync(join(folder.root, 'sitar'));
    const path = join(folder.root, 'sitar.wav');
    writeFloatWav(path, pluckedRecording(noteFrequency(53.1), 3));
    sitarMain([path], folder);
    const [{note, dyn, tuning, partials}] = JSON.parse(readFileSync(join(folder.root, 'sitar/raw.mf.json'), 'utf-8'));
    assert.deepEqual([note, dyn], [53, 'mf']);
    assertNear(tuning, 10, 1.5);
    assertPartials(partials);
    assert.match(folder.lines[0], /^tuning \S+ B \S+ partials \d+$/);
    assert.equal(folder.lines[1], `  ${partials[0].join(' ')}`);
});


//
// measure/dynamics.js
//


test('dynamicShift', () => {
    // A guitar whose pp's second partial is 6 dB weaker than its mf's, of its strongest partial, and its knock 10 dB
    const knock = (level) => ({'bands': KNOCK_BANDS.map(() => level)});
    const row = (note, dyn, levels, knockValue) => (
        {note, dyn, 'partials': levels.map((level, ix) => [ix + 1, level]), 'knock': knockValue}
    );
    const guitar = [
        ...[60, 61, 62].flatMap((note) => [row(note, 'mf', [-10, -20], knock(-40)), row(note, 'pp', [-15, -31], knock(-55))]),
        row(63, 'mf', [-10, -20, -30], null), row(63, 'pp', [-15, -31, -99], knock(-1)), row(64, 'pp', [0, 0], null),
        row(65, 'mf', [-10], null), row(65, 'pp', [-15, 5], null)
    ];
    const {shift, knockShift} = dynamicShift(guitar.filter(({note}) => note < 65), 'pp');
    assert.equal(shift(1), 0);
    assert.equal(shift(2), -6);

    // A partial that's in fewer than three notes is its nearest partial's
    assert.equal(shift(3), -6);
    assert.equal(knockShift, -10);
    assert.equal(dynamicShift(guitar, 'pp').shift(1), -4);
});


for (const name of ['harp', 'harpsi']) {
    test(`the dynamics of the ${name}`, (context) => {
        const folder = measureFolder(context, [`${name}/raw.mf.json`, 'eguitar/raw.json']);
        dynamicsMain([name], folder);
        assert.deepEqual(JSON.parse(readFileSync(join(folder.root, name, 'raw.json'), 'utf-8')), keptJSON(`${name}/raw.json`));
    });
}


test('the dynamics of the banjo', (context) => {
    // Its mf is kept with its pp and ff, which are made from it
    const folder = measureFolder(context, ['banjo/raw.json', 'eguitar/raw.json']);
    const kept = keptJSON('banjo/raw.json');
    const recorded = kept.filter(({dyn}) => dyn === 'mf');
    writeFileSync(join(folder.root, 'banjo/raw.mf.json'), JSON.stringify(recorded));
    dynamicsMain(['banjo'], folder);
    assert.deepEqual(JSON.parse(readFileSync(join(folder.root, 'banjo/raw.json'), 'utf-8')), kept);
    assert.match(folder.lines[0], /^pp shifts 1:\S+ 2:\S+ .* knock \S+$/);
    assert.equal(folder.lines.at(-1), `rows ${kept.length}`);
});
