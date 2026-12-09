// Licensed under the MIT License
// https://github.com/craigahobbs/picosong/blob/main/LICENSE

import {instrumentGet, instrumentNames, instrumentSet, instrumentsLoad} from '../lib/instruments/index.js';
import {strict as assert} from 'node:assert';
import test from 'node:test';


// This file's tests are of the instruments' loading - no other test of its file loads them (a test file is run in its own
// process)


// Is an instrument loaded?
function isLoaded(name) {
    try {
        instrumentGet(name);
    } catch {
        return false;
    }
    return true;
}


test('instrumentsLoad', async () => {
    // Nothing is loaded - an instrument can't be had
    assert.equal(instrumentNames.some(isLoaded), false);
    assert.throws(() => instrumentGet('piano'), {'message': 'The "piano" instrument isn\'t loaded - see instrumentsLoad'});
    assert.throws(() => instrumentGet('drums'), {'message': 'The "drums" instrument isn\'t loaded - see instrumentsLoad'});

    // Load instruments - only they're loaded, and an instrument is loaded once
    await instrumentsLoad(['piano', 'marimba', 'organ', 'piano']);
    assert.deepEqual(instrumentNames.filter(isLoaded), ['marimba', 'organ', 'piano']);
    assert.equal(instrumentGet('piano').samples(60, 1, 44100, {'seconds': 0.1}).length, 4410);
    assert.equal(instrumentGet('marimba').samples(60, 1, 44100, {'seconds': 0.1}).length, 4410);
    assert.equal(instrumentGet('organ').samples(60, 1, 44100, {'seconds': 0.1}).length, 4410);
    const piano = instrumentGet('piano');
    await instrumentsLoad(['piano']);
    assert.equal(instrumentGet('piano'), piano);

    // An instrument that's built from others - the accordion is the harmonica's reeds, and a section is its
    // instruments' notes. Only it is loaded - its module imports theirs.
    await Promise.all([instrumentsLoad(['accordion']), instrumentsLoad(['accordion', 'strings', 'brass'])]);
    assert.deepEqual(instrumentNames.filter(isLoaded), ['accordion', 'brass', 'marimba', 'organ', 'piano', 'strings']);
    await instrumentsLoad(['harmonica', 'cello', 'trumpet']);
    assert.equal(instrumentGet('accordion').data, instrumentGet('harmonica').data);
    assert.equal(instrumentGet('strings').data.notes[0], instrumentGet('cello').data.notes[0]);
    assert.equal(instrumentGet('brass').data.notes.at(-1), instrumentGet('trumpet').data.notes[87 - 52]);

    // The drum kit
    await instrumentsLoad(['drums']);
    assert.equal(instrumentGet('drums').samples('kick', 1, 44100).length > 0, true);

    // An instrument whose module can't be imported isn't loaded - it's imported again when it's next loaded
    await assert.rejects(instrumentsLoad(['unknown']), TypeError);
    await assert.rejects(instrumentsLoad(['unknown']), TypeError);
    assert.throws(() => instrumentGet('unknown'), {'message': 'The "unknown" instrument isn\'t loaded - see instrumentsLoad'});

    // Load them all
    await instrumentsLoad();
    assert.equal(instrumentNames.every(isLoaded), true);
    for (const name of instrumentNames.filter((instrumentName) => instrumentName !== 'drums')) {
        assert.equal(instrumentGet(name).samples(60, 1, 44100, {'seconds': 0.05}).length, 2205, name);
    }
});


test('instrumentSet', async () => {
    // An instrument that's set is loaded in place of its module's - and loading it doesn't import its module
    const instrument = {'held': false, 'data': []};
    instrumentSet('glockenspielModel', instrument);
    assert.equal(instrumentGet('glockenspielModel'), instrument);
    await instrumentsLoad(['glockenspielModel']);
    assert.equal(instrumentGet('glockenspielModel'), instrument);

    // An instrument that's set as its module is imported is the one that's set
    const loading = instrumentsLoad(['celestaModel']);
    instrumentSet('celestaModel', instrument);
    await loading;
    assert.equal(instrumentGet('celestaModel'), instrument);
});
