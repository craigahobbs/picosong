// Licensed under the MIT License
// https://github.com/craigahobbs/picosong/blob/main/LICENSE

// The plucked instruments' fades and knocks (measure/fades.js, measure/knocks.js), and their notes' score
// (measure/pluckedScore.js) - of notes whose fades and knocks are known

import {FIT_WEIGHT, fitFades, levelAt, powerGain, withFades} from '../../measure/fades.js';
import {
    KNOCK_BANDS, PLAYED, bandFrames, bandSpill, fitKnock, main as knocksMain, madeKnock, notePoints, noteTones, partialFrequencies
} from '../../measure/knocks.js';
import {SR, dB, mean, noteFrequency, peakNear, peakOf, spectrum} from '../../measure/dsp.js';
import {addNoise, addTone, measureFolder, pluckedRecording, silence} from './util.js';
import {joinSamples, readWav, writeFloatWav} from '../../measure/wav.js';
import {mkdirSync, readFileSync, writeFileSync} from 'node:fs';
import {noteDistance, main as scoreMain} from '../../measure/pluckedScore.js';
import {strict as assert} from 'node:assert';
import {instrumentData} from '../../measure/lib.js';
import {join} from 'node:path';
import {pluckedInstrument} from '../../lib/instruments/plucked.js';
import test from 'node:test';


const readJSON = (path) => JSON.parse(readFileSync(path, 'utf-8'));


// Assert that a value is within a tolerance of what it should be
function assertNear(value, expected, tolerance, what = '') {
    assert.ok(Math.abs(value - expected) <= tolerance, `${what} ${value} isn't within ${tolerance} of ${expected}`);
}


//
// measure/fades.js
//


test('powerGain', () => {
    // A noise that doesn't fade measures as it is, and one that fades, as louder than it is at its frame's middle
    assertNear(powerGain(0, 0.1), 1, 1e-12);
    assert.ok(powerGain(40, 0.1) > 1.1);
    assert.ok(powerGain(80, 0.1) > powerGain(40, 0.1));
});


test('levelAt', () => {
    // One fade, and two - which are as loud as each other at the knee - and a knee that's no knee (its second fade is faster)
    assertNear(levelAt([1, -10, -20, 0, -20], 0.5), -20, 1e-9);
    assertNear(levelAt([1, -10, -60, 0.5, -6], 0), -10, 1e-9);
    assertNear(levelAt([1, -10, -60, 0.5, -6], 3), -10 - 27 - 18, 0.01);
    assertNear(levelAt([1, -10, -6, 0.5, -60], 1), -16, 1e-9);
});


test('fitFades', () => {
    // A partial's levels in frames of no length - they're its two fades'
    const times = Array.from({'length': 200}, (unused, ix) => 0.01 + ix * 0.012);
    const fitOf = (partial, startMost = 10) => {
        const levels = times.map((time) => levelAt([1, ...partial], time));
        return fitFades(times, levels, levels.map((level) => 10 ** ((level - levels[0]) / FIT_WEIGHT)), 1e-6, startMost);
    };
    const two = fitOf([-10, -60, 0.4, -8]);
    [[two.level0, -10], [two.slope1, -60], [two.knee, 0.4], [two.slope2, -8]].forEach(([value, expected]) => (
        assertNear(value, expected, 0.05)
    ));

    // One fade is one
    const one = fitOf([-10, -25, 0, -25]);
    assertNear(one.level0, -10, 0.01);
    assertNear(one.slope1, -25, 0.01);
    assert.equal(one.slope2, one.slope1);
    assert.equal(one.knee, times.at(-1));

    // A partial starts no louder than it can
    assert.ok(fitOf([-10, -60, 0.4, -8], -13).level0 < -12);

    // A fade is measured in its frame's window - its level at the frame's middle is less than what's measured
    const size = 4096 / SR;
    const fading = addTone(silence(1), 1000, -10, -150);
    const starts = Array.from({'length': 30}, (unused, ix) => ix * 256);
    const levels = starts.map((start) => dB(peakNear(spectrum(fading, start, 4096), SR / 4096, 1000, 30).amplitude));
    const measured = fitFades(starts.map((start) => start / SR + size / 2), levels, levels.map(() => 1), size, 0);
    assertNear(measured.level0, -10, 0.3);
    assertNear(measured.slope1, -150, 1);
});


test('withFades', () => {
    // A partial with its own fades is itself, and with slower ones, it starts lower - 6 dB, at most
    const partial = [3, -20, -40, 0, -40];
    assert.deepEqual(withFades(partial, partial), partial);
    const slower = withFades(partial, [3, -5, -10, 0, -10]);
    assert.deepEqual([slower[0], ...slower.slice(2)], [3, -10, 0, -10]);
    assertNear(slower[1], -22.8, 0.3);
    assert.equal(withFades([3, -20, -400, 0, -400], [3, -5, -10, 0, -10])[1], -26);
});


//
// measure/knocks.js
//


test('partialFrequencies', () => {
    // A note's, stretched by its string's stiffness, to 16 kHz - or 250 of them
    const frequencies = partialFrequencies({'note': 69, 'tuning': 0, 'cents': 0, 'B': 1e-4});
    assertNear(frequencies[9], 4400 * Math.sqrt(1.01), 1e-9);
    assert.ok(frequencies.at(-1) <= 16000);
    assert.ok(frequencies.length < 36);
    assert.equal(partialFrequencies({'note': 9, 'tuning': 0, 'cents': 0, 'B': 0}).length, 250);
});


test('bandFrames', () => {
    // White noise's third-octave bands rise a decibel each, and a partial's bins are left out of what's between
    const noise = addNoise(silence(1), -30);
    const levelsOf = (samples, frequencies, name) => {
        const frames = bandFrames(samples, 0, 0.8, 4096, frequencies, 1024);
        return KNOCK_BANDS.map((unused, ix) => 10 * Math.log10(mean(frames.map((frame) => frame[name][ix]))));
    };
    const bands = levelsOf(noise, [], 'all');
    assertNear(bands[20] - bands[14], 6, 1);
    const withTone = addTone(noise.slice(), 800, -28);
    assert.ok(levelsOf(withTone, [800], 'all')[12] > bands[12] + 10);
    assertNear(levelsOf(withTone, [800], 'between')[12], bands[12], 2.5);

    // A band that's all a partial's has nothing between - and one that's narrower than a frame's bins has no power
    const [{time, all, between}] = bandFrames(noise, 0, 0.01, 1024, [252]);
    assertNear(time, 512 / SR, 1e-9);
    assert.deepEqual([all[7] > 0, between[7], all[0]], [true, null, null]);
});


test('bandSpill', () => {
    // A band's noise is measured mostly in it, and less in its neighbors'
    const spill = bandSpill(4096);
    assert.equal(bandSpill(4096), spill);
    for (let ix = 6; ix < KNOCK_BANDS.length; ix++) {
        assert.ok(spill[ix][ix] > spill[ix - 1][ix] && spill[ix - 1][ix] > spill[ix - 3][ix], `${ix}`);
    }
});


// A knock that's put in notes - its level rises to 800 Hz and falls after, and its high bands fade faster
const KNOCK = {
    'notes': [48, 72],
    'levels': KNOCK_BANDS.map((unused, ix) => -45 - 1.5 * Math.abs(ix - 12)),
    'slopes': KNOCK_BANDS.map(() => 0.2),
    'fades': KNOCK_BANDS.map((unused, ix) => -60 - 10 * ix)
};
const PARTIALS = Array.from({'length': 8}, (unused, ix) => [ix + 1, -13 - 3 * ix, -10 - 2 * ix, 0, -10 - 2 * ix]);
const NOTES = [48, 52, 55, 60, 64, 69, 72];

// The notes' instrument - its samples as loud as its data says - and a note's recording, which has a faint background
const knocked = (partials) => pluckedInstrument({'detune': 0, 'detuneRange': 0, 'tilt': 0, 'decay': 1}, {
    'low': 48, 'reference': 0, 'knocks': [KNOCK, KNOCK, KNOCK],
    'notes': Array.from({'length': 25}, () => (
        [0, 1e-4, partials.flat(), partials.flat(), partials.flatMap(([number, level]) => [number, level])]
    ))
});
const recordingOf = (note, partials) => {
    const samples = addNoise(silence(2), -90);
    knocked(partials).samples(note, 1, SR, {'seconds': 2}).forEach((value, ix) => { samples[ix] += value; });
    return samples;
};
const rowOf = (note, partials) => ({note, 'dyn': 'mf', 'tuning': 0, 'cents': 0, 'B': 1e-4, partials});


test('noteTones', () => {
    // A note's tones start after a lead of silence, at their levels, and fade - as the library's do
    const tones = noteTones(rowOf(60, [[1, -20, -30, 0, -30], [2, -20, -60, 0.2, -10]]), 1000, 1);
    assert.equal(tones.length, 1000 + SR);
    assert.equal(peakOf(tones.subarray(0, 1000)), 0);
    const toneLevel = (frequency, seconds) => (
        dB(peakNear(spectrum(tones, 1000 + Math.round(seconds * SR), 4096), SR / 4096, frequency, 20).amplitude)
    );
    const half = 2048 / SR;
    assertNear(toneLevel(noteFrequency(60), 0.5), -20 - 30 * (0.5 + half), 0.3);
    assertNear(toneLevel(2 * noteFrequency(60), 0.8), -30 - 10 * (0.8 + half), 0.3);
});


test('fitKnock', () => {
    // A knock that's put in notes is found in them - its levels (at middle C), as near as a few notes' noise says (and a decibel
    // or two quieter - see fitCost), and its fades
    const fitted = fitKnock(NOTES.map((note) => notePoints(rowOf(note, PARTIALS), recordingOf(note, PARTIALS))));
    assert.ok(fitted.cost < 2.5, `${fitted.cost}`);
    const errors = (name) => fitted[name].map((value, ix) => value - KNOCK[name][ix]).slice(9);
    assertNear(mean(errors('levels')), -1, 1);
    errors('levels').filter((unused, ix) => ix > 6).forEach((error, ix) => assertNear(error, 0, 4, `level ${ix + 16}`));
    assertNear(mean(errors('slopes')), 0, 0.05);
    fitted.fades.slice(9).forEach((fade, ix) => assertNear(fade / KNOCK.fades[ix + 9], 1, 0.4, `fade ${ix + 9}`));

    // A band that's in too few notes to measure (the lowest are narrower than a high note's frames' bins) is the nearest's
    const [first] = fitted.levels.keys();
    assert.equal(fitted.levels[first], fitted.levels[first + 1]);
});


test('notePoints', () => {
    // A short recording's background is its end's
    const recording = recordingOf(60, PARTIALS);
    const [long, short] = [recording, recording.subarray(0, SR / 2)].map((samples) => notePoints(rowOf(60, PARTIALS), samples));
    assert.equal(long.length, KNOCK_BANDS.length);
    assert.deepEqual([long[14].position, long[14].size, long[14].isMost], [0, 2048, false]);
    assert.ok(short[14].points.length < long[14].points.length);
    assert.equal(short[14].points[0][1], long[14].points[0][1]);
    assert.ok(long[14].points[0][3] > long[14].points[20][3]);
});


test('madeKnock', () => {
    // The electric guitar's pp knock is 10 dB quieter than its mf's, and its pp notes' strongest partials, 4 dB (a note that
    // isn't at both says nothing) - so an instrument's pp knock is its mf's, 6 dB quieter
    const guitar = {'mf': {'levels': [-30, -40], 'slopes': [0, 0]}, 'pp': {'levels': [-40, -50], 'slopes': [0, 0]}};
    const row = (note, dyn, level) => ({note, dyn, 'partials': [[1, level], [2, level - 20]]});
    const guitarNotes = [row(60, 'mf', -10), row(60, 'pp', -14), row(62, 'mf', -11), row(62, 'pp', -15), row(64, 'pp', -90)];
    assert.deepEqual(
        madeKnock({'notes': [50, 70], 'levels': [-20, -25.5], 'fades': [-100, -90]}, 'pp', guitar, guitarNotes),
        {'notes': [50, 70], 'levels': [-26, -31.5], 'fades': [-100, -90]}
    );
});


// A folder with an instrument's model, and its notes' recordings - at its dynamics
function knocksFolder(context, name, notes, dyns) {
    const folder = measureFolder(context, ['eguitar/knocks.json', 'eguitar/model.json']);
    const rows = dyns.flatMap((dyn) => notes.map((note) => (
        {...rowOf(note, PARTIALS), dyn, 'file': `${note}.${dyn}.wav`, 'from': 0, 'to': 2.1 * SR, 'fret': 0, 'string': 'E'}
    )));
    mkdirSync(join(folder.root, name, 'ref'), {'recursive': true});
    writeFileSync(join(folder.root, name, 'model.json'), JSON.stringify({'notes': rows}));
    writeFileSync(join(folder.root, name, 'raw.json'), JSON.stringify(rows));
    for (const {note, file} of rows) {
        writeFloatWav(join(folder.root, name, 'ref', file), joinSamples([silence(0.1), recordingOf(note, PARTIALS)]));
    }
    return folder;
}


test('the knocks of an instrument', (context) => {
    // Each dynamic's knock is fitted to its recordings
    const folder = knocksFolder(context, 'guitar', NOTES, ['pp', 'mf', 'ff']);
    knocksMain(['guitar'], folder);
    const {pp, mf, ff} = readJSON(join(folder.root, 'guitar/knocks.json'));
    assert.deepEqual(Object.keys(mf), ['notes', 'levels', 'slopes', 'fades']);
    assert.deepEqual(mf.notes, [48, 72]);
    assertNear(mf.levels[14], KNOCK.levels[14], 3);
    assert.deepEqual([pp, ff], [mf, mf]);
    assert.deepEqual(folder.lines.map((line) => line.replace(/ cost \d+\.\d\d \{.*/, '')), ['pp', 'mf', 'ff']);
});


test('the knocks of an instrument, recorded at one dynamic', (context) => {
    // A banjo's pp and ff are its mf, moved as the electric guitar's are - and a harpsichord's are its mf
    const banjo = knocksFolder(context, 'banjo', NOTES, ['pp', 'mf', 'ff']);
    knocksMain(['banjo'], banjo);
    const {pp, mf, ff} = readJSON(join(banjo.root, 'banjo/knocks.json'));
    assert.deepEqual([pp.fades, ff.fades], [mf.fades, mf.fades]);
    for (const {levels} of [pp, ff]) {
        const moved = levels.map((level, ix) => level - mf.levels[ix]);
        assert.ok(Math.abs(moved[0]) > 0.5);
        moved.forEach((move) => assertNear(move, moved[0], 0.11));
    }
    assert.equal(banjo.lines.length, 1);

    const harpsichord = knocksFolder(context, 'harpsi', NOTES, ['pp', 'mf', 'ff']);
    knocksMain(['harpsi'], harpsichord);
    const same = readJSON(join(harpsichord.root, 'harpsi/knocks.json'));
    assert.deepEqual([same.pp, same.ff], [same.mf, same.mf]);
});


//
// measure/pluckedScore.js
//


test('noteDistance', () => {
    // A recording that's the note, and a background, is near it - and another note is far
    const [note, other] = [PARTIALS, PARTIALS.map(([number, level, ...fades]) => [number, level + 3 * number, ...fades])].map(
        (partials) => knocked(partials).samples(60, 1, SR, {})
    );
    const recording = addNoise(silence(4), -70);
    recording.forEach((unused, ix) => { recording[ix] += note[ix] / 2; });
    const frequencies = partialFrequencies(rowOf(60, PARTIALS));
    const {total, perMoment} = noteDistance(recording, note, frequencies);
    assert.equal(perMoment.length, 7);
    assert.ok(total < 1, `${total}`);
    assert.ok(noteDistance(recording, other, frequencies).total > total + 2);

    // A recording that's too short isn't compared
    assert.equal(noteDistance(recording.subarray(0, 4000), note, frequencies), null);
});


test('the score of an instrument', (context) => {
    // Recordings that are the library's own notes are near them - and those of a pizzicato instrument that the library doesn't
    // play of it aren't compared
    const folder = measureFolder(context);
    const {root, lines} = folder;
    const {low, notes} = instrumentData('pizzicato');
    const write = (name, note, dyn, samples) => {
        mkdirSync(join(root, name, 'ref'), {'recursive': true});
        const file = `${note}.${dyn}.wav`;
        writeFloatWav(join(root, name, 'ref', file), joinSamples([silence(0.1), samples]));
        const [, inharmonicity] = notes[note - low];
        return {...rowOf(note, [[1, -20]]), dyn, file, 'from': 0, 'to': SR * 3, 'B': inharmonicity, 'fret': 0};
    };
    const [first, last] = PLAYED['pizz/viola'];
    const rows = [first, first + 2, last, last + 1].map(
        (note) => write('pizz/viola', note, 'mf', pluckedRecording(noteFrequency(note), 2))
    );
    rows.push(write('pizz/viola', first, 'pp', silence(0.02).fill(0.1)));
    writeFileSync(join(root, 'pizz/viola/raw.json'), JSON.stringify(rows));
    scoreMain(['pizz/viola'], folder);
    assert.deepEqual(lines.map((line) => line.trim().split(' ')[0]), ['pp', 'mean', 'mf', 'mean', 'ff', 'mean']);
    assert.deepEqual(lines[2].split(' ').slice(1).map((text) => Number(text.split(':')[0])), [first, first + 2, last]);
    assert.match(lines[3], /^ {3}mean \d+\.\d{3} by moment( \d+\.\d\d){6} -$/);

    // A note's listening file is its recording, half a second, and the library's note
    scoreMain(['pizz/viola', 'listen', `mf.${first}`], folder);
    const samples = readWav(join(root, `pizz/viola/out/mf.${first}.wav`));
    assertNear(peakOf(samples.subarray(0, SR)), 0.5, 0.001);
    assert.equal(peakOf(samples.subarray(2.05 * SR, 2.4 * SR)), 0);
    assertNear(peakOf(samples.subarray(2.4 * SR)), 0.5, 0.001);

    // A banjo is recorded at one dynamic
    lines.length = 0;
    mkdirSync(join(root, 'banjo'));
    writeFileSync(join(root, 'banjo/raw.json'), JSON.stringify([write('banjo', 60, 'mf', pluckedRecording(noteFrequency(60), 2))]));
    scoreMain(['banjo'], folder);
    assert.deepEqual(lines.map((line) => line.trim().split(' ')[0]), ['mf', 'mean']);
});
