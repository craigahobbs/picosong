// Licensed under the MIT License
// https://github.com/craigahobbs/picosong/blob/main/LICENSE

import {electricPiano, electricPianoSamples} from '../../lib/instruments/electricPiano.js';
import {strict as assert} from 'node:assert';
import test from 'node:test';


// The magnitude of a frequency in samples (a single-bin DFT)
function magnitude(samples, frequency, sampleRate, start, length) {
    let [re, im] = [0, 0];
    for (let ix = start; ix < start + length; ix++) {
        const angle = 2 * Math.PI * frequency * ix / sampleRate;
        re += samples[ix] * Math.cos(angle);
        im += samples[ix] * Math.sin(angle);
    }
    return 2 * Math.hypot(re, im) / length;
}


// The root mean square of samples
function rms(samples, start, length) {
    let power = 0;
    for (let ix = start; ix < start + length; ix++) {
        power += samples[ix] * samples[ix];
    }
    return Math.sqrt(power / length);
}


test('electricPianoSamples', () => {
    const sampleRate = 44100;
    const frequency = 261.6256;

    // A note's fundamental is its note's - and a louder dynamic is brighter: its second harmonic is louder, relative to
    // its fundamental
    const secondRatio = (dynamic) => {
        const samples = electricPianoSamples(60, dynamic, sampleRate, 1);
        const fundamental = magnitude(samples, frequency, sampleRate, 441, 22050);
        assert.equal(fundamental > 10 * magnitude(samples, frequency * 1.06, sampleRate, 441, 22050), true);
        return magnitude(samples, 2 * frequency, sampleRate, 441, 22050) / fundamental;
    };
    const [pp, mf, ff] = [0, 1, 2].map(secondRatio);
    assert.equal(pp < mf, true);
    assert.equal(mf < ff, true);
    assert.equal(pp < 0.1, true);
    assert.equal(ff > 0.3, true);

    // A note is as loud at any dynamic, and at any pitch, and it's finite
    for (const noteNumber of [28, 60, 96]) {
        for (const dynamic of [0, 1, 2]) {
            const samples = electricPianoSamples(noteNumber, dynamic, sampleRate, 1);
            assert.equal(Math.abs(rms(samples, 0, 4410) - 0.25) < 1e-3, true);
            assert.equal(samples.every((sample) => Number.isFinite(sample) && Math.abs(sample) < 1), true);
        }
    }

    // A note fades - a bass note rings for as long as it's synthesized, and a treble note for a second or two
    assert.equal(electricPianoSamples(28, 1, sampleRate, 8).length, 8 * sampleRate);
    const treble = electricPianoSamples(96, 1, sampleRate, 8);
    assert.equal(treble.length < 2 * sampleRate, true);
    assert.equal(rms(treble, treble.length - 4410, 4410) < 0.01, true);
    assert.equal(rms(treble, 0, 4410) > 10 * rms(treble, sampleRate, 4410), true);

    // A treble note at a low sample rate has no bell (its second mode is above the Nyquist frequency)
    assert.equal(electricPianoSamples(96, 1, 8000, 0.5).length, 4000);
});


test('electricPiano', () => {
    // The electric piano is an instrument whose notes ring until they fade
    assert.equal(electricPiano.held, false);
    assert.equal(electricPiano.data, null);
    assert.equal(electricPiano.settings, null);
    assert.equal(electricPiano.dynamic(0.4), 1);
    assert.deepEqual(electricPiano.samples(60, 1.5, 8000, {'seconds': 0.5}), electricPianoSamples(60, 1.5, 8000, 0.5));
    assert.deepEqual(electricPiano.samples(40, 1, 8000), electricPianoSamples(40, 1, 8000, 8));
});
