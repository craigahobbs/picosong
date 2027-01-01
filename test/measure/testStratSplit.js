// Licensed under the MIT License
// https://github.com/craigahobbs/picosong/blob/main/LICENSE

// The split of Iowa's guitar's runs into notes (measure/strat/fit/splitRuns.js)

import {SR, dB, noteFrequency, rmsOf} from '../../measure/dsp.js';
import {addTone, measureFolder, pluckedRecording, silence} from './util.js';
import {joinSamples, readWav, writeFloatWav} from '../../measure/wav.js';
import {mkdirSync, readdirSync} from 'node:fs';
import {runSounds, main as splitMain, withoutRumble} from '../../measure/strat/fit/splitRuns.js';
import {strict as assert} from 'node:assert';
import {join} from 'node:path';
import {pluckOnset} from '../../measure/pluckedNote.js';
import test from 'node:test';


// A run's recording - its notes, each followed by a silence, but those that run into the next
const runRecording = (notes, joined = []) => joinSamples(notes.flatMap((note) => (
    [pluckedRecording(noteFrequency(note), 2), silence(joined.includes(note) ? 0 : 0.5)]
)));


test('withoutRumble', () => {
    const levelOf = (frequency) => {
        const sound = withoutRumble(addTone(silence(2), frequency, 0), 70);
        return dB(rmsOf(sound, SR, 2 * SR)) + 10 * Math.log10(2);
    };
    assert.equal(levelOf(35) < -45, true);
    assert.equal(Math.abs(levelOf(70) + 3) < 0.1, true);
    assert.equal(Math.abs(levelOf(110)) < 0.2, true);
});


test('runSounds', () => {
    // Each note is from just before its pluck (at 50 ms of its 2 s), and two that have no silence between them are parted at the second's
    const sounds = runSounds(runRecording([45, 46, 47], [45]), [45, 46, 47]);
    assert.deepEqual(sounds.map(({note}) => note), [45, 46, 47]);
    for (const {samples} of sounds) {
        assert.equal(Math.abs(samples.length / SR - 1.98) < 0.04, true, `${samples.length / SR} s`);
        assert.equal(pluckOnset(samples) < 0.045 * SR, true, `${pluckOnset(samples) / SR} s`);
    }
});


test('splitRuns', (context) => {
    // Every third pitch is the goal's, on the string where it's nearest the nut - A3 isn't, on the A string. Iowa has no pp D3 on the
    // low E string, and a note that isn't what its place in the run says is logged.
    const folder = measureFolder(context), from = join(folder.root, 'guitar/ref');
    mkdirSync(from, {'recursive': true});
    writeFloatWav(join(from, 'Guitar.ff.sulA.A2B2.mono.wav'), runRecording([45, 46, 47]));
    writeFloatWav(join(from, 'Guitar.mf.sulA.Ab3A3.mono.wav'), runRecording([57, 56]));
    writeFloatWav(join(from, 'Guitar.pp.sulE.C3B3.mono.wav'), runRecording([48, 49, 51, 52, 53, 54, 55, 56, 57, 58, 59]));
    splitMain([], folder);
    assert.deepEqual(folder.lines, [
        'Guitar.mf.sulA.Ab3A3.mono.wav heard as another note: Ab3 (as A3), A3 (as Ab3)',
        '10 notes to learn from, and 1 to judge by'
    ]);
    const files = (name) => readdirSync(join(folder.root, `strat/${name}/dl`)).sort();
    assert.deepEqual(files('classicalTakes'), ['a2_ff_rr1_s5.wav']);
    assert.deepEqual(files('classical').slice(0, 4), ['ab3_mf_rr1_s5.wav', 'ab3_pp_rr1_s6.wav', 'b2_ff_rr1_s5.wav', 'b3_pp_rr1_s6.wav']);
    assert.equal(readWav(join(folder.root, 'strat/classicalTakes/dl/a2_ff_rr1_s5.wav')).length > 1.9 * SR, true);
});
