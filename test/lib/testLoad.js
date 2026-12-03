// Licensed under the MIT License
// https://github.com/craigahobbs/plunk/blob/main/LICENSE

import {measuredHeldInstruments, measuredHitSamples, measuredInstruments, measuredSamples} from '../../lib/measured.js';
import {strict as assert} from 'node:assert';
import {load} from '../../lib/index.js';
import {renderLoad} from '../../lib/render.js';
import {synthLoad} from '../../lib/synth.js';
import test from 'node:test';
import {testSong} from './util.js';


// This file's tests are of the loading of the instruments' data by the synthesizer, a rendering, and the library - no
// other test of its file loads the data (a test file is run in its own process), and its tests are in order


// Are the drums' data loaded?
function isDrumsLoaded() {
    try {
        measuredHitSamples('kick', 1, 44100);
    } catch {
        return false;
    }
    return true;
}


test('synthLoad', async () => {
    // Instruments that aren't measured, and a drum sound that isn't - nothing is loaded
    await synthLoad(['synthLead', 'clavinet'], ['drumKick808']);
    await synthLoad([], []);
    assert.equal(Object.values(measuredInstruments).every(({data}) => data === null), true);
    assert.equal(Object.values(measuredHeldInstruments).every(({data}) => data === null), true);
    assert.equal(isDrumsLoaded(), false);

    // An instrument's data is its measured instrument's - a mandolin's is the guitar's
    await synthLoad(['mandolin', 'synthLead', 'strings', 'organ'], []);
    assert.notEqual(measuredInstruments.guitar.data, null);
    assert.notEqual(measuredHeldInstruments.strings.data, null);
    assert.deepEqual(Object.keys(measuredInstruments).filter((name) => measuredInstruments[name].data !== null), ['guitar']);
    assert.equal(isDrumsLoaded(), false);

    // The measured drum sounds' data is the drums'
    await synthLoad([], ['drumKick808', 'drumSnare']);
    assert.equal(isDrumsLoaded(), true);
});


test('renderLoad', async () => {
    // A song's instruments' data is loaded
    const song = testSong('Song');
    song.voices.lead.instrument = 'vibraphone';
    assert.throws(() => measuredSamples('vibraphone', 60, 1, 44100), {'message': 'The "vibraphone" data isn\'t loaded - see measuredLoad'});
    await renderLoad(song);
    assert.equal(measuredSamples('vibraphone', 60, 1, 44100, {'seconds': 0.1}).length, 4410);
    assert.equal(measuredInstruments.piano.data, null);
});


test('load', async () => {
    // A song that isn't valid
    await assert.rejects(load('song'), {'name': 'TypeError', 'message': 'The song must be a song model (an object), not a string'});
    await assert.rejects(load({...testSong('Song'), 'bpm': 'fast'}), {'name': 'TypeError'});

    // A song's instruments' data
    const song = testSong('Song');
    song.voices.lead.instrument = 'piano';
    await load(song);
    assert.notEqual(measuredInstruments.piano.data, null);
    assert.equal(measuredInstruments.banjo.data, null);

    // All of the instruments' data
    await load();
    assert.equal(Object.values(measuredInstruments).every(({data}) => data !== null), true);
    assert.equal(Object.values(measuredHeldInstruments).every(({data}) => data !== null), true);
});
