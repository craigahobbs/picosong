// Licensed under the MIT License
// https://github.com/craigahobbs/plunk/blob/main/LICENSE

import {
    measuredHeldInstruments, measuredHitSamples, measuredInstruments, measuredLoad, measuredNames, measuredSamples
} from '../../lib/measured.js';
import {strict as assert} from 'node:assert';
import test from 'node:test';


// This file's tests are of the data's loading - no other test of its file loads the data (a test file is run in its own
// process)


test('measuredLoad', async () => {
    // Nothing is loaded - a note can't be synthesized
    assert.equal(measuredInstruments.piano.data, null);
    assert.equal(measuredHeldInstruments.strings.data, null);
    assert.throws(() => measuredSamples('piano', 60, 1, 44100), {'message': 'The "piano" data isn\'t loaded - see measuredLoad'});
    assert.throws(() => measuredSamples('cello', 48, 1, 44100), {'message': 'The "cello" data isn\'t loaded - see measuredLoad'});
    assert.throws(() => measuredSamples('marimba', 60, 1, 44100), {'message': 'The "marimba" data isn\'t loaded - see measuredLoad'});
    assert.throws(() => measuredHitSamples('kick', 1, 44100), {'message': 'The "drums" data isn\'t loaded - see measuredLoad'});

    // The computed instruments have no data
    assert.equal(measuredSamples('organ', 60, 1, 44100, {'seconds': 0.1}).length, 4410);
    assert.equal(measuredSamples('electricPiano', 60, 1, 44100, {'seconds': 0.1}).length, 4410);
    await measuredLoad(['organ', 'electricPiano']);
    assert.equal(measuredInstruments.piano.data, null);

    // Load instruments - only theirs is loaded, and an instrument is loaded once
    await measuredLoad(['piano', 'marimba', 'piano']);
    assert.equal(measuredSamples('piano', 60, 1, 44100, {'seconds': 0.1}).length, 4410);
    assert.equal(measuredSamples('marimba', 60, 1, 44100, {'seconds': 0.1}).length, 4410);
    assert.equal(measuredInstruments.guitar.data, null);
    assert.throws(() => measuredSamples('xylophone', 60, 1, 44100), {'message': 'The "xylophone" data isn\'t loaded - see measuredLoad'});
    const {'data': pianoData} = measuredInstruments.piano;
    await measuredLoad(['piano']);
    assert.equal(measuredInstruments.piano.data, pianoData);

    // An instrument whose data is another's - its module is loaded once
    await Promise.all([measuredLoad(['accordion']), measuredLoad(['harmonica'])]);
    assert.equal(measuredHeldInstruments.accordion.data, measuredHeldInstruments.harmonica.data);

    // A section's data is its instruments'
    await measuredLoad(['strings', 'brass']);
    assert.equal(measuredHeldInstruments.cello.data, null);
    await measuredLoad(['cello', 'trumpet']);
    assert.equal(measuredHeldInstruments.strings.data.notes[0], measuredHeldInstruments.cello.data.notes[0]);
    assert.equal(measuredHeldInstruments.brass.data.notes.at(-1), measuredHeldInstruments.trumpet.data.notes[87 - 52]);

    // The drums
    await measuredLoad(['drums']);
    assert.equal(measuredHitSamples('kick', 1, 44100).length > 0, true);

    // Load them all
    await measuredLoad();
    for (const name of Object.keys(measuredInstruments)) {
        assert.notEqual(measuredInstruments[name].data, null, name);
    }
    for (const name of Object.keys(measuredHeldInstruments)) {
        assert.notEqual(measuredHeldInstruments[name].data, null, name);
    }
    for (const name of measuredNames.filter((measuredName) => measuredName !== 'drums')) {
        assert.equal(measuredSamples(name, 60, 1, 44100, {'seconds': 0.05}).length, 2205, name);
    }
});
