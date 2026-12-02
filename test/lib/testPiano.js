// Licensed under the MIT License
// https://github.com/craigahobbs/plunk/blob/main/LICENSE

import {pianoDynamic, pianoSamples} from '../../lib/piano.js';
import {strict as assert} from 'node:assert';
import {pianoData} from '../../lib/pianoData.js';
import test from 'node:test';


// The RMS of samples, in dB
function levelDB(samples, start = 0, length = samples.length - start) {
    let power = 0;
    for (let ix = start; ix < start + length; ix++) {
        power += samples[ix] * samples[ix];
    }
    return 10 * Math.log10(power / length);
}


test('pianoDynamic', () => {
    // A song's typical piano volume is mf, and each doubling of the volume is a dynamic louder - in quarter steps
    assert.equal(pianoDynamic(0.4), 1);
    assert.equal(pianoDynamic(0.8), 2);
    assert.equal(pianoDynamic(1), 2);
    assert.equal(pianoDynamic(0.2), 0.25);
    assert.equal(pianoDynamic(0.5), 1.25);
    assert.equal(pianoDynamic(0.3), 0.5);

    // The softest dynamic is above pp - a song's quietest notes are its mix, not pianissimo
    assert.equal(pianoDynamic(0.05), 0.25);
    assert.equal(pianoDynamic(0), 0.25);
});


test('pianoData', () => {
    // A note for each of the piano's keys, A0 to C8, each with its tuning, its inharmonicity, and its partials
    assert.equal(pianoData.notes.length, 88);
    for (const [cents, inharmonicity, mf, ff, pp] of pianoData.notes) {
        assert.equal(Math.abs(cents) < 50, true);
        assert.equal(inharmonicity > 0 && inharmonicity < 0.1, true);
        assert.equal(mf.length % 5, 0);
        assert.equal(ff.length % 5, 0);
        assert.equal(pp.length % 2, 0);
        assert.equal(mf.length > 0 && ff.length > 0, true);
    }
    assert.equal(pianoData.knocks.length, 3);
    assert.equal(pianoData.knockOffsets.length, 25);
});


test('pianoSamples', () => {
    // A note's samples - finite, and as loud at any dynamic
    const mf = pianoSamples(60, 1, 44100);
    const pp = pianoSamples(60, 0, 44100);
    const ff = pianoSamples(60, 2, 44100);
    for (const samples of [mf, pp, ff]) {
        assert.equal(samples.every((value) => Number.isFinite(value)), true);
        assert.equal(Math.abs(levelDB(samples, 0, 44100) - levelDB(mf, 0, 44100)) < 3, true);
    }

    // It fades - its last samples are silent, and it's quieter after a second than at its start
    assert.equal(mf.at(-1), 0);
    assert.equal(levelDB(mf, 44100, 4410) < levelDB(mf, 0, 4410) - 6, true);

    // A note is the same each time - its knock's noise is its own
    assert.deepEqual(pianoSamples(60, 1, 44100), mf);

    // A low note rings longer than a high one
    const low = pianoSamples(28, 1, 44100);
    const high = pianoSamples(100, 1, 44100);
    assert.equal(low.length > high.length, true);
    assert.equal(low.length <= 8 * 44100, true);

    // Only the start of a note may be synthesized - it's the same as the whole note's, until its end fades
    const start = pianoSamples(60, 1, 44100, {'seconds': 1});
    assert.equal(start.length, 44100);
    assert.deepEqual(start.slice(0, 22050), mf.slice(0, 22050));
    assert.equal(start.at(-1) === 0, true);
    assert.equal(pianoSamples(100, 1, 44100, {'seconds': 30}).length, high.length);

    // Its strings may be detuned (a honky-tonk piano's)
    const detuned = pianoSamples(60, 1, 44100, {'detune': 14});
    assert.notDeepEqual(detuned.slice(0, 4410), mf.slice(0, 4410));
});


test('pianoSamples, every note and dynamic', () => {
    // Every note, at every dynamic step, at a low sample rate (the partials and knock bands above it are left out)
    for (let noteNumber = 21; noteNumber <= 108; noteNumber += 1) {
        for (const dynamic of [0.25, 0.5, 1.25, 1.75]) {
            const samples = pianoSamples(noteNumber, dynamic, 8000);
            assert.equal(samples.length > 0, true);
            assert.equal(samples.every((value) => Number.isFinite(value)), true);
        }
    }

    // A note outside the piano's is the nearest's, transposed
    const below = pianoSamples(12, 1, 8000);
    const above = pianoSamples(118, 1, 8000);
    assert.equal(below.length, pianoSamples(21, 1, 8000).length);
    assert.equal(above.length > 0, true);
});
