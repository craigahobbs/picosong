// Licensed under the MIT License
// https://github.com/craigahobbs/picosong/blob/main/LICENSE

// The modeled electric guitar's fit to a recording (measure/strat/fit/) - its steps, of synthesized notes and of the
// model's. The scripts' command lines are in testStratFitScripts.js and
// testStratCalibration.js.

import {SR, peakNear, peakOf, spectrum} from '../../measure/dsp.js';
import {addNoise, addTone, measureFolder, pluckedRecording, silence} from './util.js';
import {bandErrors, combLoss, decayLoss, envelopeLoss, onsetLoss} from '../../measure/strat/fit/loss.js';
import {editNote, recordingNote, recordingNotes} from '../../measure/strat/fit/recording.js';
import {golden, gridThenGolden, median, quantile} from '../../measure/strat/fit/search.js';
import {instrumentOf, libraryNote, modelNote, recordedNote} from '../../measure/strat/fit/notes.js';
import {instrumentPath, readInstrument} from '../../measure/strat/instrument.js';
import {strict as assert} from 'node:assert';
import {contactSign} from '../../measure/strat/fit/contact.js';
import {electricGuitar} from '../../lib/instruments/electricGuitar.js';
import {join} from 'node:path';
import {measuredB} from '../../measure/strat/fit/inharmonicity.js';
import {readThresholds} from '../../measure/strat/audibility.js';
import {readdirSync} from 'node:fs';
import {renderNote} from '../../lib/instruments/stringModel.js';
import test from 'node:test';
import {writePcm24} from './stratFitUtil.js';


const near = (actual, expected, tolerance) => assert(Math.abs(actual - expected) <= tolerance, `${actual} isn't ${expected}`);


test('recordingNotes', () => {
    const notes = recordingNotes({'split': {
        'pickupSettings': {'fitting': ['Neck', 'Bridge'], 'heldOut': ['Bridge-Middle']},
        'strings': {'fitting': [1, 6], 'heldOut': [2]},
        'frets': {'fitting': [0, 10], 'heldOut': [2]}
    }});
    assert.equal(notes.length, 27);
    assert.deepEqual(notes.slice(0, 3).map(({file, ix, set}) => [file, ix, set]), [
        ['Bridge/1-0.wav', 0, 'fitting'], ['Bridge/1-2.wav', 0, 'heldOut'], ['Bridge/1-10.wav', 0, 'fitting']
    ]);
    assert.equal(notes.filter(({set}) => set === 'fitting').length, 8);
});


test('recordingNote', (context) => {
    const {root} = measureFolder(context);
    const path = join(root, 'note.wav'), cache = join(root, 'cache');

    // At 48 kHz, a 1 kHz tone from 0.1 s, and one that 44.1 kHz can't have
    const samples = Float32Array.from({'length': 4 * 48000}, (unused, ix) => (
        ix < 4800 ? 0 : 0.3 * Math.sin(2 * Math.PI * 1000 * ix / 48000) + 0.1 * Math.sin(2 * Math.PI * 23000 * ix / 48000)
    ));
    writePcm24(path, samples, 48000);
    const note = recordingNote(path, cache);
    assert.equal(note.length, Math.round(2.95 * SR));
    near(peakOf(note), 1, 1e-6);
    const mag = spectrum(note, 20000, 16384), bin = SR / 16384;
    near(peakNear(mag, bin, 1000, 20).frequency, 1000, 0.1);
    assert(peakNear(mag, bin, 21100, 200).amplitude < 1e-3);

    // It's converted once
    assert.equal(readdirSync(cache).length, 1);
    assert.deepEqual(recordingNote(path, cache), note);

    // A recording at 44.1 kHz isn't converted
    const tone = addTone(silence(3.2), 440, -6, -10, 0.1);
    writePcm24(path, tone, SR);
    const edited = editNote(tone);
    assert(recordingNote(path, cache).every((value, ix) => Math.abs(value - edited[ix]) < 1e-6));

    // Silence stays silence
    assert(editNote(silence(3.2)).every((value) => value === 0));
});


test('contactSign', () => {
    // A note's gaps are at its noise's level - and a contact fills them, for as long as it lasts
    const note = pluckedRecording(330, 3, {'knock': -200});
    const clean = contactSign(note, 330);
    const struck = contactSign(addNoise(note.slice(), -50, -60, 0.5), 330);
    const excess = ({floor, frames}, from, to) => (
        Math.max(...frames.filter(([time]) => time > from && time < to).map(([, level]) => level - floor))
    );
    assert(excess(clean, 0.2, 2) < 3);
    assert(excess(struck, 0.5, 0.7) > 25);
    assert(excess(struck, 1.6, 2) < 3);
    near(struck.floor, clean.floor, 0.5);

    // A note that ends before its floor is measured has its quietest frame's
    const short = contactSign(note.subarray(0, 2 * SR), 330);
    assert.equal(short.floor, Math.min(...short.frames.map(([, level]) => level)));
});


test('measuredB', () => {
    const samples = pluckedRecording(196, 2, {'inharmonicity': 2e-4, 'knock': -200});
    near(measuredB(samples, 196) / 2e-4, 1, 0.05);
    assert.equal(measuredB(addTone(silence(2), 196, -10), 196), null);
});


test('golden, gridThenGolden', async () => {
    const found = await golden((at) => Math.log(at / 3) ** 2, 0.1, 100, 10, {'log': true, 'steps': 12});
    near(found.x, 3, 0.05);

    // A value that its features don't decide stays, and so does one whose gain is less than the least
    const kept = await golden(() => 1, 0, 10, 4);
    assert.deepEqual([kept.x, kept.stayed], [4, true]);
    assert.equal((await golden((at) => 10 + 0.001 * (at - 2) ** 2, 0, 10, 4, {'gain': 0.01})).x, 4);

    // The grid finds the deeper of two basins
    const two = await gridThenGolden((at) => Math.min((at - 1) ** 2 + 0.5, (at - 8.2) ** 2), 0, 10, 11);
    near(two.x, 8.2, 0.05);
    assert.equal((await gridThenGolden((at) => Math.abs(at - 5), 0, 10, 11)).x, 5);
});


test('median, quantile', () => {
    assert.deepEqual([median([4, 1, null, 3, 2]), median([3, 1, 2]), median([null])], [2.5, 2, null]);
    assert.deepEqual([quantile([3, 1, 2, NaN], 0.5), quantile([3, 1, 2], 1), quantile([], 0.5)], [2, 3, null]);
});


test('combLoss', () => {
    // Two notes whose partials' levels differ by a smooth trend along frequency have the same comb
    const thr = readThresholds();
    const note = (count, levelOf) => ({'partials': Array.from({'length': count}, (unused, ix) => {
        const level = levelOf(Math.log(ix + 1), ix);
        return {'n': ix + 1, 'f': 82.4 * (ix + 1), 'levels': [level, level]};
    })});
    const flat = note(30, () => 0);
    near(combLoss(flat, note(30, (at) => 5 - 3 * at + 2 * at * at), thr), 0, 1e-9);

    // Its weak partials are what's left, and too few partials have no comb
    const comb = (at, ix) => (ix % 2 === 0 ? 3 : -3);
    near(combLoss(flat, note(30, comb), thr) / (3 / thr.partialLevel.value) ** 2, 1, 0.1);
    assert.equal(combLoss(note(4, () => 0), note(4, comb), thr), 0);
});


test('instrumentOf', () => {
    // An instrument is kept, until there are too many
    const {spec} = readInstrument(instrumentPath('strat'));
    const kept = instrumentOf(spec, {'cable': 5e-10});
    assert.equal(kept.value('cable'), 5e-10);
    assert.equal(instrumentOf(spec, {'cable': 5e-10}), kept);
    for (let count = 1; count <= 65; count++) {
        instrumentOf(spec, {'cable': count * 1e-11 + 1e-12});
    }
    const again = instrumentOf(spec, {'cable': 5e-10});
    assert.notEqual(again, kept);
    assert.equal(again.value('cable'), 5e-10);
});


test("the fit's losses, and a recorded, a model's, and a library's notes", (context) => {
    const {root} = measureFolder(context);
    const {spec} = readInstrument(instrumentPath('strat'));
    const thr = readThresholds();
    const gesture = {'force': 0.5, 'pluckAt': 0.09, 'angle': 25, 'releaseTime': 0.0003};

    // The model's own note, as a recording, is the model's note
    const {description, margin} = modelNote(spec, {}, 0, 7, 'Bridge', gesture);
    const inst = readInstrument(instrumentPath('strat')).with({'overrides': {'fretCount': 22, 'pickupSelection': 'bridge'}});
    const {samples} = renderNote(inst, 0, 7, null, {...gesture, 'seconds': 3.2, 'refuse': false});
    const gain = 0.9 / peakOf(samples);
    writePcm24(join(root, 'note.wav'), addNoise(samples.map((value) => value * gain), -80), SR);
    const recorded = recordedNote(spec, join(root, 'note.wav'), join(root, 'cache'), 0, 7, 0.45);
    near(recorded.description.f1, 329.628 * 2 ** (7 / 12), 1.5);
    near(recorded.description.f1, description.f1, 0.01);
    near(recorded.B / description.B, 1, 0.05);
    assert(recorded.sign < 8);
    for (const loss of [combLoss, decayLoss, envelopeLoss, onsetLoss]) {
        assert(loss(recorded.description, description, thr) < 0.01, loss.name);
    }

    // A recording that ends early has no late decay, but the rest is the same
    writePcm24(join(root, 'short.wav'), addNoise(samples.slice(0, 2.4 * SR).map((value) => value * gain), -80), SR);
    const short = recordedNote(spec, join(root, 'short.wav'), join(root, 'cache'), 0, 7, 0.45);
    assert(short.description.partials.every(({decay2}) => decay2 === null));
    near(short.description.f1, recorded.description.f1, 0.01);
    near(short.B / recorded.B, 1, 0.01);
    assert(decayLoss(short.description, description, thr) < 0.01);

    // A pluck nearer the bridge has another comb and another spectrum, and is as far from the frets
    assert(margin < 0);
    const nearer = modelNote(spec, {}, 0, 7, 'Bridge', {...gesture, 'pluckAt': 0.05}).description;
    assert(combLoss(description, nearer, thr) > 1);
    assert(envelopeLoss(description, nearer, thr) > 1);

    // At the last fret, there's no fret to strike
    assert.equal(modelNote(spec, {}, 0, 22, 'Bridge', gesture).margin, null);

    // A band's error is its own, less the span's
    const louder = structuredClone(description);
    louder.ear[1] = louder.ear[1].map((level) => level + 6);
    bandErrors(description, louder, 1, thr).forEach(([, error]) => near(error, 0, 1e-9));

    // The measured electric guitar's note
    const library = libraryNote(spec, electricGuitar, 0, 7, 1).description;
    near(1200 * Math.log2(library.f1 / description.f1), 0, 15);
});
