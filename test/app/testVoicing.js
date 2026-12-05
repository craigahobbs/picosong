// Licensed under the MIT License
// https://github.com/craigahobbs/plunk/blob/main/LICENSE

import {Voicing, voicingDynamics, voicingInstruments, voicingSlider, voicingValue} from '../../static/app/voicing.js';
import {barsControls, barsData} from '../../static/app/bars.js';
import {mockApp, selectText, setHash, settled} from './appMock.js';
import {testAlbum, testSong} from './util.js';
import {SongAudio} from '../../lib/play.js';
import {strict as assert} from 'node:assert';
import {celestaModel} from '../../lib/instruments/celestaModel.js';
import {glockenspielModel} from '../../lib/instruments/glockenspielModel.js';
import {instrumentGet} from '../../lib/instruments/index.js';
import {readFileSync} from 'node:fs';
import {synthTail} from '../../lib/synth.js';
import test from 'node:test';


// A voiced instrument's structure or voicing (static/data/bars/)
function barsFile(file) {
    return JSON.parse(readFileSync(new URL(`../../static/data/bars/${file}`, import.meta.url), 'utf-8'));
}


// The voicing page's fetched files - the glockenspiel's
const barsResources = {
    'data/bars/glockenspiel.json': barsFile('glockenspiel.json'),
    'data/bars/glockenspiel-voicing.json': barsFile('glockenspiel-voicing.json')
};


// A song with a glockenspiel voice, whose notes are in the glockenspiel's range - and one that's out of it
function glockenspielSong(title) {
    const song = testSong(title);
    song.voices.bells = {'instrument': 'glockenspiel', 'volume': 0.5};
    song.sections.verse.parts.bells = {'bars': [[[['C6']], [['E6']]]]};
    return song;
}


// Open the voicing page in a mock application - the songs' audio is rendered when the test feeds it
async function voicingApp(options = {}) {
    const album = testAlbum('Album', 'Out of range');
    album.songs.unshift(glockenspielSong('Bells'));
    const {app, window, document} = await mockApp({
        'albums': [album], 'hash': '#view=voicing', 'resources': barsResources, ...options
    });
    assert.equal(selectText(document, '.text'), 'Loading the voicing page…');
    await app.voicing;
    await settled();
    const {voicing} = app;
    const renders = [];
    voicing.renderSong = (song) => {
        const audio = new SongAudio(44100 * 10, 44100);
        renders.push({song, audio});
        return audio;
    };
    return {app, window, document, voicing, renders};
}


// Change an element's value, and send its event
function change(document, id, value, eventType = 'change') {
    const element = document.getElementById(id);
    if (element.type === 'checkbox') {
        element.checked = value;
    } else {
        element.value = value;
    }
    element.dispatchEvent(new document.defaultView.Event(eventType));
}


// Click a button of the document, by its text
function click(document, text) {
    const [button] = [...document.querySelectorAll('button')].filter((element) => element.textContent === text);
    button.click();
}


test('voicingInstruments', () => {
    // The voiced instruments' seeds are their modules'
    assert.deepEqual(voicingInstruments.map(({name}) => name), ['glockenspielModel', 'celestaModel']);
    assert.deepEqual(voicingInstruments.map(({seed}) => ({seed})), [glockenspielModel.settings, celestaModel.settings]);
    assert.deepEqual(voicingDynamics, [['pp', 0.2], ['mf', 0.4], ['ff', 0.8]]);
});


test('voicingSlider', () => {
    // A control's slider - by its logarithm, if it's a "log" control - and its value, rounded to its step
    const [ring, ringOctave] = barsControls;
    assert.equal(voicingSlider(ring, 0.2), 0);
    assert.equal(voicingSlider(ring, 60), 1000);
    assert.equal(voicingSlider(ring, 100), 1000);
    assert.equal(voicingSlider(ring, Math.sqrt(0.2 * 60)), 500);
    assert.equal(voicingValue(ring, 500), 3.5);
    assert.equal(voicingValue(ring, 1000), 60);
    assert.equal(voicingSlider(ringOctave, 0.85), 500);
    assert.equal(voicingSlider(ringOctave, 0), 0);
    assert.equal(voicingValue(ringOctave, 500), 0.85);
    assert.equal(voicingValue(ringOctave, 0), 0.2);
});


test('Voicing, the page', async () => {
    const {app, window, document, voicing} = await voicingApp();

    // It isn't one of the tabs - its instrument is the glockenspiel's model, set from its voicing
    assert.equal(selectText(document, 'h2.heading'), 'Voicing');
    assert.equal(document.querySelector('.tab-selected'), null);
    assert.equal(voicing.instrument.name, 'glockenspielModel');
    assert.deepEqual(instrumentGet('glockenspielModel').data, glockenspielModel.data);
    assert.equal(document.querySelectorAll('.voicing-control').length, 8);
    assert.equal(document.querySelectorAll('.voicing-note').length, 30);
    assert.equal(selectText(document, 'p.sounds-about'),
        "The fundamental rings 21.5 s at G5, 7.5 s at Bb6, 2.8 s at C8 (at mf, as it's heard). The contact at mf is 0.17 ms at Bb6.");

    // A slider that moves shows its value - its control is set when it's let go
    change(document, 'plunk-voicing-ring', '0', 'input');
    assert.equal(selectText(document, '#plunk-voicing-ring-value'), '0.2 s');
    assert.equal(voicing.voicing.ring, 7.5);
    change(document, 'plunk-voicing-ring', '0');
    assert.equal(voicing.voicing.ring, 0.2);
    assert.equal(selectText(document, '#plunk-voicing-ring-value'), '0.2 s');
    assert.deepEqual(instrumentGet('glockenspielModel').data, barsData(barsResources['data/bars/glockenspiel.json'], voicing.voicing).data);

    // Export the voicing - its file
    click(document, 'Export voicing');
    assert.deepEqual(window.downloaded.map(([name]) => name), ['glockenspiel-voicing.json']);
    assert.deepEqual(JSON.parse(window.blobs.at(-1).parts[0]), {...barsResources['data/bars/glockenspiel-voicing.json'], 'ring': 0.2});

    // Reset it to the file's
    click(document, 'Reset to the file');
    assert.equal(voicing.voicing.ring, 7.5);
    assert.deepEqual(instrumentGet('glockenspielModel').data, glockenspielModel.data);

    // Choose the dynamic, and play notes - at the dynamic's volume, in the output's main node
    change(document, 'plunk-voicing-dynamic', '2');
    assert.equal(voicing.dynamic, 2);
    click(document, 'G5');
    assert.deepEqual([...app.output.holds], ['voicing-notes']);
    await settled();
    const {context} = app.output;
    assert.deepEqual(context.tones.length > 0, true);
    assert.deepEqual(window.timeouts.at(-1)[1], 1000 * (2 + synthTail));
    const {synth} = voicing;
    assert.equal(context.gains.some((gain) => gain.connections.includes(app.output.main)), true);

    // Another test stops the notes that are playing, and the output is let go when its notes end
    click(document, 'Scale');
    assert.deepEqual(synth.output.gain.events.at(-1)[0], 'target');
    await settled();
    assert.equal(window.timeouts.at(-1)[1], 1000 * (8 * 0.3 + synthTail));
    window.timeouts.at(-2)[0]();
    assert.deepEqual([...app.output.holds], ['voicing-notes']);
    window.timeouts.at(-1)[0]();
    assert.deepEqual([...app.output.holds], []);
    click(document, 'Chord');
    await settled();
    assert.equal(window.timeouts.at(-1)[1], 1000 * (2 + synthTail));
    click(document, 'Walk the range');
    await settled();
    assert.equal(window.timeouts.at(-1)[1], 1000 * (15 * 0.3 + synthTail));

    // The measured side's notes
    click(document, 'Measured');
    assert.equal(voicing.side, 'measured');
    assert.equal(document.querySelector('.button-primary').textContent, 'Measured');
    click(document, 'C8');
    await settled();

    // Notes whose instrument can't be loaded don't play, and the output is let go - unless another test holds it
    voicing.instrument = {...voicing.instrument, 'measured': 'kazoo'};
    window.timeouts.at(-1)[0]();
    await voicing.playNotes('note', 79);
    assert.deepEqual([...app.output.holds], []);
    const failed = voicing.playNotes('note', 79);
    voicing.instrument = {...voicing.instrument, 'measured': 'glockenspiel'};
    const played = voicing.playNotes('note', 79);
    await Promise.all([failed, played]);
    assert.deepEqual([...app.output.holds], ['voicing-notes']);
    voicing.stop();
    window.timeouts.at(-1)[0]();
    assert.deepEqual([...app.output.holds], []);

    // The blind comparison - the sides are "A" and "B", in an order at random, until they're revealed
    window.Math = Math;
    const {random} = Math;
    Math.random = () => 0.7;
    change(document, 'plunk-voicing-blind', true);
    Math.random = random;
    assert.equal(voicing.blind, true);
    assert.deepEqual([...document.querySelectorAll('.row button')].slice(2, 5).map((button) => button.textContent), ['A', 'B', 'Reveal']);
    assert.equal(voicing.sideLabel('measured'), 'A');
    click(document, 'Reveal');
    assert.deepEqual([...document.querySelectorAll('.row button')].slice(2, 4).map((button) => button.textContent),
        ['A (measured)', 'B (modeled)']);
    click(document, 'B (modeled)');
    assert.equal(voicing.side, 'modeled');
    change(document, 'plunk-voicing-blind', false);
    assert.equal(voicing.blind, false);
    assert.deepEqual(
        [...document.querySelectorAll('.row button')].slice(2, 4).map((button) => button.textContent), ['Modeled', 'Measured']
    );
});


test('Voicing, a song', async () => {
    const {app, document, voicing, renders} = await voicingApp();

    // The songs are the library's and the originals' - none is chosen
    assert.deepEqual([...document.querySelectorAll('#plunk-voicing-song option')].map((option) => option.textContent), [
        'Choose a song', 'Bells - Album', 'Out of range - Album', 'One - Originals (Plunk Originals)', 'Two - Originals (Plunk Originals)'
    ]);
    assert.equal(document.getElementById('plunk-voicing-voice'), null);

    // Choose a song - its voice that plays the glockenspiel is chosen, and its notes are in range
    change(document, 'plunk-voicing-song', '0');
    assert.equal(voicing.voiceName, 'bells');
    assert.equal(document.getElementById('plunk-voicing-voice').value, 'bells');
    assert.equal(selectText(document, '.notice'), null);

    // Another voice - its notes are out of range, which is said
    change(document, 'plunk-voicing-voice', 'lead');
    assert.equal(voicing.voiceName, 'lead');
    assert.equal(selectText(document, '.notice'),
        "2 of the voice's notes are outside the glockenspielModel's range (G5 to C8) - they play, transposed from its nearest notes.");
    change(document, 'plunk-voicing-voice', 'bells');

    // Play it - the modeled side, the song with its voice's instrument renamed, in the output's music node
    app.player.play(app.library.songs[1].song);
    click(document, 'Play');
    assert.equal(app.player.status, 'paused');
    assert.deepEqual([...app.output.holds], ['voicing']);
    assert.equal(renders.length, 1);
    assert.equal(renders[0].song.voices.bells.instrument, 'glockenspielModel');
    assert.equal(renders[0].song.voices.lead.instrument, 'electricPiano');
    assert.equal(voicing.time, 0);
    assert.equal(document.querySelector('button.button-small:not(.voicing-note)')?.textContent !== undefined, true);
    renders[0].audio.add([new Float32Array(44100 * 4), new Float32Array(44100 * 4)]);
    await settled();
    const {playback} = voicing;
    assert.equal(playback.audio, renders[0].audio);

    // Switch to the measured side - it plays on until the measured audio is rendered past its time
    app.output.context.currentTime += 1;
    click(document, 'Measured');
    assert.equal(renders.length, 2);
    assert.equal(renders[1].song.voices.bells.instrument, 'glockenspiel');
    assert.equal(voicing.playback, playback);
    renders[1].audio.add([new Float32Array(44100), new Float32Array(44100)]);
    assert.equal(voicing.playback, playback);
    renders[1].audio.add([new Float32Array(44100 * 2), new Float32Array(44100 * 2)]);
    assert.notEqual(voicing.playback, playback);
    assert.equal(voicing.playback.audio, renders[1].audio);
    assert.equal(voicing.pending, null);

    // Back to the modeled side - its audio is rendered, so it switches at once
    click(document, 'Modeled');
    assert.equal(voicing.playback.audio, renders[0].audio);
    assert.equal(renders.length, 2);

    // A control's change renders the modeled side again - it switches to it when it's rendered
    const before = voicing.playback;
    change(document, 'plunk-voicing-noise', '600');
    assert.equal(renders.length, 3);
    assert.equal(renders[0].audio.error, null);
    assert.equal(voicing.playback, before);
    renders[2].audio.end();
    assert.equal(voicing.playback.audio, renders[2].audio);
    assert.notEqual(renders[0].audio.error, null);

    // A change while the switch waits - the wait is for the new audio
    change(document, 'plunk-voicing-noise', '500');
    assert.notEqual(voicing.pending, null);
    change(document, 'plunk-voicing-noise', '400');
    assert.equal(renders.length, 5);
    renders[4].audio.end();
    assert.equal(voicing.playback.audio, renders[4].audio);

    // Stop it, and play it again - and stop it while a switch waits
    click(document, 'Stop');
    assert.equal(voicing.playback, null);
    assert.deepEqual([...app.output.holds], []);
    assert.equal(voicing.time, null);
    voicing.setSide('measured');
    click(document, 'Play');
    change(document, 'plunk-voicing-noise', '300');
    click(document, 'Modeled');
    assert.notEqual(voicing.pending, null);
    click(document, 'Stop');
    assert.equal(voicing.pending, null);

    // The song ends - the page shows it's stopped
    click(document, 'Play');
    voicing.playback.onEnded(null);
    assert.equal(voicing.playback, null);
    assert.notEqual(document.querySelector('.button-primary'), null);

    // Another song, and none
    change(document, 'plunk-voicing-song', '1');
    assert.equal(voicing.voiceName, 'lead');
    assert.match(selectText(document, '.notice'), /^2 of the voice's notes/);
    change(document, 'plunk-voicing-song', '');
    assert.equal(voicing.ixSong, null);
    assert.equal(document.getElementById('plunk-voicing-voice'), null);

    // A song without voices - only drums - isn't one of the songs
    const song = {...app.library.songs[0].song, 'voices': {}};
    voicing.app = {'library': {'songs': [{song, 'album': {'title': 'Album'}}]}, 'originals': []};
    assert.deepEqual(voicing.songs, []);
    voicing.app = app;
});


test('Voicing, the instrument', async () => {
    // Another instrument - its files can't be fetched
    const {app, document, voicing} = await voicingApp();
    change(document, 'plunk-voicing-song', '0');
    change(document, 'plunk-voicing-instrument', 'celestaModel');
    await settled();
    await settled();
    assert.equal(voicing.instrument.name, 'celestaModel');
    assert.equal(voicing.structure, null);
    assert.equal(voicing.voiceName, 'lead');
    assert.equal(selectText(document, '.notice'),
        "The celestaModel's structure and voicing (data/bars/celesta.json and celesta-voicing.json) can't be fetched.");

    // Back to the glockenspiel
    change(document, 'plunk-voicing-instrument', 'glockenspielModel');
    await settled();
    await settled();
    assert.equal(voicing.voiceName, 'bells');
    assert.equal(document.querySelectorAll('.voicing-control').length, 8);

    // The page is the application's, once it's imported
    await setHash(app.window, '#view=sounds');
    await setHash(app.window, '#view=voicing');
    assert.equal(app.voicing, voicing);
    assert.equal(new Voicing(app).structure, null);
});


test('Voicing, the rendering', async () => {
    // The page renders a song's audio as the player does - a real rendering of the song's modeled voice
    const {app} = await voicingApp();
    const real = new Voicing(app);
    await real.open('glockenspielModel');
    real.chooseSong(0);
    const audio = real.sideAudio('modeled');
    assert.equal(audio instanceof SongAudio, true);
});


test('Voicing, the celesta', async () => {
    // The celesta's model has the resonator's controls, too
    const {document, voicing} = await voicingApp({'resources': {
        ...barsResources,
        'data/bars/celesta.json': barsFile('celesta.json'),
        'data/bars/celesta-voicing.json': barsFile('celesta-voicing.json')
    }});
    change(document, 'plunk-voicing-instrument', 'celestaModel');
    await settled();
    await settled();
    assert.equal(voicing.instrument.name, 'celestaModel');
    assert.equal(document.querySelectorAll('.voicing-control').length, 10);
    assert.deepEqual(instrumentGet('celestaModel').data, celestaModel.data);
    assert.equal(document.querySelectorAll('.voicing-note').length, 61);
});
