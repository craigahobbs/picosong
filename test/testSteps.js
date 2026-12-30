// Licensed under the MIT License
// https://github.com/craigahobbs/picosong/blob/main/LICENSE

import {beatChord, partBars, patternNotes, songPans, songPlayedAs, songSeconds, songSteps, stepMs} from '../lib/steps.js';
import {originals, testSong} from './util.js';
import {strict as assert} from 'node:assert';
import {createHash} from 'node:crypto';
import {readFileSync} from 'node:fs';
import test from 'node:test';


// The built-in album, and the hashes of its songs' steps as MusicJukebox plays them
const originalsSteps = JSON.parse(readFileSync(new URL('data/originalsSteps.json', import.meta.url), 'utf-8'));


// Get a song's steps as arrays - each event's sound, volume, instrument, steps, and offset
function stepArrays(steps) {
    const round = (value) => Math.round(value * 1000000) / 1000000;
    return steps.map((events) => events.map(
        (event) => [event.sound, round(event.volume), event.instrument, event.steps, round(event.offset)]
    ));
}


test('songSteps, the built-in songs play as MusicJukebox plays them', () => {
    assert.equal(originals.songs.length, 8);
    for (const song of originals.songs) {
        const steps = stepArrays(songSteps(song));
        const expected = originalsSteps[song.title];
        assert.equal(steps.length, expected.steps, song.title);
        assert.equal(createHash('sha256').update(JSON.stringify(steps)).digest('hex'), expected.sha256, song.title);
        assert.equal(songSeconds(song), steps.length * stepMs(song) / 1000, song.title);
    }
});


test('songSteps', () => {
    // A held note, over a kick and a hi-hat - a section that's played the same way again has the same steps
    const song = testSong('Song');
    song.form = [{'section': 'verse'}, {'section': 'verse', 'level': 'soft'}, {'section': 'verse'}, {'section': 'verse', 'rest': ['lead']}];
    const steps = songSteps(song);
    assert.equal(stepMs(song), 1000);
    assert.equal(songSeconds(song), 8);
    assert.deepEqual(stepArrays(steps), [
        [['C4', 0.5, 'electricPiano', 2, 0], ['drumKick', 0.75, null, 1, 0]],
        [['drumHihat', 0.5, null, 1, 0]],
        [['C4', 0.3, 'electricPiano', 2, 0], ['drumKick', 0.45, null, 1, 0]],
        [['drumHihat', 0.3, null, 1, 0]],
        [['C4', 0.5, 'electricPiano', 2, 0], ['drumKick', 0.75, null, 1, 0]],
        [['drumHihat', 0.5, null, 1, 0]],
        [['drumKick', 0.75, null, 1, 0]],
        [['drumHihat', 0.5, null, 1, 0]]
    ]);
    assert.equal(steps[0], steps[4]);
    assert.notEqual(steps[0], steps[2]);
});


test('songSteps, strummed chords and accents', () => {
    // A strummed instrument's chords are strummed - down on the beat, up and softer off it. A chord of two notes isn't.
    const song = testSong('Song');
    song.bpm = 120;
    song.stepsPerBeat = 4;
    song.voices = {'guitar': {'instrument': 'acousticGuitar', 'volume': 1}, 'keys': {'instrument': 'piano', 'volume': 1}};
    song.drums = {'drums': {'volume': 1}};
    song.sections.verse = {
        'chords': [[{'root': 'C', 'quality': 'major'}]],
        'parts': {
            'guitar': {'low': 'C3', 'bars': [[[['chord'], ['chord'], ['-', '-'], ['chord']], [['G3', 'C3'], ['-'], ['-'], []]]]},
            'keys': {'low': 'C4', 'bars': [[[['chord'], [], [], []], [[], [], [], []]]]}
        },
        'drums': {'drums': {'bars': [[[['hihat'], ['hihat'], ['hihat'], ['hihat', 'kick']], [[], [], [], []]]]}}
    };
    song.form = [{'section': 'verse'}];
    assert.deepEqual(stepArrays(songSteps(song)), [
        [['C3', 1, 'acousticGuitar', 1, 0], ['E3', 1, 'acousticGuitar', 1, 12], ['G3', 1, 'acousticGuitar', 1, 24],
            ['C4', 1, 'piano', 1, 0], ['E4', 1, 'piano', 1, 0], ['G4', 1, 'piano', 1, 0], ['drumHihat', 0.5, null, 1, 0]],
        [['G3', 0.85, 'acousticGuitar', 2, 0], ['E3', 0.85, 'acousticGuitar', 2, 12], ['C3', 0.85, 'acousticGuitar', 2, 24],
            ['drumHihat', 0.325, null, 1, 0]],
        [['drumHihat', 0.4, null, 1, 0]],
        [['G3', 0.85, 'acousticGuitar', 1, 0], ['E3', 0.85, 'acousticGuitar', 1, 12], ['C3', 0.85, 'acousticGuitar', 1, 24],
            ['drumHihat', 0.325, null, 1, 0], ['drumKick', 0.75, null, 1, 0]],
        [['G3', 1, 'acousticGuitar', 3, 0], ['C3', 1, 'acousticGuitar', 3, 0]],
        [],
        [],
        []
    ]);

    // Triplets - a triplet's last step is off the beat. A fast song's strum is quicker.
    song.bpm = 240;
    song.stepsPerBeat = 3;
    song.sections.verse.parts = {'guitar': {'low': 'C3', 'bars': [[[['chord'], ['chord'], ['chord']], [[], [], []]]]}};
    song.sections.verse.drums = {'drums': {'bars': [[[['ride'], ['ride'], ['ride']], [[], [], []]]]}};
    const offset = 60000 / (240 * 3) / 8;
    assert.deepEqual(stepArrays(songSteps(song)), [
        [['C3', 1, 'acousticGuitar', 1, 0], ['E3', 1, 'acousticGuitar', 1, offset], ['G3', 1, 'acousticGuitar', 1, 2 * offset],
            ['drumRide', 0.6, null, 1, 0]],
        [['C3', 1, 'acousticGuitar', 1, 0], ['E3', 1, 'acousticGuitar', 1, offset], ['G3', 1, 'acousticGuitar', 1, 2 * offset],
            ['drumRide', 0.39, null, 1, 0]],
        [['G3', 0.85, 'acousticGuitar', 1, 0], ['E3', 0.85, 'acousticGuitar', 1, offset], ['C3', 0.85, 'acousticGuitar', 1, 2 * offset],
            ['drumRide', 0.48, null, 1, 0]],
        [],
        [],
        []
    ].map((events) => events.map((event) => [event[0], event[1], event[2], event[3], Math.round(event[4] * 1000000) / 1000000])));
});


test('songSteps, notes over a hold', () => {
    // A hold that's joined with notes - the notes play over the notes that are held, and they ring on together
    const song = testSong('Song');
    song.beatsPerBar = 2;
    song.stepsPerBeat = 4;
    song.voices = {'harp': {'instrument': 'harp', 'volume': 1}};
    song.drums = {};
    song.sections.verse = {
        'chords': [[{'root': 'C', 'quality': 'major'}]],
        'parts': {'harp': {'low': 'C3', 'bars': [[[['root'], ['-', 'fifth'], ['octave', '-'], ['-']], [['-', 'E4'], ['D4'], ['-'], []]]]}},
        'drums': {}
    };
    song.form = [{'section': 'verse'}];
    const notes = () => songSteps(song).map((events) => events.map((event) => [event.sound, event.steps]));
    assert.deepEqual(notes(), [[['C3', 5]], [['G3', 4]], [['C4', 3]], [], [['E4', 1]], [['D4', 2]], [], []]);

    // A note that's played again while it's held starts again - and the others ring on
    song.sections.verse.parts.harp = {'bars': [[[['C3'], ['-', 'G3'], ['-', 'E4'], ['-', 'G3']], [['-', '-', 'C3'], ['-'], [], []]]]};
    assert.deepEqual(notes(), [[['C3', 4]], [['G3', 2]], [['E4', 4]], [['G3', 3]], [['C3', 2]], [], [], []]);
});


test('songPans', () => {
    // A song of one voice - it's in the middle
    const song = testSong('Song');
    assert.deepEqual(songPans(song), {'lead': 0});

    // The basses are in the middle, and the other voices are spread evenly, in their order - wider the more there are
    const round = (pans) => Object.fromEntries(Object.entries(pans).map(([name, pan]) => [name, Math.round(pan * 1000) / 1000]));
    song.voices = {
        'bass': {'instrument': 'uprightBass', 'volume': 1},
        'piano': {'instrument': 'piano', 'volume': 1},
        'sax': {'instrument': 'saxophone', 'volume': 1}
    };
    assert.deepEqual(round(songPans(song)), {'bass': 0, 'piano': -0.35, 'sax': 0.35});
    song.voices.vibes = {'instrument': 'vibraphone', 'volume': 1};
    assert.deepEqual(round(songPans(song)), {'bass': 0, 'piano': -0.45, 'sax': 0, 'vibes': 0.45});
    for (const name of ['a', 'b', 'c', 'd']) {
        song.voices[name] = {'instrument': 'flute', 'volume': 1};
    }
    const pans = songPans(song);
    assert.deepEqual([pans.piano, pans.d], [-0.6, 0.6]);

    // A song's events are its voices' places - and a drum's place in the drum kit
    const kit = testSong('Kit');
    kit.voices = {'guitar': {'instrument': 'guitar', 'volume': 1}, 'keys': {'instrument': 'organ', 'volume': 1}};
    kit.sections.verse.parts = {'guitar': {'bars': [[[['C4']], [['E4']]]]}, 'keys': {'bars': [[[['G4']], [[]]]]}};
    kit.form = [{'section': 'verse'}];
    assert.deepEqual(
        songSteps(kit).map((events) => events.map((event) => [event.sound, event.pan])),
        [[['C4', -0.35], ['G4', 0.35], ['drumKick', 0]], [['E4', -0.35], ['drumHihat', -0.3]]]
    );

    // A drum voice that has an instrument voice's name doesn't move it
    kit.drums = {'keys': kit.drums.drums};
    kit.sections.verse.drums = {'keys': kit.sections.verse.drums.drums};
    assert.deepEqual(
        songSteps(kit).map((events) => events.map((event) => [event.sound, event.pan])),
        [[['C4', -0.35], ['G4', 0.35], ['drumKick', 0]], [['E4', -0.35], ['drumHihat', -0.3]]]
    );
});


test('partBars', () => {
    // A part's bars repeat to fill its section - the section's first and last bars are the part's, if it has them
    const song = testSong('Song');
    const chord = (root, quality) => ({root, quality});
    song.sections.verse = {
        'chords': [[chord('C', 'major')], [chord('F', 'major'), chord('G', 'dominant7')], [], [chord('A', 'minor')], [chord('C', 'major')]],
        'parts': {
            'lead': {
                'low': 'E2',
                'bars': [[[['root']], [['fifth', 'E4']]], [[['chord']], [['-']]]],
                'first': [[['octave']], [[]]],
                'last': [[['bass', 'root']], [['-']]]
            }
        },
        'drums': {'drums': {'bars': [[[['kick']], [['snare']]]], 'last': [[['crash']], [[]]]}}
    };
    assert.deepEqual(partBars(song, 'verse', 'parts', 'lead'), [
        [[['C4']], [[]]],
        [[['F2', 'A2', 'C3']], [['-']]],
        [[[]], [['E4']]],
        [[['E2', 'A2', 'C3']], [['-']]],
        [[['C3']], [['-']]]
    ]);
    assert.deepEqual(partBars(song, 'verse', 'drums', 'drums'), [
        [[['kick']], [['snare']]],
        [[['kick']], [['snare']]],
        [[['kick']], [['snare']]],
        [[['kick']], [['snare']]],
        [[['crash']], [[]]]
    ]);

    // A note of a chord that's above the highest pitch isn't played
    song.sections.high = {
        'chords': [[chord('B', 'major')]],
        'parts': {'lead': {'low': 'B8', 'bars': [[[['root', 'octave']], [['fifth']]]]}},
        'drums': {}
    };
    assert.deepEqual(partBars(song, 'high', 'parts', 'lead'), [[[['B8']], [[]]]]);

    // A part that has no register plays no notes of a chord
    song.sections.verse.parts.lead = {'bars': [[[['root', 'E4']], [['chord']]]]};
    assert.deepEqual(partBars(song, 'verse', 'parts', 'lead')[0], [[['E4']], [[]]]);
});


test('beatChord', () => {
    const chords = ['C', 'F', 'G', 'A'].map((root) => ({root, 'quality': 'major'}));
    assert.equal(beatChord([], 0, 4), null);
    assert.deepEqual([0, 1, 2, 3].map((ixBeat) => beatChord(chords.slice(0, 1), ixBeat, 4).root), ['C', 'C', 'C', 'C']);
    assert.deepEqual([0, 1, 2, 3].map((ixBeat) => beatChord(chords.slice(0, 2), ixBeat, 4).root), ['C', 'C', 'F', 'F']);
    assert.deepEqual([0, 1, 2, 3].map((ixBeat) => beatChord(chords, ixBeat, 4).root), ['C', 'F', 'G', 'A']);
    assert.deepEqual([0, 1, 2].map((ixBeat) => beatChord(chords.slice(0, 3), ixBeat, 3).root), ['C', 'F', 'G']);
});


test('patternNotes', () => {
    const notes = (root, quality, low, note, bass) => patternNotes({root, quality, ...(bass ? {bass} : {})}, low, note);

    // The root is the first one at or above the low note, and the other notes are above the root
    assert.deepEqual(notes('C', 'major', 40, 'root'), [48]);
    assert.deepEqual(notes('E', 'major', 40, 'root'), [40]);
    assert.deepEqual(notes('Eb', 'major', 40, 'root'), [51]);
    assert.deepEqual(notes('C', 'major', 48, 'third'), [52]);
    assert.deepEqual(notes('C', 'minor', 48, 'third'), [51]);
    assert.deepEqual(notes('C', 'sus2', 48, 'third'), [50]);
    assert.deepEqual(notes('C', 'sus4', 48, 'third'), [53]);
    assert.deepEqual(notes('C', 'power', 48, 'third'), [55]);
    assert.deepEqual(notes('C', 'major', 48, 'fifth'), [55]);
    assert.deepEqual(notes('C', 'diminished', 48, 'fifth'), [54]);
    assert.deepEqual(notes('C', 'augmented', 48, 'fifth'), [56]);
    assert.deepEqual(notes('C', 'major', 48, 'sixth'), [57]);
    assert.deepEqual(notes('C', 'dominant7', 48, 'seventh'), [58]);
    assert.deepEqual(notes('C', 'major7', 48, 'seventh'), [59]);
    assert.deepEqual(notes('C', 'major6', 48, 'seventh'), [57]);
    assert.deepEqual(notes('C', 'major', 48, 'seventh'), [60]);
    assert.deepEqual(notes('C', 'major', 48, 'octave'), [60]);
    assert.deepEqual(notes('C', 'major', 48, 'bass'), [48]);
    assert.deepEqual(notes('D', 'major', 40, 'bass', 'F#'), [42]);

    // The notes of the chord are each the first one at or above the low note
    assert.deepEqual(notes('C', 'major', 48, 'chord'), [48, 52, 55]);
    assert.deepEqual(notes('G', 'dominant7', 48, 'chord'), [50, 53, 55, 59]);
    assert.deepEqual(notes('C', 'dominant9', 48, 'chord'), [48, 50, 52, 55, 58]);
    assert.deepEqual(notes('G', 'dominant7', 48, 'chord1'), [50]);
    assert.deepEqual(notes('G', 'dominant7', 48, 'chord4'), [59]);
    assert.deepEqual(notes('C', 'major', 48, 'chord3'), [55]);
    assert.deepEqual(notes('C', 'major', 48, 'chord4'), [60]);
    assert.deepEqual(notes('C', 'power', 48, 'chord4'), [67]);
});


test('songPlayedAs', () => {
    // A voice is played as its name's instrument, or else as its instrument's - the song isn't changed
    const song = testSong('Song');
    song.voices = {
        'lead': {'instrument': 'electricGuitar', 'volume': 1},
        'rhythm': {'instrument': 'electricGuitar', 'volume': 0.5},
        'bass': {'instrument': 'bass', 'volume': 1}
    };
    const voices = structuredClone(song.voices);
    const played = songPlayedAs(song, {'electricGuitar': 'electricGuitarModel', 'rhythm': 'acousticGuitar'});
    assert.deepEqual(played.voices, {
        'lead': {'instrument': 'electricGuitarModel', 'volume': 1},
        'rhythm': {'instrument': 'acousticGuitar', 'volume': 0.5},
        'bass': {'instrument': 'bass', 'volume': 1}
    });
    assert.equal(played.voices.bass, song.voices.bass);
    assert.deepEqual(song.voices, voices);
    assert.equal(played.title, song.title);

    // A name that isn't an instrument's, or the voice's own instrument, changes nothing - the song itself is returned
    assert.equal(songPlayedAs(song, {}), song);
    assert.equal(songPlayedAs(song, {'lead': 'kazoo', 'bass': 'bass', 'electricGuitar': 3, 'toString': 'piano'}), song);
    assert.equal(songPlayedAs(song, {'lead': null, 'electricGuitar': 'piano'}).voices.lead.instrument, 'electricGuitar');
});
