// Licensed under the MIT License
// https://github.com/craigahobbs/picosong/blob/main/LICENSE

import {instrumentGet, instrumentNames} from '../../lib/instruments/index.js';
import {strict as assert} from 'node:assert';
import {load} from '../../lib/index.js';
import {renderLoad} from '../../lib/render.js';
import {synthLoad} from '../../lib/synth.js';
import test from 'node:test';
import {testSong} from './util.js';


// This file's tests are of the loading of the instruments by the synthesizer, a rendering, and the library - no other
// test of its file loads them (a test file is run in its own process), and its tests are in order


// The instruments that are loaded
function loaded() {
    return instrumentNames.filter((name) => {
        try {
            instrumentGet(name);
        } catch {
            return false;
        }
        return true;
    });
}


test('synthLoad', async () => {
    // Instruments that have no source (their notes are oscillators'), and a drum sound that isn't the kit's - nothing is
    // loaded
    await synthLoad(['synthLead', 'clavinet'], ['drumKick808']);
    await synthLoad([], []);
    assert.deepEqual(loaded(), []);

    // An instrument's source is loaded - it's the instrument itself, mostly, and an overdriven guitar's is the electric
    // guitar (through its amplifier)
    await synthLoad(['overdriveGuitar', 'mandolin', 'synthLead', 'strings', 'organ'], []);
    assert.deepEqual(loaded(), ['electricGuitar', 'mandolin', 'organ', 'strings']);

    // The drum kit's sounds' source is the drum kit
    await synthLoad([], ['drumKick808', 'drumSnare']);
    assert.deepEqual(loaded(), ['drums', 'electricGuitar', 'mandolin', 'organ', 'strings']);
});


test('renderLoad', async () => {
    // A song's instruments are loaded
    const song = testSong('Song');
    song.voices.lead.instrument = 'vibraphone';
    await renderLoad(song);
    assert.deepEqual(loaded(), ['drums', 'electricGuitar', 'mandolin', 'organ', 'strings', 'vibraphone']);
});


test('load', async () => {
    // A song that isn't valid
    await assert.rejects(load('song'), {'name': 'TypeError', 'message': 'The song must be a song model (an object), not a string'});
    await assert.rejects(load({...testSong('Song'), 'bpm': 'fast'}), {'name': 'TypeError'});

    // A song's instruments
    const song = testSong('Song');
    song.voices.lead.instrument = 'piano';
    await load(song);
    assert.deepEqual(loaded(), ['drums', 'electricGuitar', 'mandolin', 'organ', 'piano', 'strings', 'vibraphone']);

    // All of the instruments
    await load();
    assert.deepEqual(loaded(), instrumentNames);
});
