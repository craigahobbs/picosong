// Licensed under the MIT License
// https://github.com/craigahobbs/plunk/blob/main/LICENSE

import {Sounds, soundsElements, soundsInstrument, soundsNotes, soundsTests, storageInstrument} from '../../static/app/sounds.js';
import {elementsText, findElements} from './util.js';
import {instruments, instrumentsByName} from '../../lib/music.js';
import {MockAudioContext} from '../lib/audioMock.js';
import {Output} from '../../static/app/output.js';
import {strict as assert} from 'node:assert';
import {mockWindow} from './windowMock.js';
import {synthTail} from '../../lib/synth.js';
import test from 'node:test';


test('soundsTests', () => {
    assert.equal(storageInstrument, 'plunk.instrument');
    assert.equal(soundsInstrument, 'acousticGuitar');
    assert.deepEqual(soundsTests(instrumentsByName.piano), ['note', 'scale', 'chord', 'picking']);
    assert.deepEqual(soundsTests(instrumentsByName.acousticGuitar), ['note', 'scale', 'chord', 'strum', 'strumming', 'picking']);
    assert.deepEqual(soundsTests(instrumentsByName.overdriveGuitar), ['note', 'scale', 'chord', 'strum', 'strumming', 'picking', 'chug']);
    assert.deepEqual(soundsTests(instrumentsByName.bass), ['note', 'scale', 'walk']);
    assert.deepEqual(soundsTests(instrumentsByName.marimba), ['note', 'scale', 'picking']);
    assert.deepEqual(soundsTests(instrumentsByName.flute), ['note', 'scale', 'chord', 'melody']);
});


test('soundsNotes', () => {
    // The tests' notes - an acoustic guitar's lowest note is D2 (38), so its chords' root is G2 (43)
    const guitar = instrumentsByName.acousticGuitar;
    assert.deepEqual(soundsNotes(guitar, 'note'), [[0, 55, 2000, 1]]);
    assert.deepEqual(
        soundsNotes(guitar, 'scale'), [0, 2, 4, 5, 7, 9, 11, 12].map((semitones, ixNote) => [280 * ixNote, 55 + semitones, 260, 1])
    );
    assert.deepEqual(soundsNotes(guitar, 'chord'), [43, 50, 55, 59, 62, 67].map((noteNumber) => [0, noteNumber, 2000, 0.41]));
    assert.deepEqual(
        soundsNotes(guitar, 'strum'), [43, 50, 55, 59, 62, 67].map((noteNumber, ixNote) => [16 * ixNote, noteNumber, 2000, 0.41])
    );

    // Strumming - two bars each of three chords, of six strokes: a downstroke's six notes, and an upstroke's four
    const strumming = soundsNotes(guitar, 'strumming');
    assert.equal(strumming.length, 3 * 2 * (3 * 6 + 3 * 4));
    assert.deepEqual(strumming.slice(0, 7), [
        [0, 43, 560, 0.41], [16, 50, 560, 0.41], [32, 55, 560, 0.41], [48, 59, 560, 0.41], [64, 62, 560, 0.41], [80, 67, 560, 0.41],
        [560, 43, 560, 0.41]
    ]);
    assert.deepEqual(strumming.slice(12, 16), [[840, 67, 560, 0.35], [856, 62, 560, 0.35], [872, 59, 560, 0.35], [888, 55, 560, 0.35]]);
    assert.deepEqual(strumming.at(-1), [(5 * 8 + 7) * 280 + 48, 43 + 7 + 12, 560, 0.35]);

    // Fingerpicking, a chug, a walking line, and a melody
    const pickingNotes = soundsNotes(guitar, 'picking');
    assert.equal(pickingNotes.length, 32);
    assert.deepEqual(pickingNotes.slice(0, 3), [[0, 43, 1120, 1], [280, 59, 1120, 1], [560, 55, 1120, 1]]);
    const chug = soundsNotes(instrumentsByName.overdriveGuitar, 'chug');
    assert.equal(chug.length, 18);
    assert.deepEqual(chug.slice(0, 2), [[0, 43, 180, 0.71], [0, 50, 180, 0.71]]);
    assert.deepEqual(chug.slice(-2), [[2240, 43, 2000, 0.71], [2240, 50, 2000, 0.71]]);
    const walk = soundsNotes(instrumentsByName.bass, 'walk');
    assert.equal(walk.length, 9);
    const [[, walkRoot]] = walk;
    assert.deepEqual([walk[0], walk[1], walk.at(-1)], [[0, walkRoot, 520, 1], [560, walkRoot + 4, 520, 1], [4480, walkRoot, 1500, 1]]);
    assert.deepEqual(soundsNotes(instrumentsByName.flute, 'melody'), [
        [0, 77, 1120, 1], [1120, 79, 560, 1], [1680, 81, 1680, 1], [3360, 84, 1120, 1], [4480, 81, 2240, 1]
    ]);

    // An instrument whose range is narrow - its chords' root is its lowest note
    assert.deepEqual(soundsNotes({'low': 'C4', 'high': 'C5'}, 'note'), [[0, 72, 2000, 1]]);

    // Every instrument's tests have notes
    for (const instrument of instruments) {
        for (const testName of soundsTests(instrument)) {
            assert.equal(soundsNotes(instrument, testName).length > 0, true, `${instrument.name} ${testName}`);
        }
    }
});


test('Sounds', async () => {
    // The sounds play in the application's audio output
    const window = mockWindow();
    window.AudioContext = MockAudioContext;
    const output = new Output(window);
    const sounds = new Sounds(window, output);
    sounds.stop();
    assert.equal(output.context, null);

    // Play a test - the output starts at the click, and is held while the instrument's data is loaded, and while its
    // notes play, a little after now
    const played = sounds.playTest('piano', 'scale');
    const {context} = output;
    assert.deepEqual(context.calls, ['resume']);
    assert.deepEqual([...output.holds], ['sounds']);
    assert.equal(sounds.synth, null);
    assert.deepEqual(window.timeouts, []);
    await played;
    const starts = [...new Set(context.tones.map((tone) => Math.round(tone.start * 1000)))].sort((time1, time2) => time1 - time2);
    assert.deepEqual(starts, [50, 330, 610, 890, 1170, 1450, 1730, 2010]);
    assert.equal(context.gains.some((gain) => gain.connections.includes(output.main)), true);
    const scaleMs = Math.max(...soundsNotes(instrumentsByName.piano, 'scale').map(([startMs, , heldMs]) => startMs + heldMs));
    assert.equal(scaleMs, 2220);
    assert.deepEqual(window.timeouts.map(([, ms]) => ms), [1000 * (scaleMs / 1000 + synthTail)]);

    // Play a drum sound - the sounds that are playing stop, so that it's heard alone. The output is let go when the
    // last sound ends.
    const synthOutput = sounds.synth.output;
    context.currentTime = 3;
    context.tones.length = 0;
    const drummed = sounds.playDrum('kick');
    assert.deepEqual(synthOutput.gain.events.at(-1), ['target', 0, 3, 0.01]);
    assert.equal(sounds.synth, null);
    await drummed;
    assert.notEqual(sounds.synth.output, synthOutput);
    assert.equal(context.tones.length > 0, true);
    assert.equal(context.tones.every((tone) => tone.start >= 3.05), true);
    assert.equal(window.timeouts[1][1], 1000 * synthTail);
    window.timeouts[0][0]();
    assert.deepEqual([...output.holds], ['sounds']);
    window.timeouts[1][0]();
    assert.deepEqual([...output.holds], []);
    sounds.stop();
    assert.equal(sounds.synth, null);

    // A test that's started while another's data is loaded - only it plays, and the output is held for it
    context.tones.length = 0;
    const first = sounds.playTest('piano', 'scale');
    const second = sounds.playDrum('kick');
    await Promise.all([first, second]);
    assert.equal(context.tones.length > 0, true);
    assert.equal(context.tones.length < 8, true);
    assert.equal(window.timeouts.length, 3);
    assert.deepEqual([...output.holds], ['sounds']);
    window.timeouts[2][0]();
    assert.deepEqual([...output.holds], []);

    // Sounds whose data can't be loaded don't play, and the output is let go - unless another test holds it
    assert.equal(await sounds.start(1, ['kazoo'], []), null);
    assert.deepEqual([...output.holds], []);
    assert.equal(window.timeouts.length, 3);
    const failed = sounds.start(1, ['kazoo'], []);
    const third = sounds.playDrum('kick');
    assert.equal(await failed, null);
    assert.deepEqual([...output.holds], ['sounds']);
    await third;
    assert.equal(window.timeouts.length, 4);
});


test('soundsElements', () => {
    const calls = [];
    const app = {
        'soundsInstrument': 'overdriveGuitar',
        'onInstrument': (instrument) => calls.push(['onInstrument', instrument]),
        'onSoundsTest': (testName) => calls.push(['onSoundsTest', testName]),
        'onSoundsDrum': (drumName) => calls.push(['onSoundsDrum', drumName])
    };
    const elements = soundsElements(app);
    const text = elementsText(elements);
    assert.equal(text.startsWith('Sound checkHear one instrument at a time. Each test says what it should sound like.Instrument'), true);
    assert.equal(text.includes(
        'overdriveGuitar is a crunchy overdriven guitar - rock power chords, riffs, and singing leads. It plays from D2 to E6, and its ' +
        'notes sound for as long as they are held.'
    ), true);

    // The instruments - the sound check's instrument is selected
    const [select] = findElements(elements, 'id', 'plunk-instrument');
    assert.equal(select.elem.length, 66);
    assert.deepEqual(
        select.elem[0], {'html': 'option', 'attr': {'value': 'piano', 'selected': null}, 'elem': {'text': 'piano - Keyboards'}}
    );
    assert.deepEqual(select.elem.filter((option) => option.attr.selected === '').map((option) => option.attr.value), ['overdriveGuitar']);
    select.on.change({'target': {'value': 'flute'}});

    // The instrument's tests, and the drums
    const tests = findElements(elements, 'class', 'button sounds-button');
    assert.deepEqual(tests.map((button) => button.elem.text), [
        'One note', 'Scale', 'Chord, together', 'Chord, strummed', 'Strumming', 'Fingerpicking', 'Chug'
    ]);
    tests[6].on.click();
    const drumButtons = findElements(elements, 'class', 'button button-small');
    assert.equal(drumButtons.length, 26);
    assert.equal(drumButtons[0].elem.text, 'kick');
    drumButtons[1].on.click();
    assert.deepEqual(calls, [['onInstrument', 'flute'], ['onSoundsTest', 'chug'], ['onSoundsDrum', 'kick808']]);

    // An instrument whose notes fade
    assert.equal(elementsText(soundsElements({'soundsInstrument': 'piano'})).includes('and its notes fade as they are held.'), true);
});
