// Licensed under the MIT License
// https://github.com/craigahobbs/plunk/blob/main/LICENSE

import {measuredIsHeld, measuredSamples} from '../../lib/measured.js';
import {organSamples, organWheelFrequency} from '../../lib/organ.js';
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


test('organWheelFrequency', () => {
    // The tonewheels are nearly in equal temperament - their gears' ratios make the A's exact
    for (const noteNumber of [24, 33, 45, 57, 69, 81, 93, 105]) {
        const cents = 1200 * Math.log2(organWheelFrequency(noteNumber) / (440 * 2 ** ((noteNumber - 69) / 12)));
        assert.equal(Math.abs(cents) < 1, true, `${noteNumber}`);
    }
    assert.equal(organWheelFrequency(69), 440);
    assert.equal(organWheelFrequency(33), 55);

    // A note above the tonewheels (F#8) folds back an octave, and one below them (C1) up an octave
    assert.equal(organWheelFrequency(115), organWheelFrequency(103));
    assert.equal(organWheelFrequency(127), organWheelFrequency(103));
    assert.equal(organWheelFrequency(23), organWheelFrequency(35));
    assert.equal(organWheelFrequency(114), organWheelFrequency(114));
});


test('organSamples', () => {
    const sampleRate = 44100;
    const samples = organSamples(48, sampleRate, 1);
    assert.equal(samples.length, sampleRate);
    assert.equal(samples.every((value) => Number.isFinite(value) && Math.abs(value) <= 1), true);

    // The note is the same each time it's played
    assert.deepEqual(organSamples(48, sampleRate, 1), samples);

    // The drawbars' tonewheels (16', 5 1/3', 8', and 4') are as loud as each other, and the others are silent but for the
    // drawbars' tonewheels' harmonics
    const levels = [-12, 7, 0, 12, 19, 24].map(
        (interval) => magnitude(samples, organWheelFrequency(48 + interval), sampleRate, 4410, 39690)
    );
    for (const level of levels.slice(1, 4)) {
        assert.equal(Math.abs(20 * Math.log10(level / levels[0])) < 0.5, true);
    }
    assert.equal(20 * Math.log10(levels[4] / levels[0]) < -25, true);
    assert.equal(20 * Math.log10(levels[5] / levels[0]) < -30, true);

    // The key click - the contacts close within the note's first milliseconds, and its noise is loudest there
    const firstSound = samples.findIndex((value) => value !== 0);
    assert.equal(firstSound >= 0 && firstSound < 0.002 * sampleRate, true);
    const difference = (start, end) => {
        let most = 0;
        for (let ix = start + 1; ix < end; ix++) {
            most = Math.max(most, Math.abs(samples[ix] - samples[ix - 1]));
        }
        return most;
    };
    assert.equal(difference(0, 0.005 * sampleRate) > 4 * difference(0.1 * sampleRate, 0.2 * sampleRate), true);

    // A short note's samples are as many as its seconds'
    assert.equal(organSamples(96, 8000, 0.0001).length, 1);
});


test('organ, measured', () => {
    // The organ is a held measured instrument - its notes are the tonewheel organ's at any dynamic
    assert.equal(measuredIsHeld('organ'), true);
    assert.equal(measuredIsHeld('cello'), true);
    assert.equal(measuredIsHeld('piano'), false);
    assert.deepEqual(measuredSamples('organ', 60, 0, 8000, {'seconds': 0.5}), organSamples(60, 8000, 0.5));
    assert.deepEqual(measuredSamples('organ', 60, 2, 8000, {'seconds': 0.5}), organSamples(60, 8000, 0.5));
    assert.equal(measuredSamples('organ', 60, 1, 8000).length, 8 * 8000);
});
