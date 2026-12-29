// Licensed under the MIT License
// https://github.com/craigahobbs/picosong/blob/main/LICENSE

// The held instruments' measuring (measure/held*.js, measure/porgan/, and the vibratos) - synthesized recordings, whose
// harmonics, attacks, and vibratos are known, are measured as the real ones were

import {HOP, analyzeNote, bandCenter, keptNote, loudnessVibrato, modulation, modulationAt, track} from '../../measure/heldNote.js';
import {SR, dB, noteFrequency, peakNear, peakOf, rmsOf, spectrum} from '../../measure/dsp.js';
import {addNoise, addTone, heldRecording, measureFolder, silence} from './util.js';
import {main as compareMain, sustainBands} from '../../measure/porgan/compare.js';
import {joinSamples, readWav, writeFloatWav} from '../../measure/wav.js';
import {mkdirSync, readFileSync} from 'node:fs';
import {takeLine, takeSpan, main as takesMain} from '../../measure/heldTakes.js';
import {strict as assert} from 'node:assert';
import {main as checkMain} from '../../measure/heldCheck.js';
import {main as harmonicaVibMain} from '../../measure/harmonica/vib.js';
import {join} from 'node:path';
import {main as listenMain} from '../../measure/heldListen.js';
import {measuredSamples} from '../../measure/lib.js';
import {main as organTakesMain} from '../../measure/porgan/takes.js';
import {main as panFluteVibMain} from '../../measure/panFlute/vib.js';
import {main as surveyMain} from '../../measure/heldSurvey.js';
import {synthHeld} from '../../measure/heldSynth.js';
import test from 'node:test';


const readJSON = (path) => JSON.parse(readFileSync(path, 'utf-8'));


// Assert that a value is within a tolerance of what it should be
function assertNear(value, expected, tolerance, what = '') {
    assert.ok(Math.abs(value - expected) <= tolerance, `${what} ${value} isn't within ${tolerance} of ${expected}`);
}


// Write a folder's recordings - and get their paths
function writeRecordings(directory, recordings) {
    mkdirSync(directory, {'recursive': true});
    return Object.entries(recordings).map(([name, samples]) => {
        const path = join(directory, `${name}.wav`);
        writeFloatWav(path, samples);
        return path;
    });
}


// A note with a vibrato - its pitch's (cents), and its harmonics' loudness's (dB, each one's - below 0 is opposite the
// others') - and an attack (seconds)
function vibratoNote(frequency, seconds, {rate = 5, cents = 0, depths = [0, 0, 0, 0, 0, 0], attack = 0} = {}) {
    const samples = addNoise(silence(seconds), -90);
    let phase = 0;
    for (let ix = 0; ix < samples.length; ix++) {
        const wave = Math.sin(2 * Math.PI * rate * ix / SR);
        phase += 2 * Math.PI * frequency * 2 ** (cents * wave / 1200) / SR;
        const rise = Math.min(1, ix / SR / (attack || 1e-9));
        for (const [ixDepth, depth] of depths.entries()) {
            samples[ix] += rise * 10 ** ((-20 - 4 * ixDepth + depth * wave) / 20) * Math.sin((ixDepth + 1) * phase);
        }
    }
    return samples;
}


//
// measure/heldNote.js
//


test('track', () => {
    // The harmonics' levels, and a pitch that's 20 cents sharp
    const samples = heldRecording(noteFrequency(60.2), 1);
    const {frames, count, nominal} = track(samples, 0.3 * SR, 1.3 * SR, 60, 10);
    assert.deepEqual([count, nominal, frames.length], [10, noteFrequency(60), Math.ceil(SR / HOP)]);
    const [{f0, amps, time}] = frames.slice(86);
    assertNear(time, 86 * HOP / SR, 1e-9);
    assertNear(1200 * Math.log2(f0 / nominal), 20, 1);
    [-20, -24, -28, -32, -36, -40].forEach((level, ix) => assertNear(dB(amps[ix]), level, 0.3));
    assert.ok(dB(amps[7]) < -90);

    // A high note has the harmonics below 12 kHz - at least one - and one that's more than 80 cents off is at its nominal
    // pitch
    assert.equal(track(samples, 0, 1, 96).count, 5);
    assert.equal(track(silence(0.1), 0, 1, 127).count, 1);
    assert.equal(track(heldRecording(noteFrequency(61), 1), 0.5 * SR, 0.5 * SR + 1, 60).frames[0].f0, noteFrequency(60));
});


test('modulation', () => {
    const values = Array.from({'length': 400}, (_unused, ix) => 3 * Math.cos(2 * Math.PI * 5.5 * ix * HOP / SR - 1));
    const {rate, depth, phase} = modulationAt(values, 5.5);
    assert.equal(rate, 5.5);
    assertNear(depth, 3, 0.1);
    assertNear(phase, 1, 0.05);
    const best = modulation(values);
    assertNear(best.rate, 5.5, 0.06);
    assertNear(best.depth, 3, 0.1);
    assert.deepEqual(modulation([0, 0, 0]), {'rate': 0, 'depth': 0, 'phase': 0});
});


test('loudnessVibrato', () => {
    // The third harmonic is louder as the others are quieter
    const samples = vibratoNote(440, 2, {'rate': 6, 'depths': [2, 2, -4, 1]});
    const {rate, depth, harmonics} = loudnessVibrato(samples, 0, samples.length, 69);
    assertNear(rate, 6, 0.06);
    assertNear(depth, 1.35, 0.25);
    [2, 2, -4, 1].forEach((expected, ix) => assertNear(harmonics[ix], expected, 0.3));
});


test('analyzeNote', () => {
    // A note with a 0.2 second attack, a vibrato, and a noise between its harmonics, that ends
    const note = addNoise(vibratoNote(noteFrequency(57.1), 2, {'rate': 5.5, 'cents': 20, 'attack': 0.2}), -50);
    const samples = joinSamples([silence(0.2), note, silence(0.3)]);
    const analysis = analyzeNote(samples, 0.2 * SR, 2.2 * SR, 57);
    assertNear(analysis.cents, 10, 1.5);
    assertNear(analysis.level, -17.8, 0.5);
    assertNear(analysis.attack, 0.14, 0.02);
    assertNear(analysis.seconds, 2, 1e-9);
    assertNear(analysis.vibrato.rate, 5.5, 0.1);
    assertNear(analysis.vibrato.depth, 20, 2);
    assertNear(analysis.devRms, 14, 1.5);
    [-20, -24, -28, -32].forEach((level, ix) => assertNear(analysis.harmonics[ix].level, level, 0.6));
    assertNear(analysis.fade, 0, 40);
    assert.ok(analyzeNote(samples, 0.2 * SR, 2.4 * SR, 57).fade < -60);

    // The noise's bands rise a decibel each, and those that have no bins but the harmonics' have no level
    assertNear(analysis.noise[21] - analysis.noise[15], 6, 1.5);
    assert.ok(analysis.noise.length === 30 && analysis.noise.includes(null));

    // As it's kept, its levels are its note's
    const kept = keptNote(analysis);
    assert.deepEqual(kept.harmonics[1], [
        analysis.harmonics[1].level - analysis.level, analysis.harmonics[1].attack, analysis.harmonics[1].jitter, analysis.harmonics[1].fast
    ]);
    assert.equal(kept.noise[21], analysis.noise[21] - analysis.level);
    assert.equal(kept.noise[analysis.noise.indexOf(null)], null);
    assert.equal(kept.note, 57);

    // A steady tone's level doesn't move with its pitch, and a short note has no fast fluctuation
    const [{jitter, slope}] = analyzeNote(heldRecording(220, 1), 0.3 * SR, 1.3 * SR, 57).harmonics;
    assertNear(jitter, 0, 0.1);
    assertNear(slope, 0, 1);

    // - nor does one whose pitch isn't its note's, which isn't followed
    const other = analyzeNote(heldRecording(noteFrequency(58), 1), 0.3 * SR, 1.3 * SR, 57);
    assert.deepEqual([other.cents, other.devRms, other.harmonics[0].slope], [0, 0, 0]);
    assert.equal(analyzeNote(heldRecording(220, 0.4), 0.3 * SR, 0.7 * SR, 57).harmonics[0].fast, 0);
});


//
// measure/heldSurvey.js, measure/heldTakes.js, measure/porgan/takes.js
//


test('heldSurvey', (context) => {
    const folder = measureFolder(context);
    const held = (notes) => joinSamples(notes.map((note) => heldRecording(noteFrequency(note), 1.2)));

    // A run of three notes - and one that's an octave above it, that isn't kept, but for the cello's
    const paths = writeRecordings(join(folder.root, 'viola'), {
        'Viola.arco.mf.sulC.C3D3': held([48, 49, 50, 62]), 'Viola.arco.pp.sulC.C3C3': held([48])
    });
    surveyMain(['viola', ...paths], folder);
    const notes = readJSON(join(folder.root, 'viola/notes.json'));
    assert.deepEqual(notes.map(({file, dynamic, string, open, note}) => [file, dynamic, string, open, note]), [
        ...[48, 49, 50].map((note) => ['Viola.arco.mf.sulC.C3D3.wav', 'mf', 'sulC', 48, note]),
        ['Viola.arco.pp.sulC.C3C3.wav', 'pp', 'sulC', 48, 48]
    ]);
    notes.forEach(({harmonics, level}) => assertNear(harmonics[0][0] + level, -20, 0.4));
    assert.match(folder.lines[0], /^pp 1 notes; attack q10\/50\/90 0\.0\d 0\.0\d 0\.0\d \| level -17\.\d\d /);
    assert.equal(folder.lines[1], '   notes C3');
    assert.match(folder.lines[2], /^mf 3 notes; .* \| pitch wander \(cents rms\) 0\.\d\d \| seconds 1\.\d\d$/);
    assert.deepEqual(folder.lines.slice(3), ['   notes C3 Db3 D3', 'ff no notes']);

    mkdirSync(join(folder.root, 'cello'));
    const [path] = writeRecordings(join(folder.root, 'cello'), {'Cello.arco.ff.sulC.C2D2': held([36, 48])});
    surveyMain(['cello', path], folder);
    assert.deepEqual(readJSON(join(folder.root, 'cello/notes.json')).map(({note}) => note), [36, 48]);
});


test('takeSpan, takeLine', () => {
    const {start, end} = takeSpan(heldRecording(330, 1, 0.5));
    assertNear(start / SR, 0.5, 0.011);
    assertNear(end / SR, 1.5, 0.011);
    assert.equal(takeLine({
        'note': 61, 'cents': -7.4, 'level': -20.06, 'attack': 0.123, 'seconds': 2, 'vibrato': {'rate': 5.55, 'depth': 12}
    }).join(' '), 'Db4    -7c level  -20.1 attack 0.12 len 2.0 vib 5.5Hz 12.0c');
});


test('heldTakes, and the harmonica\'s vibrato', (context) => {
    const folder = measureFolder(context);
    const {root, lines} = folder;
    const paths = writeRecordings(join(root, 'harmonica/ref'), {
        'C__Sustains__Vib__Hohner-Special20_C4': joinSamples([
            silence(0.3), vibratoNote(noteFrequency(60.1), 2, {'depths': [3, 3, -1]}), silence(0.3)
        ]),
        'C__Sustains__Blow__Hohner-Special20_E4': heldRecording(noteFrequency(64), 1),
        'C__Bends__Vib__Hohner-Special20_G4': heldRecording(noteFrequency(67), 1)
    });
    takesMain(['harmonica', ...paths], folder);
    const notes = readJSON(join(root, 'harmonica/notes.json'));
    assert.deepEqual(notes.map(({harp, kind, articulation, file, note}) => [harp, kind, articulation, file, note]), [
        ['C', 'Sustains', 'Vib', 'Hohner-Special20_C4', 60], ['C', 'Sustains', 'Blow', 'Hohner-Special20_E4', 64],
        ['C', 'Bends', 'Vib', 'Hohner-Special20_G4', 67]
    ]);
    assertNear(notes[0].f0, noteFrequency(60.1), 0.3);
    assertNear(notes[0].cents, 10, 1.5);
    assert.match(lines[1], /^C__Sustains__Blow E4 {25}E4 {5,6}-?\dc level {2}-17\.\d attack 0\.0\d len 1\.0 vib /);

    // Only the sustained vibratos' are printed
    lines.length = 0;
    harmonicaVibMain([], folder);
    assert.equal(lines.length, 1);
    assert.match(lines[0], /^C Vib {18}C4 {3}rate 5\.\d\d total [23]\.\d dB \| (?:2\.9|3\.[01])\+ (?:2\.9|3\.[01])\+ (?:0\.9|1\.[01])- /);
});


test('the pan flute\'s vibrato', (context) => {
    const folder = measureFolder(context);
    const paths = writeRecordings(join(folder.root, 'panFlute/dl'), {
        'high': joinSamples([silence(0.3), vibratoNote(noteFrequency(72), 2, {'cents': 10, 'depths': [2, 0, 4, 0, 6]}), silence(0.3)]),
        'low': joinSamples([silence(0.3), vibratoNote(noteFrequency(67), 2, {'cents': 10, 'depths': [2, 0, 4, 0, 6]}), silence(0.3)])
    });
    takesMain(['panFlute', ...paths], folder);
    folder.lines.length = 0;
    panFluteVibMain([], folder);
    assert.deepEqual(folder.lines.map((line) => line.split(' ')[0]), ['G4', 'C5', 'median']);
    const [, rate, total, fundamental, others, cents] = folder.lines[2]
        .match(/^median rate (\S+), total (\S+), fundamental (\S+), others (\S+), cents (\S+)$/).map(Number);
    assertNear(rate, 5, 0.06);
    assertNear(total, 1.9, 0.4);
    assertNear(fundamental, 2, 0.2);
    assertNear(others, 5, 0.4);
    assertNear(cents, 10, 1);
});


test('the pipe organ\'s takes', (context) => {
    // A take is measured at its name's pitch, an octave below its note
    const folder = measureFolder(context);
    const paths = writeRecordings(join(folder.root, 'porgan/mono'), {
        'Rode_Man3Open_C4': heldRecording(noteFrequency(60), 1), 'NT5_PedalQuiet_A#1_rr1': heldRecording(noteFrequency(34), 1)
    });
    organTakesMain(paths, folder);
    const notes = readJSON(join(folder.root, 'porgan/notes.json'));
    const kept = notes.map(({registration, pedal, named, note, f0, harmonics}) => [registration, pedal, named, note, f0, harmonics.length]);
    assert.deepEqual(kept, [['loud', false, 60, 72, noteFrequency(60), 45], ['quiet', true, 34, 46, noteFrequency(34), 96]]);
    assertNear(notes[0].harmonics[1][0] - notes[0].harmonics[0][0], -4, 0.3);
    assert.match(folder.lines[0], /^Rode_Man3Open_C4 {13}C5 {5,6}-?\dc level /);
});


test('the pipe organ\'s comparison', (context) => {
    // A tone's band is its whole, and a quiet noise is its floor
    const {bands, floor} = sustainBands(addNoise(addTone(silence(2), 1000, -10), -60), 100);
    assert.equal(bands.indexOf(Math.max(...bands)), 12);
    assertNear(bands[12], 0, 0.1);
    assert.ok(bands[4] < -50 && floor < -40);
    assert.ok(sustainBands(addNoise(silence(2), -20), 100).floor > -15);

    // Recordings that are the library's own notes have no difference from them
    const folder = measureFolder(context);
    const names = {'48': 'C2', '60': 'C3', '69': 'A3', '84': 'C5'};
    const samplesOf = (note, dynamic) => measuredSamples('pipeOrgan', Number(note), dynamic, SR, {'seconds': 3});
    writeRecordings(join(folder.root, 'porgan/mono'), Object.fromEntries(Object.entries(names).flatMap(([note, name]) => [
        [`Rode_Man3Open_${name}`, samplesOf(note, 1).map((value) => value / 2)],
        [`NT5_Man3Quiet_${name}_rr1`, addTone(samplesOf(note, 0), 5000, -20)]
    ])));
    compareMain([], folder);
    assert.deepEqual(folder.lines.map((line) => line.split(/\s+/).slice(0, 2).join(' ')), Object.keys(names).flatMap((note) => (
        [`${note} loud`, `${note} quiet`]
    )));
    folder.lines.forEach((line, ix) => {
        const values = line.match(/: (.*) {2}rms (\S+)$/)[1].split(' ').map(Number);
        const isAlike = values.every((value) => value === 0);
        assert.equal(isAlike, ix % 2 === 0, line);
    });
});


//
// measure/heldSynth.js, measure/heldCheck.js, measure/heldListen.js
//


test('synthHeld', () => {
    // A steady note of three harmonics, and one beyond the sample rate's, with a noise band
    const noise = new Array(30).fill(null);
    noise[12] = -30;
    const attackNoise = noise.slice();
    attackNoise[12] = -10;
    attackNoise[15] = -30;
    attackNoise[29] = -10;
    const measured = {
        'attack': 0.1, 'harmonics': [[-10, 0.1, 0, 0], [-20, 0.1, 0, 0], [-30, 0.05, 0, 0], [0, 0.1, 0, 0]], noise, attackNoise
    };
    const options = {'attackSeconds': 0.1, 'vibrato': {'rate': 5, 'depth': 0, 'delay': 0}, 'wander': 0};
    const samples = Float32Array.from(synthHeld(measured, 3000, 1.5, SR / 2, options));
    const levelAt = (frequency, seconds) => (
        dB(peakNear(spectrum(samples, seconds * SR / 2, 4096), SR / 2 / 4096, frequency, 15).amplitude)
    );
    assert.equal(samples.length, 1.5 * SR / 2);
    [-10, -20, -30].forEach((level, ix) => assertNear(levelAt(3000 * (ix + 1), 1), level, 0.4));
    const noiseOf = (seconds) => rmsOf(spectrum(samples, Math.round(seconds * SR / 2), 1024), 34, 41);
    assert.ok(dB(noiseOf(0.01) / noiseOf(1)) > 6);
    assertNear(bandCenter(12), 800, 1e-9);

    // A vibrato moves its pitch
    const swung = Float32Array.from(synthHeld(measured, 400, 1, SR, {...options, 'vibrato': {'rate': 5, 'depth': 30, 'delay': 0.1}}));
    const {vibrato} = analyzeNote(joinSamples([swung, silence(0.2)]), 0.3 * SR, SR, 67);
    assertNear(vibrato.rate, 5, 0.3);
    assertNear(vibrato.depth, 30, 5);
});


test('heldCheck', (context) => {
    const folder = measureFolder(context);
    const [path] = writeRecordings(join(folder.root, 'viola'), {
        'Viola.arco.mf.sulC.C3Db3': joinSamples([48, 49].map((note) => heldRecording(noteFrequency(note), 1.2)))
    });
    checkMain(['viola', `${path}:1`], folder);
    assert.equal(folder.lines.length, 10);
    const [, level, synthLevel] = folder.lines[0]
        .match(/^== Db3 Viola\.arco\.mf\.sulC\.C3Db3\.wav level (\S+) vs (\S+) attack \S+ vs \S+$/).map(Number);
    assertNear(level, synthLevel, 1);

    // The synthesized note's first harmonics' levels are the recorded note's
    const [recorded, synthesized] = [1, 2].map((ix) => folder.lines[ix].slice(12).match(/.{4}/g).slice(0, 6).map(Number));
    assert.deepEqual(recorded, [-2, -6, -10, -14, -18, -22]);
    recorded.forEach((value, ix) => assertNear(synthesized[ix], value, 1));
    const samples = readWav(join(folder.root, 'viola/out-check.wav'));
    assert.equal(folder.lines[9], `wrote out-check.wav ${(samples.length / SR).toFixed(1)} s`);
});


test('heldListen', (context) => {
    const folder = measureFolder(context);
    const {root, lines} = folder;

    // A recording that's twice the library's note is matched
    const synth = measuredSamples('saxophone', 60, 1, SR, {'seconds': 1.5});
    const recording = addNoise(joinSamples([silence(0.3), synth.map((value) => 2 * value), silence(0.6)]), -90);
    const [path] = writeRecordings(join(root, 'sax'), {'AltoSax.NoVib.mf.C4C4': recording});
    listenMain(['sax', `${path}:0:1`], folder);
    const [, gain] = lines[0].match(/^C4 AltoSax\.NoVib\.mf\.C4C4\.wav gain (\S+)$/);
    assertNear(Number(gain), 2, 0.1);
    const samples = readWav(join(root, 'sax/out-listen.wav'));
    assert.equal(lines[1], `seconds ${(samples.length / SR).toFixed(1)}`);
    assertNear(peakOf(samples), 0.8, 0.001);

    // The harmonica's takes are found by their names
    const takes = writeRecordings(join(root, 'harmonica/ref'), {'C__Sustains__Blow__E4': heldRecording(noteFrequency(64), 1)});
    takesMain(['harmonica', ...takes], folder);
    lines.length = 0;
    const out = join(root, 'listen.wav');
    listenMain(['harmonica', 'C:Blow:64:1'], {...folder, 'env': {'OUT': out}});
    assert.match(lines[0], /^E4 C Blow gain \d+\.\d\d$/);
    assertNear(readWav(out).length / SR, 1 + 0.5 - 0.2 + 1 / 3 + 1 + 1, 0.3);
});
