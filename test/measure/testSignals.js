// Licensed under the MIT License
// https://github.com/craigahobbs/picosong/blob/main/LICENSE

// The measuring pipelines' signal processing (measure/) - checked against signals whose measurements are known

import {BANDS, MOMENTS, auditorySpectrum, background, distance, momentsOf, profile, spectraOf} from '../../measure/ear.js';
import {
    SR, aWeight, dB, fft, findHit, findOnset, findStart, lineFit, mean, median, noteFrequency, noteName, noteNumber, peakNear,
    peakOf, pitchNumber, powerSpectrum, rmsOf, spectrum
} from '../../measure/dsp.js';
import {addNoise, addTone, assertNear, measureFolder, sampleRate, silence, testRandom} from './util.js';
import {harmonicsText, main as protoMain, tineNote} from '../../measure/epiano/proto.js';
import {
    joinSamples, readChannels, readFloats, readMono, readWav, writeFloatWav, writeFloats, writeWav, writeWav24
} from '../../measure/wav.js';
import {junkLevel, main as lookMain} from '../../measure/epiano/look.js';
import {Buffer} from 'node:buffer';
import {strict as assert} from 'node:assert';
import {grainStats} from '../../measure/guiro/grain.js';
import {join} from 'node:path';
import test from 'node:test';
import {writeFileSync} from 'node:fs';


//
// measure/dsp.js
//


test('notes', () => {
    assert.equal(SR, sampleRate);
    assert.equal(noteFrequency(69), 440);
    assertNear(noteFrequency(60), 261.6256, 0.0001);
    assert.equal(noteNumber(880), 81);
    assert.deepEqual([21, 60, 61, 108].map(noteName), ['A0', 'C4', 'Db4', 'C8']);
    assert.deepEqual(['A0', 'C4', 'c4', 'Db4', 'C#4', 'Cs4', 'cb4', 'C-1'].map(pitchNumber), [21, 60, 60, 61, 61, 61, 59, 0]);
});


test('levels', () => {
    assert.deepEqual([1, 0.1, 0].map(dB), [0, -20, -180]);
    assertNear(dB(aWeight(1000)), 0, 0.01);
    assertNear(dB(aWeight(100)), -19.1, 0.1);
    assertNear(dB(aWeight(10000)), -2.5, 0.1);
    assert.deepEqual([[3, 1, 2], [4, 1, 3, 2]].map(median), [2, 3]);

    // The median is the sorted values' middle one - of any values, in any order, some of them the same
    for (let count = 1; count <= 60; count++) {
        for (const most of [3, 1000]) {
            const values = Array.from({'length': count}, (unused, ix) => (ix * 7919 + count * 104729) % most - 1);
            const given = [...values];
            assert.equal(median(values), values.toSorted((value1, value2) => value1 - value2)[Math.floor(count / 2)]);
            assert.deepEqual(values, given);
        }
    }
    assert.equal(mean([1, 2, 6]), 3);
    assert.equal(peakOf([0.5, -0.75, 0]), 0.75);
    assert.equal(rmsOf([3, -3, 3]), 3);
    assert.equal(rmsOf([9, 4, -4, 9], 1, 3), 4);
});


test('fft', () => {
    // A signal's transform is its definition's sum - of a size that's a power of four, and of one that's twice one
    const random = testRandom(7);
    for (const size of [2, 16, 32]) {
        const [re, im] = [0, 1].map(() => Float64Array.from({'length': size}, random));
        const [sumRe, sumIm] = [new Float64Array(size), new Float64Array(size)];
        for (let bin = 0; bin < size; bin++) {
            for (let ix = 0; ix < size; ix++) {
                const angle = -2 * Math.PI * bin * ix / size;
                sumRe[bin] += re[ix] * Math.cos(angle) - im[ix] * Math.sin(angle);
                sumIm[bin] += re[ix] * Math.sin(angle) + im[ix] * Math.cos(angle);
            }
        }
        fft(re, im);
        re.forEach((value, bin) => assertNear(value, sumRe[bin], 1e-12));
        im.forEach((value, bin) => assertNear(value, sumIm[bin], 1e-12));
    }
});


test('powerSpectrum', () => {
    // A real signal's spectrum's powers are its transform's
    const random = testRandom(3);
    for (const size of [16, 32]) {
        const signal = Float64Array.from({'length': size}, random);
        const [re, im] = [signal.slice(), new Float64Array(size)];
        fft(re, im);
        const powers = powerSpectrum(size, (ix) => signal[ix]);
        assert.equal(powers.length, size / 2);
        powers.forEach((value, bin) => assertNear(value, re[bin] ** 2 + im[bin] ** 2, 1e-12));
    }
});


test('spectrum, peakNear', () => {
    // A sine's peak is at its frequency (to a hundredth of a bin), and its amplitude
    const samples = addTone(silence(0.5), 1003, -6);
    for (const pad of [1, 2]) {
        const mag = spectrum(samples, 1000, 8192, pad);
        assert.equal(mag.length, 4096 * pad);
        const peak = peakNear(mag, SR / 8192 / pad, 1000, 20);
        assertNear(peak.frequency, 1003, 0.15);
        assertNear(dB(peak.amplitude), -6, 0.15);
        assert.equal(peak.bin, Math.round(1003 / (SR / 8192 / pad)));
    }

    // Samples past the signal's ends are silence, and a range beyond the spectrum has no peak
    assert.equal(peakOf(spectrum(samples, samples.length, 1024)), 0);
    assert.equal(peakOf(spectrum(samples, -2048, 1024)), 0);
    assert.equal(peakNear(spectrum(samples, 0, 1024), SR / 1024, 30000, 100), null);

    // A flat spectrum's peak is a bin's
    assert.equal(peakNear(new Float64Array(64).fill(1), 10, 200, 25).frequency, 170);
});


test('findOnset, findHit', () => {
    // A note that starts at 0.2 seconds, in a recording's noise
    const samples = addTone(addNoise(silence(1), -70), 200, -10, -20, 0.2);
    assertNear(findOnset(samples) / SR, 0.2, 0.003);
    assertNear(findHit(samples) / SR, 0.2, 0.001);
    assert.equal(findHit(samples, 0, 0.01), findHit(samples) - 441);
    assert.equal(findHit(samples, 0, 10), 0);
    assert.equal(findHit(samples, 30000), 30000 + samples.subarray(30000).findIndex((value) => Math.abs(value) >= 0.1 * peakOf(samples)));
    assert.equal(findHit(samples, samples.length), samples.length);

    // A note that starts with the recording starts at its start, and a click's onset is just before it
    assert.equal(findOnset(addTone(silence(0.5), 200, -10)), 0);
    const click = silence(0.1);
    click[10] = 1;
    assert.equal(findOnset(click), 0);

    // A note that swells, in a recording that starts with it: its onset is taken for its loudest moment, and its start isn't
    const swelling = addTone(silence(0.5), 200, -40, 1000, 0, 0.03);
    assertNear(findOnset(swelling) / SR, 0.03, 0.005);
    assertNear(findStart(swelling) / SR, 0.03 - 0.012, 0.003);
    assertNear(findStart(samples) / SR, 0.2, 0.002);
    assert.equal(findStart(silence(0.1)), 0);

    // One that wasn't recorded is looked for from its first sample: it may be loudest long after its start
    const late = addTone(addTone(silence(1), 200, -20), 200, -14, 0, 0.5);
    assert.deepEqual([findStart(late) > 0.2 * SR, findStart(late, Infinity) < 0.01 * SR], [true, true]);

    // A hand that's heard half a second before a note isn't its start
    assertNear(findStart(addTone(addTone(silence(1), 300, -15, 0, 0.1, 0.12), 200, -10, -20, 0.6)) / SR, 0.6, 0.002);

    // A steady noise doesn't rise - its onset is just before its peak
    const noise = addNoise(silence(1), -20);
    assert.equal(findOnset(noise), noise.findIndex((value) => Math.abs(value) === peakOf(noise)) - 64);
    assert.equal(findOnset(silence(0.1)), 0);
});


test('lineFit', () => {
    assert.deepEqual(lineFit([0, 1, 2], [5, 3, 1]), [5, -2, 0]);
    const [intercept, slope, residual] = lineFit([0, 1, 2, 3], [0, 2, 0, 2]);
    assertNear(intercept, 0.4, 1e-12);
    assertNear(slope, 0.4, 1e-12);
    assertNear(residual, Math.sqrt(3.2 / 4), 1e-12);
    assert.deepEqual(lineFit([1], [4]), [4, 0, 0]);
    assert.deepEqual(lineFit([], []).slice(2), [0]);
});


//
// measure/wav.js
//


test('WAV files', (context) => {
    const {root} = measureFolder(context);
    const path = join(root, 'samples.wav');
    const samples = Float32Array.from([0, 0.5, -0.25, 1]);
    writeFloatWav(path, samples);
    assert.deepEqual(readWav(path), samples);

    // A 16-bit WAV's samples are rounded, and clipped
    writeWav(path, Float32Array.from([0.5, -2, 2]));
    assert.deepEqual(readWav(path), Float32Array.from([16384 / 32768, -32767 / 32768, 32767 / 32768]));

    // ... and a 24-bit one's, more finely
    writeWav24(path, Float32Array.from([1e-6, -2, 2]));
    assert.deepEqual(readWav(path), Float32Array.from([8 / 8388608, -8388607 / 8388608, 8388607 / 8388608]));
    writeFloats(path, samples);
    assert.deepEqual(readFloats(path), samples);

    // A 24-bit stereo WAV, with a chunk before its samples
    const chunk = (name, data) => {
        const head = Buffer.alloc(8);
        head.write(name);
        head.writeUInt32LE(data.length, 4);
        return Buffer.concat([head, data]);
    };
    const format = Buffer.alloc(16);
    format.writeUInt16LE(2, 2);
    format.writeUInt16LE(24, 14);
    const data = Buffer.alloc(12);
    [0.5, -0.5, 0.25, 0.75].forEach((value, ix) => data.writeIntLE(value * 8388608, 3 * ix, 3));
    const chunks = [chunk('fmt ', format), chunk('LIST', Buffer.alloc(6)), chunk('data', data)];
    writeFileSync(path, Buffer.concat([Buffer.from('RIFF----WAVE'), ...chunks]));
    assert.deepEqual(readChannels(path), [Float32Array.from([0.5, 0.25]), Float32Array.from([-0.5, 0.75])]);
    assert.deepEqual(readMono(path), Float32Array.from([0, 0.5]));
});


test('joinSamples', () => {
    const parts = [Float32Array.from([0.5]), new Float32Array(1), Float32Array.from([-1, 0.25])];
    assert.deepEqual(joinSamples(parts), Float32Array.from([0.5, 0, -1, 0.25]));
    assert.deepEqual(joinSamples(parts, 0.5), Float32Array.from([0.25, 0, -0.5, 0.125]));
});


//
// measure/ear.js
//


test('the ear model', () => {
    const profileOf = (samples) => profile(spectraOf(samples));
    // A 1 kHz tone is in its band - and it's the loudest
    const tone = addTone(silence(4), 1000, -10);
    const ixTone = BANDS.findIndex(([, high]) => high > 1000);
    const bands = auditorySpectrum(tone, 0, 8192);
    assert.equal(bands.indexOf(Math.max(...bands)), ixTone);

    // Its profile is the same at any level - each moment's loudest band is 0 dB, and a silent band is -60 dB
    const levels = profileOf(tone);
    assert.equal(levels.length, MOMENTS.length);
    assertNear(levels[3][ixTone], 0, 0.5);
    assert.equal(levels[3][0], -60);
    assertNear(distance(levels, profileOf(tone.map((value) => value / 10))).total, 0, 1e-3);

    // A fading tone is as far from it as it has faded, by the moment
    const fading = distance(levels, profileOf(addTone(silence(4), 1000, -10, -10)));
    assert.deepEqual(fading.perMoment.length, MOMENTS.length);
    assert.ok(fading.perMoment[1] < 3 && fading.perMoment[6] > 20);
    assertNear(fading.total, mean(fading.perMoment), 1e-12);

    // A note that's over is silent
    assert.deepEqual(profileOf(addTone(silence(1), 1000, -10))[6], BANDS.map(() => -60));

    // Two silences are no distance apart
    const silent = levels.map((moment) => moment.map(() => -60));
    assert.equal(distance(silent, silent).total, 0);

    // A recording's moments are those that it's long enough for
    assert.deepEqual(momentsOf(silence(4)), MOMENTS);
    assert.deepEqual(momentsOf(silence(1)), MOMENTS.slice(0, 5));

    // A recording's background is its noise between its tones - of a noise alone, its spectrum's, and the same with tones in it
    const noise = addNoise(silence(3), -60);
    const quiet = background(noise, []);
    const whole = mean([0.8, 1, 1.2, 1.4].map((seconds) => (
        mean(Array.from(auditorySpectrum(noise, Math.round(seconds * SR), 8192)).slice(10, 30))
    )));
    assertNear(10 * Math.log10(mean(quiet.slice(10, 30)) / whole), 0, 0.5);
    const tones = Array.from({'length': 40}, (unused, ix) => 220 * (ix + 1));
    tones.forEach((frequency) => addTone(noise, frequency, -50));
    const between = background(noise, tones);
    between.slice(10, 30).forEach((value, ix) => assertNear(10 * Math.log10(value / quiet[ix + 10]), 0, 3));

    // A short recording's is its end's, and one that's all tones has none
    assertNear(10 * Math.log10(mean(background(noise.subarray(0, SR / 2), tones)) / mean(between)), 0, 1);
    assert.deepEqual(background(noise, Array.from({'length': 4000}, (unused, ix) => 5 * ix)), BANDS.map(() => 0));
});


//
// measure/guiro/grain.js, measure/epiano/
//


test('grainStats', () => {
    // A noise whose level pulses 250 times a second has a grain at that rate - and a steady tone has none
    const random = testRandom(3);
    const scrape = Float32Array.from({'length': SR / 2}, (_unused, ix) => (Math.sin(2 * Math.PI * 250 * ix / SR) > 0 ? 1 : 0.1) * random());
    const {cv, rate, corr} = grainStats(scrape);
    assertNear(rate, 250, 5);
    assert.ok(cv > 0.5 && corr > 0.5);
    assert.ok(grainStats(addTone(silence(0.5), 9000, -6)).cv < 0.1);
});


test('epiano/proto', (context) => {
    // A quiet tine's note is nearly a sine at its pitch, and a loud one's has more harmonics
    const [quiet, loud] = [0.01, 1].map((amplitude) => tineNote(60, amplitude, 0.5));
    const peak = peakNear(spectrum(quiet, 4410, 16384), SR / 16384, noteFrequency(60), 20);
    assertNear(1200 * Math.log2(peak.frequency / noteFrequency(60)), 0, 2);
    const second = (samples) => Number(harmonicsText(samples, noteFrequency(60), 0.1).slice(4, 8));
    assert.ok(second(quiet) < -40 && second(loud) > -10);

    // The levels are of the first harmonic's
    const samples = addTone(addTone(silence(1), 500, -20), 1000, -32);
    assert.equal(harmonicsText(samples, 500, 0.1).slice(0, 8), '   0 -12');

    const folder = measureFolder(context);
    protoMain([], folder);
    assert.deepEqual(folder.lines.map((line) => line.split(' @')[0]), [
        '40 pp', '40 mf', '40 ff', '60 pp', '60 mf', '60 ff', '80 pp', '80 mf', '80 ff'
    ]);
    assert.equal(folder.lines[3], `60 pp @0.1s ${harmonicsText(tineNote(60, 0.1, 0.5), noteFrequency(60), 0.1)}  @1s ${
        harmonicsText(tineNote(60, 0.1, 0.5), noteFrequency(60), 1)}`);
});


test('epiano/look', (context) => {
    // A tone that isn't a harmonic's is junk
    const samples = addTone(silence(1), 500, -10);
    assert.ok(junkLevel(samples, 500, 0.1) < -45);
    assertNear(junkLevel(addTone(samples, 1700, -30), 500, 0.1), -20, 0.2);

    const folder = measureFolder(context);
    lookMain([], folder);
    assert.equal(folder.lines.length, 21);
    for (const line of folder.lines) {
        // Each note's peak is under full scale, and its aliasing is quiet
        const [, peak, junk] = line.match(/pk (\S+) @20ms.* junk (\S+)$/);
        assert.ok(Number(peak) < 1 && Number(junk) < -40);
    }
});
