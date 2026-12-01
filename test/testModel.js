// Licensed under the MIT License
// https://github.com/craigahobbs/plunk/blob/main/LICENSE

import {artworkShape, barsChordNote, chordCounts, chordsErrors, colorCSS, formatTime, songTypes, typeError, typeJSON, validateAlbum,
    validateArtwork, validateSong} from '../lib/model.js';
import {testAlbum, testArtwork, testSong} from './util.js';
import {strict as assert} from 'node:assert';
import {readFileSync} from 'node:fs';
import test from 'node:test';


// The built-in album
const originals = JSON.parse(readFileSync(new URL('../static/data/originals.json', import.meta.url), 'utf-8'));


test('songTypes', () => {
    assert.equal('Song' in songTypes, true);
    assert.equal('Album' in songTypes, true);
    assert.equal('Artwork' in songTypes, true);
    assert.equal(songTypes.Instrument.enum.values.length, 63);
    assert.equal(songTypes.Pitch.enum.values.length, 189);
    assert.equal(songTypes.PitchClass.enum.values.length, 21);
    assert.equal(songTypes.Drum.enum.values.length, 26);
    assert.deepEqual(songTypes.Drum.enum.values[1], {'name': 'kick808', 'doc': ['The long, deep kick of an 808 drum machine']});
});


test('typeError', () => {
    assert.equal(typeError(songTypes, 'Color', {'red': 1, 'green': 2, 'blue': 3}), null);
    assert.equal(typeError(songTypes, 'Color', {'red': 1, 'green': 2}), 'Required member "blue" missing');
});


test('validateAlbum, the built-in album', () => {
    assert.deepEqual(validateAlbum(originals), []);
    assert.equal(originals.title, 'Jukebox Originals');
    for (const song of originals.songs) {
        assert.equal(typeof song.description, 'string', song.title);
        assert.equal('artwork' in song, true, song.title);
    }
});


test('validateAlbum', () => {
    assert.deepEqual(validateAlbum(testAlbum('Album', 'One', 'Two')), []);
    assert.deepEqual(validateAlbum({...testAlbum('Album', 'One'), 'artwork': testArtwork()}), []);
    assert.deepEqual(validateAlbum({'title': 'Album'}), ['Required member "notes" missing']);

    // An album's songs' errors, and its artwork's
    const album = testAlbum('Album', 'One', 'Two');
    album.songs[1].form[0].section = 'chorus';
    album.artwork = {'background': {'red': 0, 'green': 0, 'blue': 0}, 'shapes': [{'circle': {
        'color': {'red': 10, 'green': 10, 'blue': 10}, 'x': 50, 'y': 50, 'radius': 10
    }}]};
    assert.deepEqual(validateAlbum(album), [
        "The artwork has little contrast - none of its shapes' colors stands out from its background. Use bright colors on a dark " +
            'background, or dark colors on a light one.',
        'Song 2 ("Two"): The form has the unknown section "chorus"'
    ]);
});


test('validateSong', () => {
    assert.deepEqual(validateSong(testSong('Song')), []);
    const written = {'artwork': testArtwork(), 'description': 'About', 'prompt': 'A song', 'model': 'm'};
    assert.deepEqual(validateSong({...testSong('Song'), ...written}), []);
    assert.deepEqual(validateSong({'title': 'Song'}), ['Required member "genre" missing']);

    // The song has a voice
    const noVoices = testSong('Song');
    noVoices.voices = {};
    noVoices.drums = {};
    noVoices.sections.verse.parts = {};
    noVoices.sections.verse.drums = {};
    assert.deepEqual(validateSong(noVoices), ['The song has no voices']);

    // The sections' chords split their bars evenly, and their parts are the song's voices' - of whole bars of whole beats
    const song = testSong('Song');
    song.beatsPerBar = 4;
    const chord = {'root': 'C', 'quality': 'major'};
    const bar = [[['C4']], [['-']], [['-']], [['-']]];
    song.sections.verse = {
        'chords': [[chord, chord, chord], [], [chord]],
        'parts': {
            'lead': {'bars': [bar, [[['C4']]], [[['C4'], []], [[]], [[]], [[]]], bar], 'first': [[['root']]], 'last': bar},
            'other': {'bars': [bar]}
        },
        'drums': {'beat': {'bars': [[[['kick']], [[]], [[]], [[]]]]}}
    };
    song.form = [{'section': 'verse', 'rest': ['lead', 'drums', 'other']}, {'section': 'chorus'}];
    song.artwork = {'background': {'red': 0, 'green': 0, 'blue': 0}};
    assert.deepEqual(validateSong(song), ['Required member "artwork.shapes" missing']);
    delete song.artwork;
    assert.deepEqual(validateSong(song), [
        'Section "verse" bar 1 has 3 chords - a bar of 4 beats has 1 or 2 or 4 chords',
        'Section "verse" voice "lead" has 4 bars - the section has 3',
        'Section "verse" voice "lead" bar 2 has 1 beats - a bar has 4',
        'Section "verse" voice "lead" bar 3 beat 1 has 2 steps - a beat has 1',
        'Section "verse" voice "lead" first bar has 1 beats - a bar has 4',
        'Section "verse" voice "lead" has notes of a chord ("root") but no "low" - the lowest note that a chord\'s root is played at',
        'Section "verse" voice "other" is not one of the song\'s voices (lead)',
        'Section "verse" drum voice "beat" is not one of the song\'s drum voices (drums)',
        'The form\'s entry 1 ("verse") rests "other", which is not one of the song\'s voices',
        'The form has the unknown section "chorus"'
    ]);

    // A song that has no drum voices - and at most twelve errors
    song.drums = {};
    song.sections.verse.parts.lead.bars = [[], [], []].map(() => [[['C4'], []], [['C4'], []], [['C4'], []], [['C4'], []]]);
    const errors = validateSong(song);
    assert.equal(errors.length, 12);
    assert.equal(errors.includes('Section "verse" drum voice "beat" is not one of the song\'s drum voices - it has none'), false);
    song.sections.verse.parts = {};
    const noneError = 'Section "verse" drum voice "beat" is not one of the song\'s drum voices - it has none';
    assert.equal(validateSong(song).includes(noneError), true);

    // A part that has notes of a chord has its register
    const lowSong = testSong('Song');
    lowSong.sections.verse.parts.lead = {'low': 'C3', 'bars': [[[['root']], [['chord']]]]};
    assert.deepEqual(validateSong(lowSong), []);
});


test('chordsErrors', () => {
    const chord = {'root': 'C', 'quality': 'major'};
    assert.deepEqual(chordsErrors(4, 'verse', [[chord], [chord, chord], [chord, chord, chord, chord], []], true), []);
    assert.deepEqual(chordsErrors(3, 'verse', [[chord], [chord, chord], []], false), [
        'Section "verse" bar 2 has 2 chords - a bar of 3 beats has 1 or 3 chords',
        'Section "verse" bar 3 has 0 chords - a bar of 3 beats has 1 or 3 chords'
    ]);
    assert.deepEqual(chordsErrors(2, 'verse', [[chord, chord, chord, chord, chord]], true), [
        'Section "verse" bar 1 has 5 chords - a bar of 2 beats has 1 or 2 chords'
    ]);
    assert.deepEqual(chordCounts(6), [1, 2, 3, 6]);
    assert.deepEqual(chordCounts(7), [1, 7]);
});


test('barsChordNote', () => {
    assert.equal(barsChordNote([[[['C4', '-']], [['Bb2'], []]]]), null);
    assert.equal(barsChordNote([[[['C4', '-']], [['Bb2'], ['chord2']]]]), 'chord2');
    assert.equal(barsChordNote([]), null);
});


test('validateArtwork', () => {
    assert.deepEqual(validateArtwork(testArtwork()), []);
    assert.deepEqual(validateArtwork({}), ['Required member "background" missing']);
    assert.deepEqual(artworkShape({'circle': {'x': 1}}), {'x': 1});
    assert.equal(colorCSS({'red': 30, 'green': 144, 'blue': 255}), '#1e90ff');
    assert.equal(colorCSS({'red': 0, 'green': 5, 'blue': 255}), '#0005ff');
});


test('typeJSON', () => {
    // A struct's members are in the model's order - whatever the value's order
    const song = testSong('Song');
    const shuffled = Object.fromEntries(Object.entries({...song, 'model': 'm', 'artwork': testArtwork()}).reverse());
    assert.equal(
        typeJSON(songTypes, 'Song', shuffled),
        '{"title": "Song", "genre": "Test", "bpm": 60, "beatsPerBar": 2, "stepsPerBeat": 1, ' +
            '"voices": {"lead": {"instrument": "piano", "volume": 0.5}}, "drums": {"drums": {"volume": 1}}, ' +
            '"sections": {"verse": {"chords": [[{"root": "C", "quality": "major"}]], "parts": {"lead": {"bars": [[[["C4"]], [["-"]]]]}}, ' +
            '"drums": {"drums": {"bars": [[[["kick"]], [["hihat"]]]]}}}}, "form": [{"section": "verse"}, {"section": "verse"}], ' +
            '"model": "m", "artwork": {"background": {"red": 16, "green": 32, "blue": 64}, "shapes": [' +
            '{"circle": {"color": {"red": 255, "green": 204, "blue": 0}, "x": 50, "y": 40, "radius": 20}}, ' +
            '{"rect": {"color": {"red": 32, "green": 64, "blue": 96}, "opacity": 0.5, "x": 0, "y": 60, "width": 100, "height": 40}}, ' +
            '{"line": {"color": {"red": 255, "green": 255, "blue": 255}, "x1": 0, "y1": 60, "x2": 100, "y2": 60, "width": 2}}, ' +
            '{"polygon": {"color": {"red": 128, "green": 96, "blue": 64}, "points": [{"x": 10, "y": 90}, {"x": 30, "y": 50}, ' +
            '{"x": 50, "y": 90}]}}]}}'
    );
    assert.deepEqual(JSON.parse(typeJSON(songTypes, 'Album', originals)), originals);
});


test('formatTime', () => {
    assert.equal(formatTime(0), '0:00');
    assert.equal(formatTime(5.9), '0:05');
    assert.equal(formatTime(125), '2:05');
    assert.equal(formatTime(600), '10:00');
});
