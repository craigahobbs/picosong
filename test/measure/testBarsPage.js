// Licensed under the MIT License
// https://github.com/craigahobbs/picosong/blob/main/LICENSE

// The voicing page (measure/bars/page/) - its voicings set the modeled instruments' sound

import {MockAudioContext, mockStreamWindow} from '../audioMock.js';
import {Voicing, voicingDynamics, voicingInstruments, voicingSlider, voicingValue} from '../../measure/bars/page/voicing.js';
import {barsControls, barsData} from '../../measure/bars/voiced.js';
import {buttonElements, renderElements} from '../../measure/bars/page/elements.js';
import {hostApp, voicingHost} from '../../measure/bars/page/host.js';
import {SongAudio} from '../../lib/play.js';
import {strict as assert} from 'node:assert';
import {celestaModel} from '../../lib/instruments/celestaModel.js';
import {glockenspielModel} from '../../lib/instruments/glockenspielModel.js';
import {instrumentGet} from '../../lib/instruments/index.js';
import {mockDocument} from './documentMock.js';
import {readFileSync} from 'node:fs';
import {renderLength} from '../../lib/render.js';
import {synthTail} from '../../lib/synth.js';
import test from 'node:test';
import {testSong} from '../util.js';


// A song with a glockenspiel voice, whose notes are in the glockenspiel's range - and one that's out of it
function glockenspielSong(title) {
    const song = testSong(title);
    song.voices.bells = {'instrument': 'glockenspiel', 'volume': 0.5};
    song.sections.verse.parts.bells = {'bars': [[[['C6']], [['E6']]]]};
    return song;
}


// Open the voicing page with a mock host - its fetched files are the repository's, but for those that are "missing", and
// its songs' audio is rendered when the test feeds it
async function voicingPage(missing = []) {
    const document = mockDocument();
    const context = new MockAudioContext(44100);
    const holds = new Set();
    const timeouts = [];
    const downloads = [];
    const app = {
        'window': {
            ...mockStreamWindow([1000, 2000]), document,
            'Blob': class {
                constructor(parts, options) {
                    Object.assign(this, {parts, options});
                }
            },
            'setTimeout': (callback, milliseconds) => timeouts.push([callback, milliseconds])
        },
        'output': {
            context, 'main': context.createGain(), 'music': context.createGain(),
            'hold': (name) => holds.add(name),
            'release': (name) => holds.delete(name)
        },
        'songs': [glockenspielSong('Bells'), testSong('Out of range'), {...testSong('Drums'), 'voices': {}}],
        'fetchJSON': (url) => Promise.resolve(
            missing.some((name) => url.endsWith(name)) ? null : JSON.parse(readFileSync(new URL(url), 'utf-8'))
        ),
        'download': (name, blob) => downloads.push([name, blob])
    };
    const voicing = new Voicing(app);
    app.render = () => renderElements(document.page, voicing.elements());
    const renders = [];
    voicing.renderSong = (song) => {
        const audio = new SongAudio(44100 * 10, 44100);
        renders.push({song, audio});
        return audio;
    };
    await voicing.open(voicing.instrument.name);
    app.render();
    return {app, document, voicing, renders, holds, timeouts, downloads, context};
}


// Change an element's value, and call its event's handler
function change(document, id, value, eventType = 'change') {
    const target = typeof value === 'boolean' ? {'checked': value} : {value};
    return document.getElementById(id).listeners[eventType]({target});
}


// Click a button of the document, by its text
function click(document, text) {
    return document.byTag('button').find((button) => button.textContent === text).listeners.click();
}


// The texts of the "Listen" row's buttons - the sides', and "Reveal", if it's there
const sideTexts = (document) => {
    const texts = document.byTag('button').map((button) => button.textContent);
    return texts.slice(texts.indexOf('Reset to the file') + 1, texts.indexOf('Walk the range'));
};


// Samples of a block, of each channel, by their length in seconds
const block = (seconds) => [new Float32Array(44100 * seconds), new Float32Array(44100 * seconds)];


test('renderElements', () => {
    // The element models replace the element's children - an attribute that's null isn't set, and null renders nothing
    const {page} = mockDocument();
    const clicks = [];
    page.append('Old');
    renderElements(page, [
        {'html': 'h1', 'attr': {'class': 'title', 'hidden': null}, 'elem': {'text': 'Title'}},
        null,
        [{'html': 'p', 'elem': [{'text': 'One '}, {'html': 'b', 'elem': {'text': 'two'}}, null]}],
        buttonElements('Play', 'button', () => clicks.push('Play'))
    ]);
    assert.deepEqual(page.elements.map(({tagName, attributes, textContent}) => [tagName, attributes, textContent]), [
        ['h1', {'class': 'title'}, 'Title'],
        ['p', {}, 'One two'],
        ['b', {}, 'two'],
        ['button', {'type': 'button', 'class': 'button'}, 'Play']
    ]);
    page.elements.at(-1).listeners.click();
    assert.deepEqual(clicks, ['Play']);
    renderElements(page, null);
    assert.equal(page.textContent, '');
});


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


test('Voicing, the controls', async () => {
    // The page's first instrument is the glockenspiel's model, set from its voicing's file
    const {app, document, voicing, downloads} = await voicingPage();
    const structure = await app.fetchJSON(new URL('../../measure/bars/data/glockenspiel.json', import.meta.url));
    const fileVoicing = await app.fetchJSON(new URL('../../measure/bars/data/glockenspiel-voicing.json', import.meta.url));
    assert.deepEqual(voicing.voicing, fileVoicing);
    assert.deepEqual(instrumentGet('glockenspielModel').data, glockenspielModel.data);
    assert.equal(document.byClass('voicing-control').length, 8);
    assert.equal(document.byClass('voicing-note').length, 30);
    assert.equal(document.byClass('sounds-about').at(-1).textContent,
        "The fundamental rings 21.5 s at G5, 7.5 s at Bb6, 2.8 s at C8 (at mf, as it's heard). The contact at mf is 0.17 ms at Bb6.");

    // A slider that moves shows its value - its control is set, and the instrument's data, when it's let go
    change(document, 'plunk-voicing-ring', '0', 'input');
    assert.equal(document.getElementById('plunk-voicing-ring-value').textContent, '0.2 s');
    assert.equal(voicing.voicing.ring, 7.5);
    change(document, 'plunk-voicing-ring', '0');
    assert.equal(document.getElementById('plunk-voicing-ring-value').textContent, '0.2 s');
    assert.equal(document.getElementById('plunk-voicing-ring').attributes.value, '0');
    assert.deepEqual(voicing.voicing, {...fileVoicing, 'ring': 0.2});
    assert.deepEqual(instrumentGet('glockenspielModel').data, barsData(structure, {...fileVoicing, 'ring': 0.2}).data);
    assert.notDeepEqual(instrumentGet('glockenspielModel').data, glockenspielModel.data);

    // Export the voicing - its file's text
    click(document, 'Export voicing');
    const [[name, blob]] = downloads;
    assert.equal(name, 'glockenspiel-voicing.json');
    assert.deepEqual(blob.options, {'type': 'application/json'});
    assert.deepEqual(blob.parts, [`${JSON.stringify({...fileVoicing, 'ring': 0.2}, null, 4)}\n`]);

    // Reset it to the file's
    click(document, 'Reset to the file');
    assert.deepEqual(voicing.voicing, fileVoicing);
    assert.deepEqual(instrumentGet('glockenspielModel').data, glockenspielModel.data);
});


test('Voicing, the notes', async () => {
    const {document, voicing, holds, timeouts, context} = await voicingPage();

    // The context's notes that are started - their times after the first's
    const noteTimes = () => {
        const times = context.sources.filter((source) => source.buffer.length > 1000).map((source) => source.startTime);
        context.sources.length = 0;
        return times.map((time) => Number((time - times[0]).toFixed(3)));
    };

    // A note, at the dynamic that's chosen - the output is held until it ends
    change(document, 'plunk-voicing-dynamic', '2');
    assert.equal(document.byTag('option').filter((option) => option.attributes.selected === '')[1].textContent, 'ff');
    const noteDone = click(document, 'G5');
    assert.deepEqual([...holds], ['voicing-notes']);
    await noteDone;
    const {synth} = voicing;
    assert.ok(noteTimes().includes(0));
    assert.equal(timeouts.at(-1)[1], 1000 * (2 + synthTail));

    // Other notes stop the notes that are playing, and the output is let go when the last notes end
    await click(document, 'Scale');
    assert.equal(synth.output.gain.events.at(-1)[0], 'target');
    assert.deepEqual([...new Set(noteTimes())], [0, 0.3, 0.6, 0.9, 1.2, 1.5, 1.8, 2.1]);
    assert.equal(timeouts.at(-1)[1], 1000 * (8 * 0.3 + synthTail));
    timeouts.at(-2)[0]();
    assert.deepEqual([...holds], ['voicing-notes']);
    timeouts.at(-1)[0]();
    assert.deepEqual([...holds], []);
    await click(document, 'Chord');
    assert.deepEqual([...new Set(noteTimes())], [0]);
    assert.equal(timeouts.at(-1)[1], 1000 * (2 + synthTail));
    await click(document, 'Walk the range');
    assert.equal(new Set(noteTimes()).size, 15);
    assert.equal(timeouts.at(-1)[1], 1000 * (15 * 0.3 + synthTail));

    // The measured side's notes are the measured instrument's
    click(document, 'Measured');
    assert.deepEqual(document.byClass('button-primary').map((button) => button.textContent), ['Measured']);
    await click(document, 'C8');
    const {buffer} = context.sources.at(-1);
    click(document, 'Modeled');
    await click(document, 'C8');
    assert.notDeepEqual(context.sources.at(-1).buffer.getChannelData(0), buffer.getChannelData(0));

    // Notes whose instrument can't be loaded don't play, and the output is let go - unless other notes hold it
    timeouts.at(-1)[0]();
    click(document, 'Measured');
    const {instrument} = voicing;
    voicing.instrument = {...instrument, 'measured': 'kazoo'};
    context.sources.length = 0;
    await voicing.playNotes('note', 79);
    assert.deepEqual([...holds], []);
    const failed = voicing.playNotes('note', 79);
    voicing.instrument = instrument;
    const played = voicing.playNotes('note', 79);
    await Promise.all([failed, played]);
    assert.deepEqual([...holds], ['voicing-notes']);
    assert.ok(noteTimes().includes(0));
});


test('Voicing, the blind comparison', async (context) => {
    // The sides are "A" and "B", in an order at random, until they're revealed
    const {document, voicing} = await voicingPage();
    assert.deepEqual(sideTexts(document), ['Modeled', 'Measured']);
    const random = context.mock.method(Math, 'random', () => 0.7);
    change(document, 'plunk-voicing-blind', true);
    assert.deepEqual(sideTexts(document), ['A', 'B', 'Reveal']);
    click(document, 'A');
    assert.equal(voicing.side, 'measured');
    click(document, 'Reveal');
    assert.deepEqual(sideTexts(document), ['A (measured)', 'B (modeled)']);
    random.mock.mockImplementation(() => 0.2);
    change(document, 'plunk-voicing-blind', true);
    click(document, 'Reveal');
    assert.deepEqual(sideTexts(document), ['A (modeled)', 'B (measured)']);
    change(document, 'plunk-voicing-blind', false);
    assert.deepEqual(sideTexts(document), ['Modeled', 'Measured']);
});


test('Voicing, a song', async () => {
    // The songs are the host's that have voices - none is chosen
    const {app, document, voicing, renders, holds} = await voicingPage();
    const songTexts = document.getElementById('plunk-voicing-song').children.map((option) => option.textContent);
    assert.deepEqual(songTexts, ['Choose a song', 'Bells', 'Out of range']);
    assert.equal(document.getElementById('plunk-voicing-voice'), null);

    // Choose a song - its voice that plays the glockenspiel is chosen, and its notes are in range
    change(document, 'plunk-voicing-song', '0');
    assert.equal(voicing.voiceName, 'bells');
    assert.deepEqual(document.byClass('notice'), []);

    // Another voice - its notes are out of range, which is said
    change(document, 'plunk-voicing-voice', 'lead');
    assert.equal(voicing.voiceName, 'lead');
    assert.deepEqual(document.byClass('notice').map((notice) => notice.textContent), [
        "2 of the voice's notes are outside the glockenspielModel's range (G5 to C8) - they play, transposed from its nearest notes."
    ]);
    change(document, 'plunk-voicing-voice', 'bells');

    // Play it - the modeled side, the song with its voice's instrument renamed, in the output's music node
    click(document, 'Play');
    assert.deepEqual([...holds], ['voicing']);
    assert.equal(renders.length, 1);
    assert.equal(renders[0].song.voices.bells.instrument, 'glockenspielModel');
    assert.equal(renders[0].song.voices.lead.instrument, 'electricPiano');
    renders[0].audio.add(block(4));
    const {playback} = voicing;
    assert.equal(playback.audio, renders[0].audio);
    assert.equal(playback.destination, app.output.music);

    // Switch to the measured side - the modeled side plays on until the measured audio is rendered past its time
    app.output.context.currentTime += 1;
    const {time} = playback;
    click(document, 'Measured');
    assert.equal(renders.length, 2);
    assert.equal(renders[1].song, app.songs[0]);
    renders[1].audio.add(block(0.5));
    assert.equal(voicing.playback, playback);
    renders[1].audio.add(block(2));
    assert.equal(voicing.playback.audio, renders[1].audio);
    assert.equal(voicing.playback.offset, time);
    assert.equal(playback.stopped, true);

    // Back to the modeled side - its audio is rendered, so it switches at once
    click(document, 'Modeled');
    assert.equal(voicing.playback.audio, renders[0].audio);
    assert.equal(renders.length, 2);

    // A control's change renders the modeled side again - it switches to it when it's rendered, and the old audio's
    // rendering is stopped
    change(document, 'plunk-voicing-noise', '600');
    assert.equal(renders.length, 3);
    assert.equal(voicing.playback.audio, renders[0].audio);
    assert.equal(renders[0].audio.error, null);
    renders[2].audio.end();
    assert.equal(voicing.playback.audio, renders[2].audio);
    assert.notEqual(renders[0].audio.error, null);

    // A change while the switch waits - the wait is for the new audio
    change(document, 'plunk-voicing-noise', '500');
    change(document, 'plunk-voicing-noise', '400');
    assert.equal(renders.length, 5);
    assert.notEqual(renders[3].audio.error, null);
    assert.equal(voicing.playback.audio, renders[2].audio);
    renders[4].audio.end();
    assert.equal(voicing.playback.audio, renders[4].audio);

    // Stop it - and while a switch waits, which is forgotten
    click(document, 'Stop');
    assert.equal(voicing.playback, null);
    assert.deepEqual([...holds], []);
    click(document, 'Measured');
    click(document, 'Play');
    change(document, 'plunk-voicing-noise', '300');
    click(document, 'Modeled');
    click(document, 'Stop');
    renders.at(-1).audio.add(block(4));
    assert.equal(voicing.playback, null);

    // The song ends - the page shows that it's stopped
    click(document, 'Play');
    assert.ok(document.byTag('button').some((button) => button.textContent === 'Stop'));
    voicing.playback.end(null);
    assert.equal(voicing.playback, null);
    assert.ok(document.byTag('button').some((button) => button.textContent === 'Play'));
});


test('Voicing, another song', async () => {
    // The rendering of a song that isn't chosen any more is stopped
    const {document, voicing, renders} = await voicingPage();
    change(document, 'plunk-voicing-song', '0');
    click(document, 'Play');
    change(document, 'plunk-voicing-song', '1');
    assert.notEqual(renders[0].audio.error, null);
    assert.equal(voicing.playback, null);
    assert.equal(voicing.voiceName, 'lead');
    assert.match(document.byClass('notice')[0].textContent, /^2 of the voice's notes/);
    click(document, 'Play');
    change(document, 'plunk-voicing-song', '');
    assert.notEqual(renders[1].audio.error, null);
    assert.equal(voicing.ixSong, null);
    assert.equal(document.getElementById('plunk-voicing-voice'), null);
});


test('Voicing, the rendering', async () => {
    // The page renders a song's audio as the library does - its blocks are added as they're rendered
    const {app} = await voicingPage();
    const voicing = new Voicing(app);
    await voicing.open('glockenspielModel');
    voicing.chooseSong(0);
    const audio = voicing.sideAudio('modeled');
    assert.equal(audio.length, renderLength(app.songs[0]));
    await new Promise((resolve) => {
        const unlisten = audio.listen(() => {
            if (audio.done) {
                unlisten();
                resolve();
            }
        });
    });
    assert.deepEqual(audio.blocks.slice(0, 2).map(({channels}) => channels.map((samples) => samples.length)), [[1000, 1000], [2000, 2000]]);
});


test('Voicing, the instrument', async () => {
    // The celesta's model has the resonator's controls, too - and the song's voice is chosen again, for it
    const {document, voicing} = await voicingPage();
    change(document, 'plunk-voicing-song', '0');
    await change(document, 'plunk-voicing-instrument', 'celestaModel');
    assert.equal(voicing.instrument.name, 'celestaModel');
    assert.equal(voicing.voiceName, 'lead');
    assert.equal(document.byClass('voicing-control').length, 10);
    assert.equal(document.byClass('voicing-note').length, 61);
    assert.deepEqual(instrumentGet('celestaModel').data, celestaModel.data);

    // An instrument that's opened while another's files are fetched is the one that's opened
    const glockenspielOpen = change(document, 'plunk-voicing-instrument', 'glockenspielModel');
    await Promise.all([change(document, 'plunk-voicing-instrument', 'celestaModel'), glockenspielOpen]);
    assert.equal(voicing.instrument.name, 'celestaModel');
    assert.equal(voicing.voicing.instrument, 'celesta');
    assert.deepEqual(instrumentGet('celestaModel').data, celestaModel.data);
});


test('Voicing, files that can\'t be fetched', async () => {
    // The page says which files it hasn't - and opens an instrument that it has
    for (const missing of ['celesta.json', 'celesta-voicing.json']) {
        const {document, voicing} = await voicingPage([missing]);
        await change(document, 'plunk-voicing-instrument', 'celestaModel');
        assert.equal(voicing.structure, null);
        assert.equal(voicing.voicing, null);
        assert.equal(document.byClass('notice')[0].textContent,
            "The celestaModel's structure and voicing (measure/bars/data/celesta.json and celesta-voicing.json) can't be fetched.");
        await change(document, 'plunk-voicing-instrument', 'glockenspielModel');
        assert.equal(document.byClass('voicing-control').length, 8);
    }
});


test('hostApp', async () => {
    const document = mockDocument();
    const calls = [];
    document.createElement = () => ({'click'() { calls.push([this.href, this.download]); }});
    const window = {
        document, 'AudioContext': MockAudioContext,
        'fetch': (url) => (url === 'offline' ? Promise.reject(new Error('offline')) : Promise.resolve(new Response(
            '{"a": 1}', {'status': url === 'missing' ? 404 : 200}
        ))),
        'URL': {'createObjectURL': (blob) => `blob:${blob}`, 'revokeObjectURL': (url) => calls.push(['revoked', url])},
        'setTimeout': (callback) => callback()
    };
    const {songs, output, fetchJSON, download} = hostApp(window, ['a song']);
    assert.deepEqual(songs, ['a song']);

    // A file that can't be fetched is null
    assert.deepEqual(await fetchJSON('file.json'), {'a': 1});
    assert.equal(await fetchJSON('missing'), null);
    assert.equal(await fetchJSON('offline'), null);

    download('voicing.json', 'the text');
    assert.deepEqual(calls, [['blob:the text', 'voicing.json'], ['revoked', 'blob:the text']]);

    // The audio output's context is made at the first sound, and it's suspended when nothing holds it
    output.release('notes');
    assert.equal(output.context, null);
    output.hold('notes');
    const {context} = output;
    const states = [];
    context.resume = () => states.push('resumed');
    context.suspend = () => states.push('suspended');
    output.hold('song');
    assert.equal(output.context, context);
    assert.equal(output.main, context.destination);
    assert.equal(output.music, context.destination);
    output.release('notes');
    assert.deepEqual(states, ['resumed']);
    output.release('song');
    assert.deepEqual(states, ['resumed', 'suspended']);
});


test('voicingHost', async () => {
    const document = mockDocument();
    const page = document.createElement('div');
    page.setAttribute('id', 'page');
    document.page.append(page);
    await voicingHost({document, 'fetch': (url) => Promise.resolve(new Response(readFileSync(new URL(url))))});
    assert(page.textContent.includes('Midnight Porch Blues'));
});
