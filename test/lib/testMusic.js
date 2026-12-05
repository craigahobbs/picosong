// Licensed under the MIT License
// https://github.com/craigahobbs/plunk/blob/main/LICENSE

import {
    chordQualities, drums, drumsTime, instruments, instrumentsByName, instrumentsExperimental, instrumentsStrummed, levels,
    pitchClassSemitones, pitchClasses, pitchNames, pitchNumbers, pitches
} from '../../lib/music.js';
import {strict as assert} from 'node:assert';
import {songTypes} from '../../lib/model.js';
import test from 'node:test';


test('instruments', () => {
    assert.equal(instruments.length, 63);
    assert.deepEqual(instrumentsByName.piano, {
        'name': 'piano', 'group': 'Keyboards', 'low': 'A0', 'high': 'C8', 'held': false,
        'about': 'a grand piano - chords, bass lines, and melodies'
    });
    const groups = new Set(instruments.map((instrument) => instrument.group));
    assert.equal(groups.has(instrumentsStrummed), true);

    // An instrument's range is of pitches, low to high - and its player's limits are a step's notes, and seconds
    for (const instrument of instruments) {
        assert.equal(pitchNumbers[instrument.low] < pitchNumbers[instrument.high], true, instrument.name);
        const {notes = 1, breath = 1} = instrument;
        assert.equal(Number.isInteger(notes) && notes >= 1 && notes < 8, true, instrument.name);
        assert.equal(breath > 0, true, instrument.name);
    }

    // The winds, the brass soloists, and the basses play one note at a time - a brass section plays chords
    for (const instrument of instruments.filter(({group}) => group === 'Woodwinds and reeds' || group === 'Basses')) {
        assert.equal(instrument.notes, instrument.name === 'harmonica' ? 3 : 1, instrument.name);
    }
    assert.equal(instrumentsByName.trumpet.notes, 1);
    assert.equal(instrumentsByName.brass.notes, 4);
    assert.equal(instrumentsByName.trumpet.breath, 12);
    assert.equal('breath' in instrumentsByName.brass, false);

    // An experimental instrument is an instrument by name, but not one of the song model's instruments
    assert.deepEqual(
        instrumentsExperimental.map((instrument) => instrument.name), ['glockenspielModel', 'celestaModel', 'electricGuitarModel']
    );
    for (const instrument of instrumentsExperimental) {
        assert.equal(instrumentsByName[instrument.name], instrument);
        assert.equal(instruments.includes(instrument), false);
        assert.equal(songTypes.Instrument.enum.values.some((value) => value.name === instrument.name), false);
        assert.equal(pitchNumbers[instrument.low] < pitchNumbers[instrument.high], true, instrument.name);
    }
});


test('drums', () => {
    assert.equal(Object.keys(drums).length, 26);
    assert.deepEqual(drums.kick, {'sound': 'drumKick', 'volume': 0.75, 'about': 'kick'});
    for (const drumName of drumsTime) {
        assert.equal(drumName in drums, true, drumName);
    }
});


test('pitches', () => {
    assert.equal(pitches.length, 189);
    assert.equal(pitchClasses.length, 21);
    assert.equal(Object.keys(pitchClassSemitones).length, 21);
    assert.equal(pitchNumbers.C4, 60);
    assert.equal(pitchNumbers.A4, 69);
    assert.equal(pitchNumbers.A0, 21);
    assert.equal(pitchNumbers['C#4'], 61);
    assert.equal(pitchNumbers.Db4, 61);

    // The other names of B, E, F, and C
    assert.equal(pitchNumbers.Cb4, 59);
    assert.equal(pitchNumbers['B#3'], 60);
    assert.equal(pitchNumbers.Fb4, 64);
    assert.equal(pitchNumbers['E#4'], 65);

    // A note number's pitch is the one that's named with a sharp - never another name of B, E, F, or C
    assert.equal(pitchNames[60], 'C4');
    assert.equal(pitchNames[61], 'C#4');
    assert.equal(pitchNames[59], 'B3');
    assert.equal(pitchNames[64], 'E4');
    assert.equal(pitchNames[65], 'F4');
    assert.equal(pitchNames[11], undefined);
    assert.equal(pitchNames[12], 'C0');
    assert.equal(pitchNames[119], 'B8');
});


test('chordQualities', () => {
    assert.equal(Object.keys(chordQualities).length, 18);
    assert.deepEqual(chordQualities.minor7, {'symbol': 'm7', 'intervals': [0, 3, 7, 10]});

    // Each quality's symbol is its own - Song Markdown reads a chord's quality by its symbol
    const symbols = Object.values(chordQualities).map((quality) => quality.symbol);
    assert.equal(new Set(symbols).size, symbols.length);
    assert.deepEqual(levels, {'soft': 0.6, 'medium': 0.8, 'loud': 1});

    // The chord qualities and the levels are the song model's enumerations' values, in order
    const enumValues = (typeName) => songTypes[typeName].enum.values.map((value) => value.name);
    assert.deepEqual(enumValues('ChordQuality'), Object.keys(chordQualities));
    assert.deepEqual(enumValues('Level'), Object.keys(levels));
});
