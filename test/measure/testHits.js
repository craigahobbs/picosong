// Licensed under the MIT License
// https://github.com/craigahobbs/picosong/blob/main/LICENSE

// The drums', the percussion's, and the mallets' measuring (measure/drums/, measure/mallets/, measure/hitfix/, and
// measure/hit*.js) - synthesized hits, whose tones and noises are known, are measured as the real ones were

import {BANDS, analyzeHit, fitTwo, subtractTone, toneWindow} from '../../measure/drums/analyze.js';
import {SOUNDS, main as mixMain} from '../../measure/drums/mix.js';
import {SR, dB, mean, noteFrequency, peakNear, peakOf, rmsOf, spectrum} from '../../measure/dsp.js';
import {addNoise, addTone, measureFolder, silence} from './util.js';
import {centroid, frameLevels, main as hitSurveyMain} from '../../measure/hitSurvey.js';
import {main as checkMain, lastingNoise} from '../../measure/hitfix/check.js';
import {main as compareMain, fallText} from '../../measure/mallets/compare.js';
import {ghostTones, main as ghostsMain} from '../../measure/hitfix/ghosts.js';
import {hitLevel, main as normalizeMain} from '../../measure/hitNormalize.js';
import {joinSamples, readFloats, readWav, writeFloatWav, writeFloats} from '../../measure/wav.js';
import {measuredHitSamples, measuredSamples} from '../../measure/lib.js';
import {mkdirSync, readFileSync, writeFileSync} from 'node:fs';
import {namedNote, main as surveyMain} from '../../measure/mallets/survey.js';
import {padHit, main as percussionMain} from '../../measure/percussion.js';
import {pairedHits, synthHit, main as synthMain} from '../../measure/drums/synth.js';
import {main as runMain, tonesText} from '../../measure/drums/run.js';
import {strict as assert} from 'node:assert';
import {join} from 'node:path';
import {main as malletsMain} from '../../measure/mallets/analyze.js';
import test from 'node:test';


const readJSON = (path) => JSON.parse(readFileSync(path, 'utf-8'));
const writeJSON = (path, value) => writeFileSync(path, JSON.stringify(value));


// Assert that a value is within a tolerance of what it should be
function assertNear(value, expected, tolerance, what = '') {
    assert.ok(Math.abs(value - expected) <= tolerance, `${what} ${value} isn't within ${tolerance} of ${expected}`);
}


// A hit's recording - its tones (each a frequency, a level, and a fade), and its noise (a level and a fade), at 20 ms
function hitRecording(seconds, tones, [noiseLevel, noiseFade] = [-30, -100]) {
    const samples = addNoise(addNoise(silence(seconds), -100), noiseLevel, noiseFade, 0.02);
    for (const [frequency, level, fade] of tones) {
        addTone(samples, frequency, level, fade, 0.02);
    }
    return samples;
}


//
// measure/drums/analyze.js
//


test('fitTwo', () => {
    // Two lines are fitted as they are, whether they're weighted or not
    const times = Array.from({'length': 60}, (_unused, ix) => ix / 20);
    const levels = times.map((time) => -10 - 30 * Math.min(time, 1) - 5 * Math.max(time - 1, 0));
    for (const weighted of [false, true]) {
        fitTwo(times, levels, weighted).forEach((value, ix) => assertNear(value, [-10, -30, 1, -5][ix], 1e-6));
    }

    // A loud start counts for more than a quiet end that's off its line, if it's weighted
    const tail = levels.map((level, ix) => (ix > 40 ? -90 : level));
    assert.ok(Math.abs(fitTwo(times, tail, true)[0] + 10) < Math.abs(fitTwo(times, tail)[0] + 10));

    // One line is two whose knee is the last level - and too few levels have a fast fade, and so do levels at a time
    const [level, slope] = fitTwo([0, 1, 2], [-6, -12, -18]);
    assertNear(level, -6, 1e-9);
    assertNear(slope, -6, 1e-9);
    assert.deepEqual(fitTwo([0, 1], [-6, -12]), [-6, -200, 0.05, -200]);
    assert.deepEqual(fitTwo([], []), [-120, -200, 0.05, -200]);
    const [again] = fitTwo([0, 0, 0, 1], [-6, -6, -6, -12]);
    assertNear(again, -6, 1e-9);
});


test('subtractTone', () => {
    // A fading tone is subtracted, and another, and a noise, are left
    const other = addNoise(addTone(silence(1), 900, -20), -50);
    const left = subtractTone(addTone(other.slice(), 300, -10, -12), 300, toneWindow(300) / SR);
    const levelAt = (samples, frequency) => dB(peakNear(spectrum(samples, SR / 4, 8192), SR / 8192, frequency, 10).amplitude);
    assert.ok(levelAt(left, 300) < -50);
    assertNear(levelAt(left, 900), -20, 0.3);
    assert.deepEqual([50, 200, 5000].map(toneWindow), [4096, 1024, 1024]);
});


test('analyzeHit', () => {
    // A drum's two tones - one that's steady, and one that fades fast - and its noise
    const samples = hitRecording(3, [[200, -10, -20], [520, -20, -40]], [-20, -60]);
    for (const subtract of [false, true]) {
        const {tones, bands, seconds} = analyzeHit(samples, {subtract});
        assertNear(seconds, 2.98, 0.005);
        assert.deepEqual(tones.slice(0, 2).map(([frequency]) => Math.round(frequency / 5) * 5), [200, 520]);
        [[-10, -20], [-20, -40]].forEach(([level, slope], ix) => {
            assertNear(tones[ix][1], level, 1, 'level');
            assertNear(tones[ix][2], slope, 4, 'fade');
        });

        // White noise's bands rise a decibel each - from 1.6 kHz to 10 kHz is 8 dB
        assert.equal(bands.length, BANDS.length);
        assertNear(bands[26][0] - bands[18][0], 8, 2.5);
        // - and fade 60 dB per second
        const falls = bands.slice(18, 27).map(([, , fade, knee, fadeAfter]) => (
            fade * Math.min(knee, 0.4) + fadeAfter * Math.max(0.4 - knee, 0)
        ));
        assertNear(mean(falls), -24, 5);
        assert.ok(bands.every(([, time]) => time < 0.15));
    }

    // A tone that the hit's noise hides is found when the others are subtracted
    const hidden = hitRecording(2, [[200, -10, -5], [1500, -32, -2]], [6, -150]);
    const isFound = ({tones}) => tones.some(([frequency]) => Math.abs(frequency - 1500) < 5);
    assert.ok(!isFound(analyzeHit(hidden, {'weighted': true, 'prominence': 14})));
    assert.ok(isFound(analyzeHit(hidden, {'weighted': true, 'prominence': 14, 'subtract': true})));

    // No more tones than the most, none that's above the highest, or 40 dB below the loudest, or beside a louder one
    const many = hitRecording(2, [[200, -10, -5], [700, -20, -5], [1200, -25, -5], [3000, -55, -5]], [-80, -10]);
    const frequencies = (options) => analyzeHit(many, options).tones.map(([frequency]) => Math.round(frequency / 100) * 100);
    assert.deepEqual(frequencies({'maxTones': 2}), [200, 700]);
    assert.deepEqual(frequencies({}), [200, 700, 1200]);
    assert.deepEqual(frequencies({'maxFrequency': 1000}), [200, 700]);

    // Two tones within 3% of each other are one, and so are two that their window can't tell apart, if they're subtracted
    const pairOf = (frequency, options) => {
        const {tones} = analyzeHit(hitRecording(2, [[1000, -10, -5], [frequency, -13, -5]], [-80, -10]), options);
        return tones.map(([tone]) => Math.round(tone)).filter((tone) => tone > 900);
    };
    assert.deepEqual(pairOf(1020, {}), [1000]);
    assert.deepEqual(pairOf(1055, {}), [1000, 1055]);
    assert.deepEqual(pairOf(1055, {'subtract': true}), [1000]);
    assert.deepEqual(pairOf(1090, {'subtract': true}), [1000, 1090]);

    // A hum that doesn't fade isn't the hit's, and a low tone's window is wider than a short hit
    const [, hum] = analyzeHit(hitRecording(1, [[200, -10, -40], [700, -20, 0]], [-80, -10]), {}).tones;
    assert.deepEqual(hum.slice(1), [-120, -200, 0.05, -200]);
    const [low] = analyzeHit(hitRecording(0.1, [[130, -10, -200]], [-80, -10]), {'prominence': 4}).tones;
    assertNear(low[0], 130, 5);
});


//
// The drum kit - measure/drums/
//


test('the drum kit\'s pipeline', (context) => {
    // Each sound's mics - at three levels - are mixed, measured, and synthesized
    const folder = measureFolder(context);
    const {root, lines} = folder;
    mkdirSync(join(root, 'drums/wav'), {'recursive': true});
    const [close, overhead] = [[[200, -16, -30]], [[200, -22, -30], [330, -16, -20]]].map((tones) => hitRecording(0.5, tones, [-40, -80]));
    for (const [name, [sound, mics]] of Object.entries(SOUNDS)) {
        Object.keys(mics).forEach((mic) => {
            for (const layer of name === 'kick' ? [10, 2, 1] : [1]) {
                const gain = 10 ** ((layer === 10 ? 0 : -12) / 20);
                const samples = (mic === 'oh' ? overhead.subarray(0, 0.4 * SR) : close).map((value) => value * gain);
                writeFloatWav(join(root, `drums/wav/${sound}__${mic}__a_vl${layer}_rr1.wav`), samples);
            }
        });
    }
    mixMain([], folder);
    assert.deepEqual(lines.map((line) => line.split(' ')[0]), Object.keys(SOUNDS));
    const [, soft, medium, hard] = lines[0].match(/^kick {8}1:(\S+) 2:(\S+) 10:(\S+)$/).map(Number);
    assert.deepEqual([soft, medium], [hard - 12, hard - 12]);

    // The kick's mics are at their levels, and its file to listen to is at half of full scale
    const mix = readFloats(join(root, 'drums/mix/kick.10.f32'));
    assert.equal(mix.length, 0.5 * SR);
    assertNear(mix[5000], close[5000] + 0.5 * overhead[5000], 1e-6);
    assertNear(mix[20000], close[20000], 1e-6);
    assertNear(peakOf(readWav(join(root, 'drums/mix/kick.1.wav'))), 0.5, 0.001);

    // The hits' measurements, with their tones subtracted
    writeFileSync(join(root, 'drums/mix/notes.txt'), '');
    lines.length = 0;
    runMain([], {...folder, 'env': {'SUBTRACT': '1'}});
    const measured = readJSON(join(root, 'drums/measured.json'));
    assert.deepEqual(Object.keys(measured), Object.keys(SOUNDS));
    assert.deepEqual(measured.kick.map(({vl}) => vl), [1, 2, 10]);
    assert.deepEqual(measured.kick[2], {'vl': 10, ...analyzeHit(mix, {'subtract': true})});
    assertNear(measured.kick[2].tones[0][1] - measured.kick[0].tones[0][1], 12, 0.5);
    assert.equal(lines[0], `kick        layers 1,2,10 tones ${tonesText(measured.kick[1].tones, 4)}`);

    // The synthesized hits are near their recordings - nearer than the library's, which are other drums'
    const {kick, crash} = measured;
    writeJSON(join(root, 'drums/measured.json'), {kick, crash});
    lines.length = 0;
    synthMain([], folder);
    const scoresOf = () => lines.map((line) => line.slice(12).split(' |')[0].split(' ').map(Number));
    const scores = scoresOf().flat();
    assert.equal(scores.length, 6);
    assert.match(lines[0], / \| hard by moment( \d+){7}$/);
    lines.length = 0;
    synthMain(['library'], folder);
    assert.ok(mean(scoresOf().flat()) > mean(scores) + 3);
    for (const name of ['out-ab', 'drums-ab']) {
        assert.equal(readWav(join(root, `drums/${name}.wav`)).length, 2 * 3 * SR);
    }
});


test('tonesText', () => {
    const tones = [[200.4, -10.2, -20, 0.123, -5], [300, -20, -30, 1, -40], [1, 2, 3, 4, 5]];
    assert.equal(tonesText(tones, 2), '200Hz -10dB -20/0.12/-5, 300Hz -20dB -30/1.00/-40');
});


test('synthHit, pairedHits', () => {
    // A tone and a noise band, as they were measured
    const bands = BANDS.map((_center, ix) => (ix === 18 ? [-30, 0.05, -20, 0.5, -20] : [-140, 0, -200, 0.05, -200]));
    const samples = synthHit({'tones': [[500, -10, -20, 0.5, -40]], bands}, 1.5);
    assert.equal(samples.length, 1.5 * SR);
    const levelAt = (seconds) => dB(peakNear(spectrum(samples, seconds * SR, 4096), SR / 4096, 500, 10).amplitude);
    const half = 2048 / SR;
    assertNear(levelAt(0.2), -14 - 20 * half, 0.3);
    assertNear(levelAt(1), -40 - 40 * half, 0.5);
    const noise = synthHit({'tones': [], bands}, 0.2);
    assertNear(dB(rmsOf(noise, 0.05 * SR, 0.1 * SR)), -30.5, 2);
    assert.ok(rmsOf(noise, 0, 220) < rmsOf(noise, 0.04 * SR, 0.05 * SR) / 2);

    // The pairs are each at their recording's scale
    const recorded = new Float32Array(100).fill(0.25), synth = new Float32Array(200).fill(0.1);
    const paired = pairedHits([[recorded, synth]]);
    assert.equal(paired.length, 3 * SR);
    assertNear(paired[99], 0.5, 1e-6);
    assert.equal(paired[100], 0);
    assertNear(paired[1.5 * SR + 199], 0.2, 1e-6);
});


//
// The percussion - measure/hitSurvey.js, measure/percussion.js, measure/hitNormalize.js
//


test('hitSurvey', (context) => {
    const levels = frameLevels(addTone(silence(0.1), 1000, -20));
    assert.equal(levels.length, 9);
    levels.forEach((level) => assertNear(level, -23, 0.1));
    assertNear(centroid(addTone(silence(0.2), 1500, -20), 0, 4096), 1500, 5);

    // Two hits, a second apart
    const folder = measureFolder(context);
    mkdirSync(join(folder.root, 'latin/dl'), {'recursive': true});
    const samples = joinSamples([hitRecording(1, [[1000, -10, -60]], [-80, -10]), hitRecording(1, [[1000, -20, -60]], [-80, -10])]);
    writeFloatWav(join(folder.root, 'latin/dl/Clap_rr1.wav'), samples);
    writeFileSync(join(folder.root, 'latin/dl/notes.txt'), '');
    hitSurveyMain(['latin'], folder);
    assert.deepEqual(readFloats(join(folder.root, 'latin/mono/Clap_rr1.f32')), samples);
    assert.equal(folder.lines.length, 1);
    const [, loud, brightness, length, onsets] = folder.lines[0]
        .match(/^Clap_rr1 {29}loud {2}(\S+) centroid {3}(\S+) length {2}(\S+) onsets (\S+)$/).map(Number);
    assertNear(loud, -14.4, 0.5);
    assertNear(brightness, 1000, 20);
    assertNear(length, 1.66, 0.05);
    assert.equal(onsets, 2);
});


test('percussion', (context) => {
    // A short hit is padded with faint noise
    const padded = padHit(new Float32Array(100).fill(0.5));
    assert.equal(padded.length, SR + 100);
    assert.deepEqual([padded[0], padded[99]], [0.5, 0.5]);
    assertNear(dB(rmsOf(padded, 100)), -100, 1);
    assert.equal(padHit(silence(1.5)).length, 1.5 * SR);

    // A triangle's tone above 10 kHz is measured only if the tones are subtracted
    const folder = measureFolder(context);
    mkdirSync(join(folder.root, 'perc/mono'), {'recursive': true});
    const hit = hitRecording(1.2, [[4000, -20, -10], [12500, -20, -10]], [-50, -30]);
    for (const name of [
        'Mid_ShakerHighFaster_Down_rr1', 'Mid_ShakerLowFaster_Down_rr1', 'Mid_ShakerLowFaster_Up_rr1', 'Tamb1_Hit_v1_rr1_Mid',
        'Tamb1_Hit_v2_rr1_Mid', 'Tamb2_Hit_v2_rr2_Mid', 'Triangle1_Hit_v1_rr2_Mid', 'Triangle1_Hit_v2_rr1_Mid', 'Triangle1_Hit_v2_rr2_Mid'
    ]) {
        writeFloats(join(folder.root, `perc/mono/${name}.f32`), hit);
    }
    const tonesOf = (env) => {
        folder.lines.length = 0;
        percussionMain(['perc'], {...folder, env});
        const measured = readJSON(join(folder.root, 'perc/measured.json'));
        assert.deepEqual(Object.keys(measured), ['shaker', 'tambourine', 'triangle']);
        assert.equal(measured.shaker[0].file, 'Mid_ShakerHighFaster_Down_rr1');
        assert.equal(folder.lines[4], `triangle    tones ${tonesText(measured.triangle[1].tones, 6)}`);
        assert.equal(folder.lines[5].trim().split(' ').length, 1 + BANDS.length);
        return measured.triangle[1].tones.map(([frequency]) => Math.round(frequency / 100) * 100);
    };
    assert.deepEqual(tonesOf({}), [4000]);
    assert.ok(tonesOf({'SUBTRACT': '1'}).includes(12500));
});


test('hitNormalize', (context) => {
    // Twice the samples is 6 dB
    const samples = addNoise(silence(0.4), -20);
    assertNear(hitLevel(samples.map((value) => 2 * value)) - hitLevel(samples), 6.02, 0.01);

    // A hit's shift moves its level to -20 dB, with the shift it has
    const folder = measureFolder(context);
    mkdirSync(join(folder.root, 'latin'));
    writeJSON(join(folder.root, 'latin/measured.json'), {'clap': [], 'claves': []});
    const levels = [0, 1, 2].map((dynamic) => hitLevel(measuredHitSamples('clap', dynamic, SR)));
    const shiftsFrom = (previous) => previous.map((shift, ix) => Math.round((shift - 20 - levels[ix]) * 10) / 10 + 0);
    const shifts = () => readJSON(join(folder.root, 'latin/shifts.json'));
    normalizeMain(['latin'], folder);
    const [first] = folder.lines;
    assert.deepEqual(shifts().clap, shiftsFrom([0, 0, 0]));
    assert.equal(first, `clap        ${levels.map((level) => level.toFixed(1)).join(' ')} -> ${shifts().clap.join(' ')}`);
    writeJSON(join(folder.root, 'latin/shifts.json'), {'clap': [1, 2, 3], 'guiro': [4, 5, 6]});
    normalizeMain(['latin'], folder);
    assert.deepEqual(shifts().clap, shiftsFrom([1, 2, 3]));
    assert.deepEqual(shifts().guiro, [4, 5, 6]);
});


//
// The mallets - measure/mallets/
//


// Write a mallet's recordings - each its tones
function writeMallet(root, name, takes) {
    const directory = join(root, `mallets/${name}/dl`);
    mkdirSync(directory, {'recursive': true});
    writeFileSync(join(directory, 'notes.txt'), '');
    for (const [file, tones, seconds = 1.2] of takes) {
        writeFloatWav(join(directory, file), hitRecording(seconds, tones, [-60, -60]));
    }
}


test('the mallets\' survey', (context) => {
    assert.deepEqual(['a_C#4_b.wav', 'a_A3_b.wav', 'Timpani1_v2_rr1.wav'].map(namedNote), [61, 57, null]);
    const folder = measureFolder(context);
    writeMallet(folder.root, 'marimba', [
        ['Marimba_C4_soft_rr1.wav', [[noteFrequency(72.1), -10, -5], [noteFrequency(96), -30, -5]]], ['Marimba_x.wav', [[440, -10, -5]]]
    ]);
    surveyMain(['marimba'], folder);
    assert.equal(folder.lines.length, 2);
    assert.match(folder.lines[0], /^Marimba_C4_soft_rr1\.wav {20}named {2}60 len {3}1\.2 peaks 72\.1\d\/-1\d 96\.0\d\/-3\d /);
    assert.match(folder.lines[1], /^Marimba_x\.wav {30}named null len {3}1\.2 peaks (?:69\.0|68\.9)\d\/-1\d /);
});


test('the mallets\' measurements', (context) => {
    const folder = measureFolder(context);
    const {root, lines} = folder;
    const [c5, c6] = [72, 84].map((note) => noteFrequency(note));
    writeMallet(root, 'marimba', [
        ['Marimba_C4_soft_rr1.wav', [[noteFrequency(72.2), -10, -10], [4 * c5, -20, -30]]],
        ['Marimba_C4_loud_rr1.wav', [[c5, -10, -10], [30, -10, -10]]],
        // A take that's left out, one of no dynamic, and one that isn't its named note
        ['Marimba_C6_soft_rr1.wav', [[noteFrequency(96), -10, -10]]], ['Marimba_C4_other_rr1.wav', [[c5, -10, -10]]],
        ['Marimba_G4_med_rr1.wav', [[c5, -10, -10]]]
    ]);
    writeMallet(root, 'musicBox', [['MusicBox_C5_x.wav', [[c5, -10, -10], [2 * c5, -20, -10], [6 * c5, -20, -10]]]]);

    // The kalimba's sympathetic tines, a tone whose fundamental is less prominent, and a chime, an octave above its note
    // - and a tine whose neighbor rings, more quietly - or more quietly at first, but longer
    writeMallet(root, 'kalimba', [
        ['Kalimba_C#4_pluck.wav', [[c5, -10, -10], [1.5 * c5, -20, -10], [5 * c5, -20, -10]]],
        ['Kalimba_C#5_rr1_pluck.wav', [[noteFrequency(82.7), -16, -10], [c6, -10, -10]]],
        ['Kalimba_C#5_rr2_pluck.wav', [[noteFrequency(82.7), -12, -5], [c6, -8, -60]]]
    ]);
    writeMallet(root, 'bell', [['Bell_C5_v4_rr1.wav', [[c6, -10, -10]]]]);
    writeMallet(root, 'timpani', [['Timpani1_v2_rr1.wav', [[noteFrequency(41.5), -10, -10], [1.5 * noteFrequency(41.5), -14, -10]]]]);
    writeMallet(root, 'celesta', [
        ['Celesta_C5_x.wav', [[c5, -10, -10]]], ['Celesta_A4_x.wav', [[442.5, -10, -10], [885, -20, -10], [600, -20, -10]]]
    ]);
    malletsMain(['marimba', 'kalimba', 'bell'], folder);
    malletsMain(['timpani', 'celesta', 'musicBox'], folder);
    const measured = readJSON(join(root, 'mallets/measured.json'));
    const summary = ({file, note, dynamic, cents, tones}) => (
        [file, note, dynamic, cents, tones.map(([ratio]) => Math.round(ratio * 100) / 100)]
    );
    assert.deepEqual(Object.values(measured).flat().map(({file, note, dynamic}) => [file, note, dynamic]), [
        ['Marimba_C4_loud_rr1.wav', 72, 2], ['Marimba_C4_soft_rr1.wav', 72, 0], ['Kalimba_C#4_pluck.wav', 72, 1],
        ['Kalimba_C#5_rr1_pluck.wav', 84, 1], ['Kalimba_C#5_rr2_pluck.wav', 84, 1],
        ['Bell_C5_v4_rr1.wav', 72, 2], ['Timpani1_v2_rr1.wav', 42, 0], ['Celesta_A4_x.wav', 69, 1], ['MusicBox_C5_x.wav', 72, 1]
    ]);
    const [loud, soft] = measured.marimba.map(summary);
    assertNear(loud[3], 0, 1);
    assertNear(soft[3], 20, 1);
    assert.deepEqual([loud[4][0], soft[4][0], soft[4].at(-1)], [1, 1.01, 4]);
    assertNear(measured.marimba[1].tones[0][1], -10, 1);
    assert.deepEqual(summary(measured.kalimba[0])[4], [1, 5]);
    assert.deepEqual(summary(measured.musicBox[0])[4], [1, 6]);
    assert.ok(summary(measured.bell[0])[4].includes(2));
    assert.equal(measured.timpani[0].cents, -50);

    // The celesta is tuned to its own fundamental
    assertNear(measured.celesta[0].cents, 10, 1);
    assert.deepEqual(summary(measured.celesta[0])[4], [1, 2]);
    assert.ok(lines.includes('marimba Marimba_G4_med_rr1.wav no fundamental near 79'));
    assert.match(lines[0], /^marimba {6}Marimba_C4_loud_rr1\.wav {18}note 72 cents -?[01] tones 1\.00:-\d+\/-\d+/);

    // Each take is compared with the library's note
    lines.length = 0;
    compareMain(['marimba'], folder);
    assert.equal(lines.length, 2);
    assert.equal(lines[0], `marimba     72 2 rec ${fallText(readWav(join(root, 'mallets/marimba/dl/Marimba_C4_loud_rr1.wav')))}  syn ${
        fallText(measuredSamples('marimba', 72, 2, SR))}`);
});


test('fallText', () => {
    const [, brightness, fall20, fall40] = fallText(hitRecording(1, [[1000, -10, -50]], [-90, -10]))
        .match(/^c *(\d+) -20@ *(\d+) -40@ *(\d+)$/).map(Number);
    assertNear(brightness, 1000, 30);
    assertNear(fall20, 400, 20);
    assertNear(fall40, 800, 20);
    assert.match(fallText(hitRecording(0.5, [[1000, -10, -50]], [-90, -10])), / -20@ {2}4\d0 -40@ {4}>$/);
});


//
// measure/hitfix/
//


test('lastingNoise', () => {
    // A tone has no noise, a noise is noise (but its lowest and highest frequencies), and silence has none
    const [toneLevel, toneNoise] = lastingNoise(hitRecording(1, [[1000, -10, -1]], [-120, 0]), 0.1);
    const [quietLevel] = lastingNoise(hitRecording(1, [[1000, -30, -1]], [-120, 0]), 0.1);
    assertNear(toneLevel - quietLevel, 20, 0.1);
    assert.ok(toneNoise < -40);
    assertNear(lastingNoise(hitRecording(1, [], [-20, 0]), 0.1)[1], -2, 1);
    assert.deepEqual(lastingNoise(silence(0.5), 0.1).map(Math.round), [-300, -300]);
});


test('the lasting noise\'s check', (context) => {
    // The recordings are the library's own hits, but one, which hasn't its noise
    const folder = measureFolder(context);
    const {root, lines} = folder;
    for (const name of ['drums/mix', 'perc/mono', 'latin/mono', 'mallets/marimba/dl']) {
        mkdirSync(join(root, name), {'recursive': true});
    }
    writeJSON(join(root, 'drums/measured.json'), {'snare': [{'vl': 1}, {'vl': 5}]});
    writeJSON(join(root, 'perc/measured.json'), {'shaker': [{'file': 'Shaker'}]});
    writeJSON(join(root, 'latin/measured.json'), {'clap': [{'file': 'Clap'}]});
    writeJSON(join(root, 'mallets/measured.json'), {'marimba': [1, 1].map((dynamic) => ({'file': 'C5.wav', 'note': 72, dynamic}))});
    writeFloats(join(root, 'drums/mix/snare.1.f32'), measuredHitSamples('snare', 0, SR));
    writeFloats(join(root, 'drums/mix/snare.5.f32'), hitRecording(1, [[200, -10, -5]], [-120, -10]));
    writeFloats(join(root, 'perc/mono/Shaker.f32'), measuredHitSamples('shaker', 0, SR));
    writeFloats(join(root, 'latin/mono/Clap.f32'), measuredHitSamples('clap', 0, SR));
    writeFloatWav(join(root, 'mallets/marimba/dl/C5.wav'), measuredSamples('marimba', 72, 1, SR));
    checkMain([], folder);
    assert.deepEqual(lines.slice(0, 5).map((line) => line.split(/\s+/).slice(0, 3)), [
        ['drum', 'snare', '0'], ['drum', 'snare', '1'], ['perc', 'shaker', '0'], ['latin', 'clap', '0'], ['mallet', 'marimba', '72/1']
    ]);
    assert.match(lines[4], /^mallet marimba {6}72\/1 {3}(?:\S+s rec .{7} syn .{7}(?: \| )?){3} {2}excess (?:0|-Infinity)$/);
    const [excessSame, excessOther] = lines.slice(0, 2).map((line) => Number(line.split('excess ')[1]));
    assert.ok(excessSame <= 0 && excessOther > 10);
    assert.ok(lines[6].startsWith(`snare ${excessOther}, shaker `));

    // Only the named ones are checked
    lines.length = 0;
    checkMain(['clap'], folder);
    assert.equal(lines.length, 3);
    assert.match(lines[0], /^latin {2}clap /);
});


test('ghosts', (context) => {
    // A tone beside a louder one is a ghost - a tone that's far from it, or much quieter, isn't
    const near = 1.4 * SR / toneWindow(1000);
    const tone = (frequency, level) => [frequency, level, 0, 0, 0];
    assert.deepEqual(ghostTones([...tone(1000, -10), ...tone(1000 + near, -15), ...tone(2000, -15)]), [`${(1000 + near).toFixed(0)}~1000`]);
    assert.deepEqual(ghostTones([...tone(1000, -10), ...tone(1000 + near, -21)]), []);
    assert.deepEqual(ghostTones([...tone(1, -10), ...tone(1 + near / 1000, -15)], 1000), [`${(1000 + near).toFixed(0)}~1000`]);

    const folder = measureFolder(context);
    ghostsMain([], folder);
    assert.ok(folder.lines.length > 20);
    assert.match(folder.lines[0], /^marimba {6}\d+\/\d+ hits/);
    folder.lines.forEach((line) => {
        const [, bad, count] = line.match(/^\w+ +(\d+)\/(\d+) hits/).map(Number);
        assert.ok(bad < count);
    });
});
