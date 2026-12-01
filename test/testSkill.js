// Licensed under the MIT License
// https://github.com/craigahobbs/plunk/blob/main/LICENSE

import {Skill, albumOrder, albumRequest, albumSkill, albumText, artworkRequest, artworkStep, barsPitch, chordNames, chordSymbol, chordTones,
    chordsRepeat, chordsText, constructionText, instrumentsGuide, lengthErrors, notesHint, notesRepair, promptMax, repairs, replyBalance,
    replyError, replyParse, replyTokens,
    revisionParts, sectionVoices, skillStep, songFacts, songNew, songNotes, songRanges, songReminders, songSkill, songTokens, typeDoc,
    typeSchema, typeSchemaType} from '../lib/skill.js';
import {chordQualities, pitchClasses} from '../lib/music.js';
import {originals, skillTexts, stylesData, testRoadContext, testSectionParts, testSkillContext, testSkillNotesContext, testSkillWriting,
    testSongWritten} from './utilCreate.js';
import {testAlbum, testArtwork, testSong} from './util.js';
import {strict as assert} from 'node:assert';
import {genreTypes} from '../lib/genres.js';
import {readFileSync} from 'node:fs';
import {schemaGetEnumValues} from 'bare-script/lib/include.js';
import test from 'node:test';
import {validateSong} from '../lib/model.js';


// The skill, and the lengths and the hashes of its texts, as they were recorded
const skill = new Skill(stylesData, originals);
const skillRecorded = JSON.parse(readFileSync(new URL('data/skill.json', import.meta.url), 'utf-8'));


test("the skill's texts are the texts that were recorded", () => {
    // The instructions, the requests, the formats, and the error messages of a song's and an album's steps. A text that
    // changed on purpose is recorded again - "node tools/skillTexts.js".
    const texts = skillTexts();
    assert.deepEqual(Object.keys(texts), Object.keys(skillRecorded));
    for (const [name, text] of Object.entries(texts)) {
        assert.deepEqual(text, skillRecorded[name], name);
    }
});


test('songSkill, albumSkill', () => {
    // The skills' steps - each step's reply has a model type
    assert.deepEqual(songSkill.map((step) => step.name), ['concept', 'instruments', 'construction', 'writing', 'review', 'revision']);
    assert.deepEqual(albumSkill.map((step) => step.name), ['concept', 'construction', 'review']);
    for (const step of [...songSkill, ...albumSkill, artworkStep]) {
        assert.equal(Object.hasOwn(skill.types, step.type), true, step.name);
        assert.equal(step.instructions.every((line) => typeof line === 'string' && line.length <= 125), true, step.name);
    }

    // A skill's step
    assert.equal(skillStep(songSkill, 'writing').type, 'SongNotes');
    assert.equal(skillStep(songSkill, 'revision').type, 'SongNotes');
    assert.equal(skillStep(albumSkill, 'construction').type, 'AlbumPlan');
    assert.equal(skillStep(albumSkill, 'writing'), null);

    // The skill's types - the styles are the "SongStyle" type's values, in order
    assert.deepEqual(
        schemaGetEnumValues(skill.types, skill.types.SongStyle.enum).map((enumValue) => enumValue.name),
        stylesData.styles.map((style) => style.id)
    );
    assert.equal(schemaGetEnumValues(skill.types, skill.types.SongInstrument.enum).at(-1).name, 'drums');
    assert.equal(skill.originals, originals);
    assert.equal(replyTokens, 8192);
    assert.equal(promptMax, 3000);
});


test('Skill.instructions', () => {
    const context = testSkillContext('Song');

    // The concept step's instructions - the skill's steps, the step's instructions, the styles, and its reply's model
    let instructions = skill.songInstructions('concept', {'description': 'A test song'});
    assert.equal(instructions.startsWith(
        'You are the composer of a song for a digital music jukebox, whose songs are instrumental.'
    ), true);
    let stepsText = '1. Concept (this step)\n2. Instruments\n3. Rough construction\n4. Writing\n5. Review\n6. Revision\n\n# Concept\n\n' +
        'Decide what the song is.';
    assert.equal(instructions.includes(stepsText), true);
    const stylesText = '# The styles\n\nThe styles, by family - each with its tempos, in beats per minute, its bar ("4x2" is a bar of ' +
        '4 beats of 2\nsteps), and its typical lengths, in minutes and seconds:\n\n- Rock: rockAndRoll (140-184, 4x3, 2:00-2:30), ' +
        'classicRock (96-140, 4x2, 3:00-4:00), ';
    assert.equal(instructions.includes(stylesText), true);
    assert.equal(
        instructions.includes('Reply with only a JSON object that follows the model "SongConcept":\n\n# struct SongConcept'),
        true
    );
    assert.equal(instructions.includes('### struct Key'), true);
    assert.equal(instructions.includes('# The style:'), false);
    assert.equal(instructions.includes('# Example'), false);
    assert.equal(skill.instructions(songSkill, 'the composer of a song', 'concept', {'description': 'A test song'}), instructions);

    // A step's instructions after the concept - the step's instructions, and the guide of the concept's style
    instructions = skill.songInstructions('construction', context);
    stepsText = '2. Instruments\n3. Rough construction (this step)\n4. Writing\n5. Review\n6. Revision\n\n# Rough construction\n\n' +
        'Lay the song out before any of its notes are written.';
    assert.equal(instructions.includes(stepsText), true);
    const guideText = `\n\n${skill.genres.guide('childrens').join('\n')}\n\n` +
        'Reply with only a JSON object that follows the model "SongConstruction":\n\n# struct SongConstruction';
    assert.equal(instructions.includes(guideText), true);
    assert.equal(instructions.includes('### enum ChordQuality'), true);
    assert.equal(instructions.includes('# The styles'), false);
    assert.equal(instructions.includes('# The instruments'), false);
    assert.equal(instructions.includes('# Example'), false);

    // The instruments step's instructions have the instruments
    instructions = skill.songInstructions('instruments', context);
    const instrumentsText = '# The instruments\n\nThe instruments, by group - each with its range of notes, whether its notes sustain ' +
        'or fade as they are held,\nand what it is:\n\n- Keyboards: piano (A0-C8, fades) a grand piano';
    assert.equal(instructions.includes(instrumentsText), true);
    assert.equal(instructions.includes("# The style: Children's"), true);

    // The writing steps' instructions have the notes' description and an example - the first sections of a built-in song
    for (const stepName of ['writing', 'revision']) {
        instructions = skill.songInstructions(stepName, context);
        assert.equal(instructions.includes("# The style: Children's"), true);
        assert.equal(instructions.includes('# struct'), false);
        const notesText = 'Reply with only a JSON object - the song\'s notes. Its member "sections" has each of the song\'s sections, ' +
            'by\nname,';
        assert.equal(instructions.includes(notesText), true, stepName);
        assert.equal(instructions.includes('  sounds: "kick" (kick), '), true, stepName);
        const exampleText = '# Example\n\nThe first sections of a song of 4 beats of 2 steps in a bar, with the voices bass, flute, ' +
            "guitar, drums. The sections' chords, bar by bar:\n\n- intro: 4 bars - Dm7 | G7 | Cmaj7 | A7\n" +
            '- A: 8 bars - Dm7 | G7 | Cmaj7 | A7 | Dm7 | G7 | Cmaj7 | A7\n';
        assert.equal(instructions.includes(exampleText), true, stepName);
        assert.equal(
            instructions.includes('\n\n{"sections": {"intro": {"bars": 4, "parts": {"bass": {"low": "C2", "bars": ['), true, stepName
        );
        assert.equal(instructions.includes('Write the JSON compactly, as\nthe example is written'), true, stepName);
    }

    // The example is a built-in song that has the song's meter, if there is one - its sections are its form's first,
    // up to a length (at least one)
    Object.assign(context.concept, {'stepsPerBeat': 3, 'beatsPerBar': 4});
    instructions = skill.songInstructions('writing', context);
    assert.equal(instructions.includes('# Example\n\nThe first sections of a song of 4 beats of 3 steps in a bar, with the voices '), true);
    const exampleNotes = JSON.parse(instructions.slice(instructions.lastIndexOf('\n') + 1));
    assert.equal(Object.keys(exampleNotes.sections).length >= 1, true);
    assert.equal(skill.songValidate('instruments', context, exampleNotes).length, 1);
    assert.deepEqual(Object.keys(exampleNotes), ['sections']);

    // The skill of an album of one song - its song is the example
    const one = new Skill(stylesData, {'title': 'One', 'notes': '', 'songs': [testSong('One')]});
    instructions = one.songInstructions('writing', context);
    assert.equal(instructions.endsWith(
        "# Example\n\nThe first sections of a song of 2 beats of 1 steps in a bar, with the voices lead, drums. The sections' chords, " +
            'bar by bar:\n\n- verse: 1 bar - C\n\n{"sections": {"verse": {"bars": 1, "parts": {"lead": {"bars": [[[["C4"]], [["-"]]]]}}, ' +
            '"drums": {"drums": {"bars": [[[["kick"]], [["hihat"]]]]}}}}}'
    ), true);

    // An album step's instructions
    instructions = skill.albumInstructions('review');
    assert.equal(instructions.startsWith('You are the producer of an album for a digital music jukebox'), true);
    assert.equal(instructions.includes('1. Album concept\n2. Album construction\n3. Album review (this step)\n\n# Album review'), true);
    assert.equal(instructions.includes('# struct AlbumReview'), true);
    assert.equal(instructions.includes('# The style'), false);
});


test('typeDoc', () => {
    // A struct's documentation - its members, and the types that it refers to, in name order
    assert.equal(typeDoc(skill.types, 'Key'), `\
# struct Key

A key - its tonic and its mode

| Name  | Type                           | Description                                 |
|-------|--------------------------------|---------------------------------------------|
| tonic | [PitchClass](#enum-pitchclass) | The key's tonic (e.g. the "A" of "A minor") |
| mode  | [Mode](#enum-mode)             | The key's mode                              |

---

## Referenced Types

### enum Mode

A mode

| Value      |
|------------|
| major      |
| minor      |
| dorian     |
| phrygian   |
| lydian     |
| mixolydian |
| locrian    |

### enum PitchClass

A pitch class - a note name, with a sharp ("#") or a flat ("b") if it has one

| Value |
|-------|
| C     |
| C#    |
| Db    |
| D     |
| D#    |
| Eb    |
| E     |
| F     |
| F#    |
| Gb    |
| G     |
| G#    |
| Ab    |
| A     |
| A#    |
| Bb    |
| B     |
| Cb    |
| Fb    |
| E#    |
| B#    |`);

    // A struct whose members have attributes and no documentation, and a type that refers to no types
    assert.equal(typeDoc(skill.types, 'Color'), `\
# struct Color

A color - its red, its green, and its blue, each from 0 to 255

| Name  | Type | Attributes                 |
|-------|------|----------------------------|
| red   | int  | value >= 0<br>value <= 255 |
| green | int  | value >= 0<br>value <= 255 |
| blue  | int  | value >= 0<br>value <= 255 |`);

    // A typedef's documentation - its type, and its attributes
    assert.equal(typeDoc(skill.types, 'DrumStep').startsWith(`\
# typedef DrumStep

A step of a drum voice - the drum sounds that are hit at the step. A step that has no drum sounds is a rest.

| Type                  | Attributes      |
|-----------------------|-----------------|
| [Drum](#enum-drum) [] | len(array) <= 4 |

---

## Referenced Types

### enum Drum

A drum sound

| Value      | Description                                |
|------------|--------------------------------------------|
| kick       | Kick                                       |
| kick808    | The long, deep kick of an 808 drum machine |
`), true);

    // A member that may be null
    assert.match(
        typeDoc(genreTypes, 'Style'),
        /\n\| drums {6}\| \[StyleDrumBeat\]\(#typedef-styledrumbeat\) \[\] \| nullable +\| A bar of the drum voice - its "beats" beats, /
    );

    // A union's documentation, an enumeration's bases, a dictionary's attributes, optional members, and a member's
    // documentation of more than a line
    const instrumentsDoc = typeDoc(skill.types, 'SongInstruments');
    assert.equal(instrumentsDoc.includes(
        '### enum SongInstrument\n\nBases: [Instrument](#enum-instrument)\n\nThe instrument of a voice of a song\'s instruments - an ' +
            'instrument, or the drums\n\n| Value            | Description                           |\n'
    ), true);
    assert.equal(instrumentsDoc.includes(
        '| voices | [SongInstrumentsVoice](#struct-songinstrumentsvoice) {} | len(dict) > 0<br>len(dict) <= 8 | The voices, by name |'
    ), true);
    const artworkDoc = typeDoc(skill.types, 'Artwork');
    assert.equal(artworkDoc.includes('### union ArtworkShape\n\nA shape of an artwork\n\n| Name    | Type '), true);
    assert.equal(
        artworkDoc.includes("| opacity | float                  | optional<br>value > 0<br>value <= 1 | The circle's opacity"),
        true
    );
    assert.equal(typeDoc(skill.types, 'Part').includes(
        ' | optional                           | The part\'s register - the lowest note that a chord\'s root is played at (e.g. with ' +
            '"E1", the root of "C" is "C2", and the root of "E" is "E1"). A part that has notes of a chord ("root", "chord" ...) has ' +
            'its register. |'
    ), true);
    assert.equal(typeDoc(skill.types, 'BarChords').includes('| [Chord](#struct-chord) [] | len(array) <= 7 |'), true);
});


test('typeSchema', () => {
    // A struct's JSON Schema - its members are in the type's order, and it has their lengths, but not their ranges
    assert.equal(
        typeSchema(skill.types, 'AlbumConcept'),
        '{"type": "object", "properties": {"title": {"maxLength":100,"minLength":1,"type":"string"}, "concept": ' +
            '{"maxLength":3000,"minLength":1,"type":"string"}, "songs": {"type":"integer"}}, "required": ["title","concept","songs"], ' +
            '"additionalProperties": false}'
    );
    assert.deepEqual(JSON.parse(typeSchema(skill.types, 'Key')), {
        'type': 'object',
        'properties': {
            'tonic': {'type': 'string', 'enum': pitchClasses},
            'mode': {'type': 'string', 'enum': ['major', 'minor', 'dorian', 'phrygian', 'lydian', 'mixolydian', 'locrian']}
        },
        'required': ['tonic', 'mode'],
        'additionalProperties': false
    });

    // An optional member, an array, a dictionary, a typedef, and a union
    const point = {'type': 'object', 'properties': {'x': {'type': 'number'}, 'y': {'type': 'number'}}, 'required': ['x', 'y'],
        'additionalProperties': false};
    const color = JSON.parse(typeSchema(skill.types, 'Color'));
    assert.deepEqual(JSON.parse(typeSchema(skill.types, 'ArtworkPolygon')), {
        'type': 'object',
        'properties': {
            color,
            'opacity': {'type': 'number'},
            'points': {'type': 'array', 'items': point, 'minItems': 3, 'maxItems': 12}
        },
        'required': ['color', 'points'],
        'additionalProperties': false
    });
    assert.deepEqual(JSON.parse(typeSchema(skill.types, 'SongInstruments')).properties.voices, {
        'type': 'object',
        'additionalProperties': JSON.parse(typeSchema(skill.types, 'SongInstrumentsVoice')),
        'minProperties': 1,
        'maxProperties': 8
    });
    assert.deepEqual(JSON.parse(typeSchema(skill.types, 'BarChords')), {
        'type': 'array', 'items': JSON.parse(typeSchema(skill.types, 'Chord')), 'maxItems': 7
    });
    assert.deepEqual(Object.keys(JSON.parse(typeSchema(skill.types, 'Chord')).properties), ['root', 'quality', 'bass']);
    const shapes = JSON.parse(typeSchema(skill.types, 'ArtworkShape')).anyOf;
    assert.deepEqual(shapes.map((shape) => [Object.keys(shape.properties), shape.required]), [
        [['circle'], ['circle']], [['rect'], ['rect']], [['line'], ['line']], [['polygon'], ['polygon']]
    ]);
    assert.equal(skill.artworkFormat(), typeSchema(skill.types, 'Artwork'));

    // A type's lengths
    const lengths = [
        [null, '{"type":"string"}'],
        [{}, '{"type":"string"}'],
        [{'lenGT': 0, 'lenLTE': 100}, '{"maxLength":100,"minLength":1,"type":"string"}'],
        [{'lenGTE': 2, 'lenLT': 10}, '{"maxLength":9,"minLength":2,"type":"string"}'],
        [{'lenEq': 2, 'lenGT': 5}, '{"maxLength":2,"minLength":2,"type":"string"}']
    ];
    for (const [attr, schema] of lengths) {
        assert.equal(typeSchemaType(skill.types, {'builtin': 'string'}, attr), schema);
    }
    assert.equal(typeSchemaType(skill.types, {'builtin': 'int'}, {'lenGT': 0, 'gte': 1}), '{"type":"integer"}');
    assert.equal(
        typeSchemaType(skill.types, {'array': {'type': {'builtin': 'float'}}}, {'lenEq': 2}),
        '{"type": "array", "items": {"type":"number"}, "minItems": 2, "maxItems": 2}'
    );
    assert.equal(
        typeSchemaType(skill.types, {'dict': {'type': {'builtin': 'string'}, 'attr': {'lenGT': 0}}}, null),
        '{"type": "object", "additionalProperties": {"minLength":1,"type":"string"}}'
    );

    // An array and a typedef that have no lengths
    const styleSchema = JSON.parse(typeSchema(genreTypes, 'Style'));
    assert.deepEqual(styleSchema.properties.alternates, {'type': 'array', 'items': {'type': 'string', 'minLength': 1}});
    assert.deepEqual(styleSchema.properties.drums, {
        'type': 'array', 'items': {'type': 'array', 'items': {'type': 'array', 'items': {'type': 'string', 'minLength': 1}}}
    });
});


test('instrumentsGuide', () => {
    const guide = instrumentsGuide();
    assert.equal(guide.length, 9);
    assert.equal(guide[0].startsWith(
        '- Keyboards: piano (A0-C8, fades) a grand piano - chords, bass lines, and melodies; honkyTonkPiano (A0-C8, fades) an out-of-tune'
    ), true);
    assert.equal(guide[6], '- Voices: choir (E2-C6, sustains) a choir singing "aah" - held chords and wordless melodies');
});


test('Skill.artworkInstructions, artworkRequest', () => {
    // The artwork step's instructions - the artwork's reply is an artwork model
    const instructions = skill.artworkInstructions();
    assert.equal(instructions.startsWith('You are the cover artist of a digital music jukebox.'), true);
    assert.equal(instructions.includes('Reply with only a JSON object that follows the model "Artwork":\n\n# struct Artwork'), true);
    assert.equal(instructions.includes('### union ArtworkShape'), true);
    assert.equal(artworkStep.type, 'Artwork');

    // The artwork step's request - a song that was written from a prompt, and the description of the artwork to draw
    const song = {...testSong('Song'), 'prompt': 'A test song'};
    assert.equal(
        artworkRequest(song, 'A held note over a drum beat', 'Blue and gold'),
        'The song: "Song" - Test\n\nIt was written from the description: A test song\n\nA held note over a drum beat\n\n' +
            'The artwork to draw: Blue and gold\n\nDraw the artwork.'
    );

    // An album that has no prompt, no notes, and no description of its artwork
    assert.equal(artworkRequest(testAlbum('Album', 'One'), '', ''), 'The album: "Album"\n\nDraw the artwork.');
    assert.equal(artworkRequest(testAlbum('Album', 'One'), null, null), 'The album: "Album"\n\nDraw the artwork.');

    // A changed song keeps its artwork
    const context = testSkillContext('Song');
    context.current = {...testSong('Old'), 'artwork': testArtwork()};
    assert.deepEqual(songNew(context, testSkillWriting()), testSongWritten('Song', {'artwork': testArtwork()}));
});


test('chordTones, chordSymbol, chordNames', () => {
    // A chord's tones, its symbol, and its notes' names - the notes are named with flats in the keys that have them
    const chords = [
        [{'root': 'G', 'quality': 'major'}, [7, 11, 2], null, 'G', 'G B D'],
        [{'root': 'D', 'quality': 'major', 'bass': 'F#'}, [2, 6, 9], 6, 'D/F#', 'D F# A'],
        [{'root': 'D', 'quality': 'minor'}, [2, 5, 9], null, 'Dm', 'D F A'],
        [{'root': 'G', 'quality': 'minor7'}, [7, 10, 2, 5], null, 'Gm7', 'G Bb D F'],
        [{'root': 'C', 'quality': 'dominant7'}, [0, 4, 7, 10], null, 'C7', 'C E G Bb'],
        [{'root': 'Bb', 'quality': 'major7'}, [10, 2, 5, 9], null, 'Bbmaj7', 'Bb D F A'],
        [{'root': 'F#', 'quality': 'halfDiminished7'}, [6, 9, 0, 4], null, 'F#m7b5', 'F# A C E'],
        [{'root': 'A', 'quality': 'sus4'}, [9, 2, 4], null, 'Asus4', 'A D E'],
        [{'root': 'E', 'quality': 'power'}, [4, 11], null, 'E5', 'E B'],
        [{'root': 'Ab', 'quality': 'dominant9'}, [8, 0, 3, 6, 10], null, 'Ab9', 'Ab C Eb Gb Bb'],
        [{'root': 'C#', 'quality': 'diminished7'}, [1, 4, 7, 10], null, 'C#dim7', 'C# E G A#']
    ];
    for (const [chord, tones, bass, symbol, names] of chords) {
        assert.deepEqual(chordTones(chord), {tones, bass}, symbol);
        assert.equal(chordSymbol(chord), symbol);
        assert.equal(chordNames(chord), names, symbol);
    }

    // Each chord quality has its symbol and its notes
    for (const quality of schemaGetEnumValues(skill.types, skill.types.ChordQuality.enum)) {
        assert.equal(Object.hasOwn(chordQualities, quality.name), true, quality.name);
    }
    assert.equal(Object.keys(chordQualities).length, 18);
});


test('songFacts, songReminders', () => {
    // A song's facts, for its review - the sections' voices, and the notes that don't agree with the chords
    const context = testSkillContext('Song');
    const gMajor = {'root': 'G', 'quality': 'major'};
    const cMajor = {'root': 'C', 'quality': 'major'};
    const bassGood = [
        [[['G1'], ['A1']], [['B1'], ['-']]], [[['F#2'], ['-']], [['-'], ['-']]], [[[], ['E2']], [['G2'], ['-']]],
        [[['C2', 'G2'], ['-']], [['-'], ['-']]]
    ];
    const bassBad = [
        [[['G1'], ['-']], [['-'], ['-']]], [[['G1'], ['-']], [['D2'], ['-']]], [[[], []], [[], []]], [[['-'], ['G1']], [['C2'], ['-']]]
    ];
    const strum = [
        [[['G3', 'B3', 'D4'], ['-']], [['G3', 'B3', 'D4'], ['-']]],
        [[['D3', 'F3', 'A3'], ['D3']], [['D3', 'F#3', 'A3'], ['-']]],
        [[['E3', 'G3', 'B3'], ['-']], [['-'], ['-']]],
        [[['C3', 'E3', 'G3'], ['-']], [['C3', 'F3', 'G3'], ['-']]]
    ];
    const sameBar = [[['B4'], ['C5']], [['D5'], ['F5']]];
    const beat = [[['kick'], ['hihat']], [['snare'], ['hihat']]];
    const verseChords = [[gMajor], [{'root': 'D', 'quality': 'major', 'bass': 'F#'}], [{'root': 'E', 'quality': 'minor'}], [cMajor]];
    context.song = {
        'beatsPerBar': 2,
        'stepsPerBeat': 2,
        'voices': {
            'bass': {'instrument': 'bass', 'volume': 0.8},
            'guitar': {'instrument': 'acousticGuitar', 'volume': 0.5},
            'lead': {'instrument': 'flute', 'volume': 0.5}
        },
        'drums': {'drums': {'volume': 1}},
        'sections': {
            'verse': {
                'chords': verseChords,
                'parts': {'bass': {'bars': bassBad}, 'guitar': {'bars': strum}, 'lead': {'bars': [sameBar, sameBar, sameBar, sameBar]}},
                'drums': {'drums': {'bars': [beat]}}
            },
            'bridge': {'chords': [[cMajor], [gMajor]], 'parts': {'bass': {'bars': bassGood.slice(2)}}, 'drums': {}},
            'ending': {'chords': [[gMajor]], 'parts': {'bass': {'bars': [bassGood[0]]}, 'guitar': {'bars': [strum[0]]}}, 'drums': {}}
        }
    };
    assert.deepEqual(songFacts(context), [
        'The voices of each section (that play a note in it): verse - bass, guitar, lead, drums; bridge - bass; ending - bass, guitar',
        'The voice "bass" plays ["G1"] first in a bar of the chord D/F# (D F# A) - section "verse", bar 2',
        'The voice "guitar" plays ["D3","F3","A3"] in a bar of the chord D/F# (D F# A) - section "verse", bar 2',
        'The voice "guitar" plays ["C3","F3","G3"] in a bar of the chord C (C E G) - section "verse", bar 4',
        'The voice "bass" plays ["C2","G2"] first in a bar of the chord G (G B D) - section "bridge", bar 2'
    ]);

    // The bass and the chords agree with the sections' chords - the same bars don't agree with other chords
    const {sections} = context.song;
    const tune = [
        [[['B4'], ['C5']], [['D5'], ['F5']]], [[['A4'], ['-']], [['F#4'], []]], [[['G4'], ['B4']], [['E5'], ['-']]],
        [[['E4'], ['G4']], [['C5'], ['E5']]]
    ];
    sections.verse = {
        'chords': verseChords,
        'parts': {'bass': {'bars': bassGood}, 'lead': {'bars': tune}},
        'drums': {'drums': {'bars': [beat]}}
    };
    sections.bridge = {'chords': [[cMajor], [gMajor]], 'parts': {}, 'drums': {}};
    sections.ending = {'chords': [[gMajor]], 'parts': {}, 'drums': {}};
    assert.deepEqual(songFacts(context), [
        'The voices of each section (that play a note in it): verse - bass, lead, drums; bridge - no voices; ending - no voices',
        'The voice "guitar" plays in no section - the song is planned with it. Write its part.',
        "The bass notes and the chords agree with the sections' chords"
    ]);
    sections.chorus = {'chords': [[cMajor], [cMajor], [cMajor], [cMajor]], 'parts': {'bass': {'bars': bassGood}}, 'drums': {}};
    assert.equal(songFacts(context)[2], 'The voice "bass" plays ["F#2"] first in a bar of the chord C (C E G) - section "chorus", bar 2');

    // A bar's chords split it - a note is checked against the chord that's played at its beat
    const chorusChords = [[gMajor, cMajor], [cMajor], [cMajor], [cMajor]];
    sections.chorus = {'chords': chorusChords, 'parts': {'bass': {'bars': [[[['G1'], ['-']], [['A1'], ['-']]]]}}, 'drums': {}};
    assert.equal(songFacts(context)[2], "The bass notes and the chords agree with the sections' chords");
    sections.chorus = {'chords': chorusChords, 'parts': {'guitar': {'bars': [[[[], []], [['G3', 'B3', 'D4'], ['-']]]]}}, 'drums': {}};
    assert.equal(
        songFacts(context)[1],
        'The voice "guitar" plays ["G3","B3","D4"] in a bar of the chord C (C E G) - section "chorus", bar 1'
    );

    // A bar that has no chords isn't checked, and notes of a chord agree with any chord
    sections.chorus = {'chords': [[], [], [], []], 'parts': {'bass': {'bars': bassGood}}, 'drums': {}};
    assert.equal(songFacts(context)[2], "The bass notes and the chords agree with the sections' chords");
    sections.chorus = {
        'chords': [[cMajor], [gMajor], [cMajor], [gMajor]],
        'parts': {
            'bass': {'low': 'E1', 'bars': [[[['root'], ['-']], [['fifth'], ['-']]]]},
            'guitar': {'low': 'C3', 'bars': [[[['chord'], ['-']], [['chord'], ['-']]]]}
        },
        'drums': {}
    };
    const tunelessText = (sectionText) => `No voice plays a melody in ${sectionText} - each voice there repeats a bar or two, or the ` +
        "rhythm of one bar. A melody has a bar for each of its section's bars, and its rhythm changes from bar to bar - long notes and " +
        'short ones, rests, and a line that rises and falls.';
    assert.deepEqual(songFacts(context), [
        'The voices of each section (that play a note in it): verse - bass, lead, drums; bridge - no voices; ending - no voices; ' +
            'chorus - bass, guitar',
        "The bass notes and the chords agree with the sections' chords",
        tunelessText('"chorus"')
    ]);
    delete sections.chorus;

    // A section whose voices repeat the rhythm of one bar, or a bar or two, has no melody
    const repeatBar = [[['C5'], ['E5']], [['G5'], ['-']]];
    sections.verse.parts.lead = {'bars': [repeatBar, repeatBar, repeatBar, repeatBar]};
    assert.equal(songFacts(context)[3], tunelessText('"verse"'));
    sections.verse.parts.lead = {
        'low': 'C4', 'bars': [[[['root'], ['third']], [['fifth'], []]], [[['chord1'], []], [['chord2'], ['chord3']]]]
    };
    assert.deepEqual(
        songFacts(context).slice(2),
        ["The bass notes and the chords agree with the sections' chords", tunelessText('"verse"')]
    );

    // Voices that play in no section - a part of rests (and holds) doesn't play
    sections.verse.parts.guitar = {'bars': [[[[], ['-']], [[], []]]]};
    context.song.voices.pad = {'instrument': 'strings', 'volume': 0.5};
    assert.equal(
        songFacts(context)[1],
        'The voices "guitar", "pad" play in no section - the song is planned with them. Write their parts.'
    );
    delete context.song.voices.pad;

    // At most 8 notes that don't agree with the chords are reported
    const badBars = ['C#1', 'D#1', 'F1', 'G#1', 'A#1', 'C#2', 'D#2', 'F2', 'G#2', 'A#2'].map((note) => [[[note], ['-']], [['-'], ['-']]]);
    sections.verse = {'chords': badBars.map(() => [cMajor]), 'parts': {'bass': {'bars': badBars}}, 'drums': {}};
    const facts = songFacts(context);
    assert.equal(facts.length, 10);
    assert.equal(facts[2], 'The voice "bass" plays ["C#1"] first in a bar of the chord C (C E G) - section "verse", bar 1');
    assert.equal(facts[9], 'The voice "bass" plays ["F2"] first in a bar of the chord C (C E G) - section "verse", bar 8');

    // The reminders of a song's writing - a section has a part for each voice that plays in it
    const reminderContext = {
        ...context,
        'concept': {'beatsPerBar': 3, 'stepsPerBeat': 2},
        'construction': {
            'sections': {
                'verse': {'purpose': '', 'chords': [[gMajor], [cMajor, gMajor, cMajor]]},
                'chorus': {'purpose': '', 'chords': [[cMajor], [gMajor], [cMajor]]},
                'ending': {'purpose': '', 'chords': [[cMajor]]}
            },
            'form': [
                {'section': 'verse', 'level': 'soft', 'rest': ['lead']},
                {'section': 'verse', 'level': 'loud', 'rest': []},
                {'section': 'ending', 'level': 'soft', 'rest': ['lead']}
            ]
        }
    };
    const accompanies = 'A voice that accompanies (the bass, the chords, the drums) has a bar or two that repeat, and the voice that ' +
        "plays the melody has a bar of pitches for each of its section's bars.";
    assert.deepEqual(songReminders(reminderContext), [
        'The instrument voices (in "parts") are lead, and the drum voices (in "drums") are drums.',
        'The notes have these 3 sections, and no others: verse, chorus, ending. A section is written once, however many times the ' +
            'form plays it - the form plays it again, so there is no "verse2" for the second time that the verse is played.',
        'Section "verse" is 2 bars - G | C G C - it has a part for each of drums, lead.',
        'Section "chorus" is 3 bars - C | G | C - it has a part for each of drums, lead.',
        'Section "ending" is 1 bar - C - it has a part for each of drums.',
        'A bar is an array of 3 beats, and a beat is an array of 2 steps.',
        accompanies,
        "The chords' notes, for the melody, are G = G B D; C = C E G.",
        'Write the JSON compactly - a bar on one line, with no line breaks and no indentation within it.'
    ]);
    assert.deepEqual(sectionVoices(reminderContext, 'verse'), ['drums', 'lead']);
    assert.deepEqual(sectionVoices(reminderContext, 'ending'), ['drums']);
    assert.deepEqual(sectionVoices(reminderContext, 'chorus'), ['drums', 'lead']);

    // A revision's reminders are of the parts that are written again
    assert.deepEqual(songReminders(reminderContext, {'chorus': ['lead'], 'ending': ['drums', 'lead']}).slice(1, 3), [
        'Section "chorus" is 3 bars - C | G | C - write again its part for lead, and no other.',
        'Section "ending" is 1 bar - C - write again its part for drums, lead, and no other.'
    ]);

    // The reminders of a song of only drums, of a step to a beat
    reminderContext.concept.stepsPerBeat = 1;
    reminderContext.instruments = {'voices': {'drums': {'instrument': 'drums', 'volume': 1, 'use': 'Keeps time'}}};
    reminderContext.construction = {'sections': {'verse': {'purpose': '', 'chords': [[gMajor]]}}, 'form': []};
    assert.deepEqual(songReminders(reminderContext), [
        'The instrument voices (in "parts") are none, and the drum voices (in "drums") are drums.',
        'The notes have the section: verse. A section is written once, however many times the form plays it - the form plays it ' +
            'again, so there is no "verse2" for the second time that the verse is played.',
        'Section "verse" is 1 bar - G - it has a part for each of drums.',
        'A bar is an array of 3 beats, and a beat is an array of 1 step.',
        accompanies,
        "The chords' notes, for the melody, are G = G B D.",
        'Write the JSON compactly - a bar on one line, with no line breaks and no indentation within it.'
    ]);
    reminderContext.instruments = {'voices': {'lead': {'instrument': 'flute', 'volume': 1, 'use': 'The tune'}}};
    assert.equal(
        songReminders(reminderContext)[0],
        'The instrument voices (in "parts") are lead, and the drum voices (in "drums") are none.'
    );
});


test('Skill.notesSchema, Skill.songFormat', () => {
    // The schema of a song's notes is the song's own - its sections, each's length, and a part for each voice that plays
    // in it - bars of the song's beats and steps
    let schema = JSON.parse(skill.notesSchema(testSkillContext('Song')));
    assert.deepEqual(schema.required, ['sections']);
    const {sections} = schema.properties;
    assert.deepEqual(sections.required, ['verse']);
    assert.equal(sections.additionalProperties, false);
    const {verse} = sections.properties;
    assert.deepEqual(verse.required, ['bars', 'parts', 'drums']);
    assert.deepEqual(verse.properties.bars, {'type': 'integer', 'enum': [1]});
    const {parts} = verse.properties;
    assert.deepEqual([Object.keys(parts.properties), parts.required, parts.additionalProperties], [['lead'], ['lead'], false]);
    const lead = parts.properties.lead.anyOf;
    assert.equal(lead.length, 2);

    // An instrument voice's part of pitches - its instrument's notes (and "-") - which has no more bars than its section
    const [chordPart, pitchPart] = lead;
    assert.deepEqual([Object.keys(pitchPart.properties), pitchPart.required], [['bars', 'first', 'last'], ['bars']]);
    const {bars} = pitchPart.properties;
    assert.deepEqual([bars.minItems, bars.maxItems], [1, 1]);
    const bar = bars.items;
    assert.deepEqual([bar.minItems, bar.maxItems], [2, 2]);
    const beat = bar.items;
    assert.deepEqual([beat.minItems, beat.maxItems], [1, 1]);
    const notes = beat.items.items.enum;
    assert.deepEqual(notes.slice(0, 4), ['-', 'E0', 'F0', 'F#0']);
    assert.equal(notes.at(-1), 'E#8');
    assert.deepEqual(pitchPart.properties.last, bar);

    // Its part of notes of a chord - its low note is a note of its instrument, and its bars' notes are notes of a chord
    assert.deepEqual([Object.keys(chordPart.properties), chordPart.required], [['low', 'bars', 'first', 'last'], ['low', 'bars']]);
    const lows = chordPart.properties.low.enum;
    assert.deepEqual([lows[0], lows.at(-1)], ['A0', 'E#7']);
    const chordBars = chordPart.properties.bars;
    assert.deepEqual([chordBars.minItems, chordBars.maxItems], [1, 1]);
    const chordBar = chordBars.items;
    assert.deepEqual([chordBar.minItems, chordBar.maxItems], [2, 2]);
    assert.deepEqual(chordBar.items.items, {
        'type': 'array',
        'items': {'type': 'string', 'enum': [
            '-', 'root', 'third', 'fifth', 'sixth', 'seventh', 'octave', 'bass', 'chord', 'chord1', 'chord2', 'chord3', 'chord4'
        ]},
        'maxItems': 6
    });
    assert.deepEqual(chordPart.properties.first, chordBar);

    // A drum voice's part - bars of drum sounds
    const drumPart = verse.properties.drums.properties.drums;
    assert.deepEqual([Object.keys(drumPart.properties), drumPart.required], [['bars', 'first', 'last'], ['bars']]);
    const drumStep = drumPart.properties.bars.items.items.items;
    assert.deepEqual([drumStep.type, drumStep.items.enum.slice(0, 3), drumStep.items.enum.length, drumStep.maxItems], [
        'array', ['kick', 'kick808', 'snare'], 26, 4
    ]);

    // A voice whose instrument plays one note at a time has one note at a step
    const singleContext = testSkillContext('Song');
    singleContext.instruments.voices.lead.instrument = 'flute';
    const singleVerse = JSON.parse(skill.notesSchema(singleContext, null)).properties.sections.properties.verse;
    for (const singlePart of singleVerse.properties.parts.properties.lead.anyOf) {
        assert.equal(singlePart.properties.bars.items.items.items.maxItems, 1);
    }

    // The sections are in the order they're written in - a part of notes of a chord is 4 bars at most
    let context = testSkillNotesContext();
    for (const sectionName of ['outro', 'tag']) {
        context.construction.sections[sectionName].chords = [[], [], [], [], [], [], [], []];
    }
    schema = JSON.parse(skill.notesSchema(context));
    let sectionsProperties = schema.properties.sections.properties;
    assert.deepEqual(Object.keys(sectionsProperties), ['verse', 'outro', 'tag']);
    let outroLead = sectionsProperties.outro.properties.parts.properties.lead.anyOf;
    assert.equal(outroLead[0].properties.bars.maxItems, 4);
    let outroBars = outroLead[1].properties.bars;
    assert.deepEqual([outroBars.minItems, outroBars.maxItems], [1, 8]);

    // A part of pitches has a bar for each of its section's bars, unless the section's chords repeat - a drum voice's
    // part has no chords to follow
    const cMajor = {'root': 'C', 'quality': 'major'};
    const gMajor = {'root': 'G', 'quality': 'major'};
    context.construction.sections.outro.chords = [[cMajor], [cMajor], [gMajor], [cMajor], [cMajor], [cMajor], [gMajor], [gMajor]];
    schema = JSON.parse(skill.notesSchema(context));
    const outro = schema.properties.sections.properties.outro.properties;
    outroLead = outro.parts.properties.lead.anyOf;
    outroBars = outroLead[1].properties.bars;
    assert.deepEqual([outroBars.minItems, outroBars.maxItems], [8, 8]);
    assert.equal(outroLead[0].properties.bars.minItems, 1);
    const outroDrums = outro.drums.properties.drums.properties.bars;
    assert.deepEqual([outroDrums.minItems, outroDrums.maxItems], [1, 8]);
    assert.equal(chordsRepeat([[cMajor], [gMajor], [cMajor], [gMajor]], 2), true);
    assert.equal(chordsRepeat([[cMajor], [gMajor], [cMajor], [gMajor]], 1), false);
    assert.equal(chordsRepeat([[cMajor], [gMajor], [cMajor], [gMajor]], 4), false);
    assert.equal(chordsRepeat([[cMajor], [cMajor], [cMajor]], 2), false);
    assert.equal(chordsRepeat([[cMajor], [cMajor], [cMajor]], 1), true);
    assert.equal(chordsRepeat([[cMajor], [{'quality': 'major', 'root': 'C'}]], 1), true);

    // A voice that rests whenever a section is played has no part in the section
    context.construction.form.push({'section': 'tag', 'level': 'soft', 'rest': ['lead']});
    context.construction.form[1].rest = ['drums'];
    schema = JSON.parse(skill.notesSchema(context));
    sectionsProperties = schema.properties.sections.properties;
    assert.deepEqual(sectionsProperties.outro.properties.drums.required, []);
    assert.deepEqual(sectionsProperties.outro.properties.parts.required, ['lead']);
    assert.deepEqual(sectionsProperties.tag.properties.parts.required, ['lead']);

    // The most tokens of a step's reply - a song's notes have as many as the song has steps of its voices
    assert.equal(songTokens('concept', testSkillContext('Song')), 8192);
    assert.equal(songTokens('writing', testSkillContext('Song')), 8192 + 1 * 2 * 1 * 2 * 8);
    assert.equal(songTokens('revision', testSkillNotesContext()), 8192 + 5 * 2 * 1 * 2 * 8);

    // The writing steps' format is the notes' schema, and the other steps' formats are their models'
    context = testSkillContext('Song');
    assert.equal(skill.songFormat('writing', context), skill.notesSchema(context));
    assert.equal(skill.songFormat('writing', context), skill.notesSchema(context, null));

    // A revision's notes have only the parts that the review's changes are to
    context = testSkillNotesContext();
    context.review = {'review': 'Plain', 'changes': [
        {'section': 'tag', 'voice': 'lead', 'change': 'Vary the tune'},
        {'section': 'verse', 'voice': 'drums', 'change': 'Add a fill'},
        {'section': 'tag', 'voice': 'lead', 'change': 'End on the root'}
    ]};
    assert.deepEqual(revisionParts(context), {'verse': ['drums'], 'tag': ['lead']});
    assert.deepEqual(Object.keys(revisionParts(context)), ['verse', 'tag']);
    assert.equal(skill.songFormat('revision', context), skill.notesSchema(context, {'verse': ['drums'], 'tag': ['lead']}));
    const revision = JSON.parse(skill.songFormat('revision', context)).properties.sections;
    assert.deepEqual(revision.required, ['verse', 'tag']);
    const revisionVerse = revision.properties.verse.properties;
    assert.deepEqual([revisionVerse.parts.required, revisionVerse.drums.required], [[], ['drums']]);
    const revisionTag = revision.properties.tag.properties;
    assert.deepEqual([revisionTag.parts.required, revisionTag.drums.required], [['lead'], []]);
    assert.deepEqual(revisionParts(testSkillContext('Song')), {});
    assert.deepEqual(revisionParts({...testSkillContext('Song'), 'review': null}), {});

    // A review's change is to the part of a voice that plays in a section
    context.construction.form.push({'section': 'outro', 'level': 'soft', 'rest': ['lead']});
    context.construction.form[1].rest = ['lead'];
    const review = JSON.parse(skill.songFormat('review', context)).properties;
    assert.deepEqual([review.changes.type, review.changes.maxItems], ['array', 4]);
    assert.deepEqual(review.changes.items, {'anyOf': [['verse', ['drums', 'lead']], ['outro', ['drums']], ['tag', ['drums', 'lead']]].map(
        ([sectionName, voiceNames]) => ({
            'type': 'object',
            'properties': {
                'section': {'type': 'string', 'enum': [sectionName]},
                'voice': {'type': 'string', 'enum': voiceNames},
                'change': {'type': 'string', 'minLength': 1, 'maxLength': 1000}
            },
            'required': ['section', 'voice', 'change'],
            'additionalProperties': false
        })
    )});
    assert.deepEqual(
        skill.songValidate('review', context, {'review': 'Plain', 'changes': [
            {'section': 'verse', 'voice': 'lead', 'change': 'Vary the tune'},
            {'section': 'bridge', 'voice': 'lead', 'change': 'Vary the tune'},
            {'section': 'outro', 'voice': 'lead', 'change': 'Vary the tune'},
            {'section': 'tag', 'voice': 'horns', 'change': 'Add a stab'}
        ]}),
        [
            'Change 2 is to the section "bridge", which is not one of the song\'s sections (verse, outro, tag)',
            'Change 3 is to the voice "lead" in the section "outro" - the voices that play in it are drums',
            'Change 4 is to the voice "horns" in the section "tag" - the voices that play in it are drums, lead'
        ]
    );

    // A song whose voices all rest in a section has no change to it
    const restContext = testSkillContext('Song');
    for (const entry of restContext.construction.form) {
        entry.rest = ['drums', 'lead'];
    }
    assert.deepEqual(JSON.parse(skill.songFormat('review', restContext)).properties.changes.items.anyOf, []);

    // A bar of the rough construction has as many chords as split it evenly, and the voices that rest in its form are
    // the song's
    assert.equal(skill.songFormat('instruments', context), typeSchema(skill.types, 'SongInstruments'));
    const construction = JSON.parse(skill.songFormat('construction', context)).properties;
    const entry = construction.form.items;
    assert.deepEqual(entry.required, ['section', 'level', 'rest']);
    assert.deepEqual(entry.properties.rest, {'type': 'array', 'items': {'type': 'string', 'enum': ['drums', 'lead']}, 'maxItems': 2});
    const chordSchema = JSON.parse(typeSchema(skill.types, 'Chord'));
    assert.deepEqual(construction.sections.additionalProperties.properties.chords.items, {'anyOf': [
        {'type': 'array', 'items': chordSchema, 'minItems': 1, 'maxItems': 1},
        {'type': 'array', 'items': chordSchema, 'minItems': 2, 'maxItems': 2}
    ]});
});


test('replyError', () => {
    // A bracket that closes what the other kind of bracket opened, and a bracket that closes nothing - the error says
    // where, and what's before it
    assert.equal(
        replyError('{"sections": {"verse": {"bars": [[["C4"]], "drums": {}}}}'),
        'The reply is not JSON - at character 55, "}" closes the array "bars", which "[" opened. It follows: ' +
            '{"sections": {"verse": {"bars": [[["C4"]], "drums": {}}'
    );
    assert.equal(
        replyError('{"a": {"b": [1, 2}}'),
        'The reply is not JSON - at character 18, "}" closes the array "b", which "[" opened. It follows: {"a": {"b": [1, 2}'
    );
    assert.equal(replyError('{"a": [1]]}'), 'The reply is not JSON - at character 10, "]" closes the object, which "{" opened. It ' +
        'follows: {"a": [1]]');
    assert.equal(replyError('{"a": 1}}'), 'The reply is not JSON - at character 9, "}" closes nothing. It follows: {"a": 1}}');
    assert.equal(
        replyError(`{"a": "${'b'.repeat(80)}"}]`),
        `The reply is not JSON - at character 90, "]" closes nothing. It follows: ${'b'.repeat(58)}"}]`
    );

    // A bracket within a string isn't the reply's structure
    assert.equal(replyError('{"a": "}]", "b": "\\"]"}}'), 'The reply is not JSON - at character 24, "}" closes nothing. It follows: ' +
        '{"a": "}]", "b": "\\"]"}}');

    // The objects and the arrays that are never closed - with the hint of how the objects nest
    assert.equal(replyError('{"a": [1, 2'), 'The reply is not JSON - these 2 are never closed: the object, the array "a". Close each ' +
        'where it ends.');
    assert.equal(replyError('{"a": 1'), 'The reply is not JSON - this is never closed: the object. Close each where it ends.');
    const sections = Array.from({'length': 9}, (unused, ixSection) => `"section${ixSection}": {"bars": 1`);
    assert.equal(
        replyError(`{"sections": {${sections.join(', ')}}}`, notesHint),
        'The reply is not JSON - these 9 are never closed: the object, the object "sections", the object "section0", the object ' +
            '"section1", the object "section2", the object "section3", the object "section4", the object "section5", and 1 more. ' +
            'Close each where it ends. A section is {"bars": ..., "parts": {...}, "drums": {...}} - close "parts" with "}" before ' +
            '"drums", and the section with "}" after "drums".'
    );
    assert.equal(replyError('{"a": 1}}', 'A hint.').endsWith('It follows: {"a": 1}} A hint.'), true);

    // What the JSON parser says - and a reply that is JSON, but not an object
    assert.equal(replyError('{"a": [1, 2,]}', 'A hint.').startsWith('The reply is not JSON - '), true);
    assert.equal(replyError('{"a": [1, 2,]}', 'A hint.').endsWith('A hint.'), false);
    assert.equal(replyError('I cannot do that.').startsWith('The reply is not JSON - '), true);
    assert.equal(replyError('[1, 2]'), 'The reply is not a JSON object');
    assert.equal(replyError('"text"'), 'The reply is not a JSON object');
});


test('replyParse', () => {
    // A reply that's a JSON object
    assert.deepEqual(replyParse('{"a": {"b": "}"}}'), {'reply': {'a': {'b': '}'}}, 'text': '{"a": {"b": "}"}}', 'repairs': []});

    // A reply that has text around its JSON object
    assert.deepEqual(replyParse('```json\n{"a": 1}\n```'), {'reply': {'a': 1}, 'text': '{"a": 1}', 'repairs': ['text']});
    assert.deepEqual(replyParse('{"a": 1} Done.'), {'reply': {'a': 1}, 'text': '{"a": 1}', 'repairs': ['text']});
    assert.deepEqual(replyParse(' \n{"a": 1}\n'), {'reply': {'a': 1}, 'text': '{"a": 1}', 'repairs': []});

    // The closing braces that a reply left out - the braces of its strings aren't counted
    assert.deepEqual(replyParse('{"a": {"b": "{ \\" {"}'), {
        'reply': {'a': {'b': '{ " {'}}, 'text': '{"a": {"b": "{ \\" {"}', 'repairs': ['braces']
    });
    assert.deepEqual(replyParse('Here: {"a": {"b": {"c": 1}'), {
        'reply': {'a': {'b': {'c': 1}}}, 'text': '{"a": {"b": {"c": 1}', 'repairs': ['text', 'braces']
    });

    // A reply that has no JSON object, that isn't JSON, and that's cut off
    assert.deepEqual(replyParse('I cannot do that.'), {'reply': null, 'text': 'I cannot do that.', 'repairs': []});
    assert.deepEqual(replyParse('} {'), {'reply': null, 'text': '} {', 'repairs': []});
    assert.deepEqual(replyParse('The song: {title} - '), {'reply': null, 'text': '{title}', 'repairs': []});
    assert.deepEqual(replyParse('{"a": {"b": {"c": {"d": {"e": 1}'), {
        'reply': null, 'text': '{"a": {"b": {"c": {"d": {"e": 1}', 'repairs': []
    });

    // Brackets that don't match are balanced
    assert.deepEqual(replyParse('{"a": [[1, 2], "b": 3}'), {
        'reply': {'a': [[1, 2]], 'b': 3}, 'text': '{"a": [[1, 2], "b": 3}', 'repairs': ['brackets']
    });
    assert.deepEqual(replyParse('{"a": {"b": [1]], "c": {"d": 2}'), {
        'reply': {'a': {'b': [1], 'c': {'d': 2}}}, 'text': '{"a": {"b": [1]], "c": {"d": 2}', 'repairs': ['brackets', 'braces']
    });

    // Each repair has a title
    assert.deepEqual(Object.keys(repairs), ['text', 'brackets', 'braces', 'bars', 'nested', 'empty', 'lengths']);
});


test('replyBalance', () => {
    // Brackets that match
    for (const text of ['{"a": [1, {"b": []}], "c": "]}"}', 'No brackets', '']) {
        assert.equal(replyBalance(text), text);
    }

    // "}" where arrays are open, in an object - the arrays are closed first: a key, the object's end, or the reply's end
    // follows
    assert.equal(replyBalance('{"a": {"b": [[1, 2], "c": 3}}'), '{"a": {"b": [[1, 2]], "c": 3}}');
    assert.equal(replyBalance('{"a": {"b": [[1, 2}}'), '{"a": {"b": [[1, 2]]}}');
    assert.equal(replyBalance('{"a": [[1, 2}'), '{"a": [[1, 2]]}');

    // "}" where an array is open, in an array - the "}" is left out: a value, or the array's end, follows
    assert.equal(replyBalance('{"a": [{"b": 1}}, {"b": 2}]}'), '{"a": [{"b": 1}, {"b": 2}]}');
    assert.equal(replyBalance('{"a": [{"b": 1}}, "c", "d"]}'), '{"a": [{"b": 1}, "c", "d"]}');
    assert.equal(replyBalance('{"a": [{"b": 1}}]}'), '{"a": [{"b": 1}]}');
    assert.equal(replyBalance('{"a": [{"b": 1}}, 2]}'), '{"a": [{"b": 1}, 2]}');

    // "]" where an object is open, in an object - the "]" is left out
    assert.equal(replyBalance('{"a": {"b": [1]], "c": 2}}'), '{"a": {"b": [1], "c": 2}}');
    assert.equal(replyBalance('{"a": {"b": [1]]}}'), '{"a": {"b": [1]}}');
    assert.equal(replyBalance('{"a": [{"b": [1]], "c": 2}]}'), '{"a": [{"b": [1], "c": 2}]}');

    // "]" where objects are open, in an array - the objects are closed first
    assert.equal(replyBalance('{"a": [[{"b": {"c": 1], [2]]}'), '{"a": [[{"b": {"c": 1}}], [2]]}');
    assert.equal(replyBalance('{"a": [[{"b": 1]]}'), '{"a": [[{"b": 1}]]}');

    // A closing bracket where nothing is open, or nothing that it closes, is left out
    assert.equal(replyBalance('{"a": 1}}'), '{"a": 1}');
    assert.equal(replyBalance('{"a": 1}]'), '{"a": 1}');
    assert.equal(replyBalance('{"a": 1], [2]}'), '{"a": 1, [2]}');
});


test('notesRepair', () => {
    const context = testSkillContext('Song');
    const notes = testSkillWriting();
    const notesText = JSON.stringify(notes);
    assert.equal(notesText, '{"sections":{"verse":{"bars":1,"parts":{"lead":{"bars":[[[["C4"]],[["-"]]]]}},"drums":{"drums":{"bars":' +
        '[[[["kick"]],[["hihat"]]]]}}}}}');

    // Notes that need no repair
    assert.deepEqual(notesRepair(notesText, context), {'reply': notes, 'repairs': []});
    assert.deepEqual(notesRepair(JSON.stringify(notes, null, 4), context), {'reply': notes, 'repairs': []});

    // A reply that isn't JSON
    assert.equal(notesRepair('I cannot do that.', context), null);
    assert.equal(notesRepair('} {', context), null);
    assert.equal(notesRepair('{"sections": {verse}}', context), null);

    // A part's bars are nested again - a bar that's closed once too often, bars that aren't bars of beats, and bars
    // that are too deep - and what's around the reply's object, its brackets, and its end
    const lead = (barsText) => `{"sections":{"verse":{"bars":1,"parts":{"lead":{"bars":${barsText}}},"drums":{"drums":{"bars":` +
        '[[[["kick"]],[["hihat"]]]]}}}}}';
    assert.deepEqual(notesRepair(lead('[[[["C4"]],[["-"]]]]]'), context), {'reply': notes, 'repairs': ['bars']});
    assert.deepEqual(notesRepair(lead('[["C4"],["-"]]'), context), {'reply': notes, 'repairs': ['bars']});
    assert.deepEqual(notesRepair(lead('[[[[["C4"]],[["-"]]]]]'), context), {'reply': notes, 'repairs': ['bars']});
    assert.deepEqual(
        notesRepair(`\`\`\`json\n${lead('[[[["C4"]],[["-"]]')}\n\`\`\``, context), {'reply': notes, 'repairs': ['text', 'bars']}
    );
    assert.deepEqual(notesRepair(`${lead('[[[["C4"]],[["-"]]]]')} Done.`, context), {'reply': notes, 'repairs': ['text']});
    const long = structuredClone(notes);
    long.sections.verse.parts.lead.bars = [[[['C4', 'E4']], [[]]], [[['D4']], [['-']]]];
    assert.deepEqual(notesRepair(lead('[[[["C4", "E4"]], [[]]]], [[["D4"]], [["-"]]]'), context), {'reply': long, 'repairs': ['bars']});

    // The bars of a part that aren't a whole number of bars, and the bars of a part that has no steps, are as they are
    const odd = structuredClone(notes);
    odd.sections.verse.parts.lead.bars = [[['C4']], [['-']], [['D4']]];
    assert.deepEqual(notesRepair(lead('[[["C4"]],[["-"]],[["D4"]]]'), context), {'reply': odd, 'repairs': []});
    odd.sections.verse.parts.lead.bars = [[[1]]];
    assert.deepEqual(notesRepair(lead('[[[1]]]'), context), {'reply': odd, 'repairs': []});
    odd.sections.verse.parts.lead.bars = 'none';
    assert.deepEqual(notesRepair(lead('"none"'), context), {'reply': odd, 'repairs': []});
    assert.deepEqual(notesRepair('{"bars": "bars", "first": 1}', context), {'reply': {'bars': 'bars', 'first': 1}, 'repairs': []});

    // A part's first bar and its last bar are a bar - they're as they are if they aren't
    const fill = structuredClone(notes);
    Object.assign(fill.sections.verse.drums.drums, {'first': [[['crash']], [['kick']]], 'last': [[['snare']], [['snare']]]});
    const drums = (membersText) => '{"sections":{"verse":{"bars":1,"parts":{"lead":{"bars":[[[["C4"]],[["-"]]]]}},"drums":{"drums":' +
        `{"bars":[[[["kick"]],[["hihat"]]]],${membersText}}}}}}`;
    assert.deepEqual(
        notesRepair(drums('"first":[[[["crash"]],[["kick"]]]],"last":[["snare"],["snare"]]'), context),
        {'reply': fill, 'repairs': ['bars']}
    );
    fill.sections.verse.drums.drums.first = [[[['crash']], [['kick']]], [[['crash']], [['kick']]]];
    assert.deepEqual(
        notesRepair(drums('"first":[[[["crash"]],[["kick"]]],[[["crash"]],[["kick"]]]],"last":[[["snare"]],[["snare"]]]'), context),
        {'reply': fill, 'repairs': []}
    );

    // Bars that end at the reply's end, and at a key that follows a bracket that isn't closed - what's open is closed
    const open = structuredClone(notes);
    open.sections.verse.drums = {};
    assert.deepEqual(
        notesRepair('{"sections":{"verse":{"bars":1,"parts":{"lead":{"bars":[[[["C4"]],[["-"]]', context),
        {'reply': open, 'repairs': ['braces', 'bars', 'empty']}
    );
    open.sections.verse.parts.lead.low = 'C3';
    assert.deepEqual(
        notesRepair('{"sections":{"verse":{"bars":1,"parts":{"lead":{"bars":[[[["C4"]],[["-"]],["low":"C3"}},"drums":{}}}}', context),
        {'reply': open, 'repairs': ['bars']}
    );

    // Brackets that don't match, outside of the bars
    assert.deepEqual(notesRepair(notesText.replace('"drums":{"drums"', '"drums":{]"drums"'), context), {
        'reply': notes, 'repairs': ['brackets']
    });
});


test('notesRepair, nested', () => {
    // A planned section that's nested in the section before it - or anywhere else - is one of the sections
    const context = testSkillNotesContext();
    const part = (note) => ({'bars': [[[[note]], [['-']]]]});
    const section = (bars, note) => ({bars, 'parts': {'lead': part(note)}, 'drums': {'drums': part('kick')}});
    const notes = {'sections': {'verse': section(1, 'C4'), 'outro': section(2, 'D4'), 'tag': section(2, 'E4')}};
    const sectionText = (bars, note) => JSON.stringify(section(bars, note)).slice(0, -1);
    assert.deepEqual(
        notesRepair(`{"sections":{"verse":${sectionText(1, 'C4')},"outro":${sectionText(2, 'D4')},"tag":${sectionText(2, 'E4')}`, context),
        {'reply': notes, 'repairs': ['braces', 'nested']}
    );
    assert.deepEqual(
        notesRepair(
            `{"sections":{"verse":${sectionText(1, 'C4')}}},"outro":${sectionText(2, 'D4')}},"tag":${sectionText(2, 'E4')}}}`, context
        ),
        {'reply': notes, 'repairs': ['nested']}
    );

    // What's nested isn't a planned section, isn't an object, or is one of the sections already
    const other = {'sections': {
        'verse': {...section(1, 'C4'), 'coda': section(2, 'D4'), 'tag': 2, 'outro': section(2, 'F4')}, 'outro': section(2, 'D4')
    }};
    assert.deepEqual(notesRepair(JSON.stringify(other), context), {'reply': other, 'repairs': []});

    // The notes have no sections, or sections that aren't objects
    assert.deepEqual(notesRepair('{"notes": {"tag": {"bars": 2}}}', context), {'reply': {'notes': {'tag': {'bars': 2}}}, 'repairs': []});
    assert.deepEqual(notesRepair('{"sections": {"verse": 1}}', context), {'reply': {'sections': {'verse': 1}}, 'repairs': []});

    // A section that's named as a voice is isn't looked for
    context.construction.sections.lead = context.construction.sections.tag;
    const voiceNamed = {'sections': {'verse': section(1, 'C4')}};
    assert.deepEqual(notesRepair(JSON.stringify(voiceNamed), context), {'reply': voiceNamed, 'repairs': []});
});


test('notesRepair, drums', () => {
    const context = testSkillContext('Song');
    const notes = testSkillWriting();
    const {lead} = notes.sections.verse.parts;
    const {drums} = notes.sections.verse.drums;
    const repair = (section) => notesRepair(JSON.stringify({'sections': {'verse': {'bars': 1, ...section}}}), context);

    // A section's drums that are nested in its parts are its drums - its "drums", or a drum voice's part
    assert.deepEqual(repair({'parts': {lead, 'drums': {drums}}}), {'reply': notes, 'repairs': ['nested', 'empty']});
    assert.deepEqual(repair({'parts': {lead, drums}}), {'reply': notes, 'repairs': ['nested', 'empty']});
    assert.deepEqual(repair({'parts': {lead, drums}, 'drums': {}}), {'reply': notes, 'repairs': ['nested']});

    // A section that has no parts, or no drums, has none
    assert.deepEqual(repair({'drums': {drums}}), {
        'reply': {'sections': {'verse': {'bars': 1, 'drums': {drums}, 'parts': {}}}}, 'repairs': ['empty']
    });
    assert.deepEqual(repair({'parts': {lead}}), {
        'reply': {'sections': {'verse': {'bars': 1, 'parts': {lead}, 'drums': {}}}}, 'repairs': ['empty']
    });

    // A planned section that has no length has its plan's - a section that isn't planned has none
    const noLength = (sections) => notesRepair(JSON.stringify({sections}), context);
    assert.deepEqual(noLength({'verse': {'parts': {lead}, 'drums': {drums}}}), {'reply': notes, 'repairs': ['lengths']});
    assert.deepEqual(noLength({'coda': {'parts': {lead}, 'drums': {drums}}}), {
        'reply': {'sections': {'coda': {'parts': {lead}, 'drums': {drums}}}}, 'repairs': []
    });

    // The section has the drum voice's part already, or its parts (or its drums) aren't an object
    const both = {'parts': {lead, 'drums': lead}, 'drums': {drums}};
    assert.deepEqual(repair(both), {'reply': {'sections': {'verse': {'bars': 1, ...both}}}, 'repairs': []});
    const others = [{'parts': 1, 'drums': {drums}}, {'parts': {lead, drums}, 'drums': 1}, {'parts': {lead, 'drums': 1}, 'drums': {}}];
    for (const section of others) {
        assert.deepEqual(repair(section), {'reply': {'sections': {'verse': {'bars': 1, ...section}}}, 'repairs': []});
    }

    // The drums' other voices are nested, too - a voice that the section's drums have is theirs
    context.instruments.voices.shaker = {'instrument': 'drums', 'volume': 1, 'use': 'Shakes'};
    const shaker = {'bars': [[[['shaker']], [['shaker']]]]};
    assert.deepEqual(repair({'parts': {lead, 'drums': {drums, shaker}}, 'drums': {'shaker': drums}}), {
        'reply': {'sections': {'verse': {'bars': 1, 'parts': {lead}, 'drums': {'shaker': drums, drums}}}}, 'repairs': ['nested']
    });

    // A voice named "drums" that isn't a drum voice has its part - and "drums" that isn't a voice is the section's drums
    context.instruments.voices.drums.instrument = 'piano';
    const piano = {'parts': {lead, 'drums': {'low': 'C3'}}, 'drums': {}};
    assert.deepEqual(repair(piano), {'reply': {'sections': {'verse': {'bars': 1, ...piano}}}, 'repairs': []});
    delete context.instruments.voices.drums;
    assert.deepEqual(repair({'parts': {lead, 'drums': {shaker}}}), {
        'reply': {'sections': {'verse': {'bars': 1, 'parts': {lead}, 'drums': {shaker}}}}, 'repairs': ['nested', 'empty']
    });
});


test('songRanges', () => {
    // A song's voices play notes of their instruments
    const song = testSong('Song');
    assert.deepEqual(songRanges(song), []);

    // A voice's notes may be a few semitones outside of its instrument's range
    const cMajor = {'root': 'C', 'quality': 'major'};
    song.voices = {
        'lead': {'instrument': 'flute', 'volume': 0.5},
        'bass': {'instrument': 'uprightBass', 'volume': 0.5},
        'pad': {'instrument': 'strings', 'volume': 0.5}
    };
    song.sections = {
        'verse': {
            'chords': [[cMajor]],
            'parts': {
                'lead': {'bars': [[[['E4', 'G3']], [['C7']]]]},
                'bass': {'bars': [[[['E1']], [['G0', 'F4']]]]},
                'pad': {'low': 'C3', 'bars': [[[['chord']], [['-']]]]}
            },
            'drums': {}
        },
        'bridge': {'chords': [[cMajor]], 'parts': {'lead': {'bars': [[[[]], [[]]]]}}, 'drums': {}}
    };
    assert.deepEqual(validateSong(song), []);
    assert.deepEqual(songRanges(song), []);

    // Voices whose notes are too low, and too high - a note of a chord is the chord's notes
    song.sections.verse.parts.lead = {'bars': [[[['F#3']], [['C7']]]]};
    song.sections.verse.parts.bass = {'low': 'A3', 'bars': [[[['root']], [['octave']]]]};
    assert.deepEqual(songRanges(song), [
        'Voice "lead" plays the note F#3 - the instrument "flute" plays from C4 to C7. Write its part higher.',
        'Voice "bass" plays the note C5 - the instrument "uprightBass" plays from C1 to C4. Write its part lower.'
    ]);
});


test('Skill.songRequest', () => {
    const context = testSkillContext('Song');
    const conceptText = 'The song\'s concept:\n\n{"title": "Song", "genre": "Test", "style": "childrens", "concept": "A held note over ' +
        'a drum beat", "key": {"tonic": "C", "mode": "major"}, "bpm": 60, "beatsPerBar": 2, "stepsPerBeat": 1, "seconds": 4}';
    const instrumentsText = 'The song\'s instruments:\n\n{"voices": {"drums": {"instrument": "drums", "volume": 1, "use": "Keeps time"}, ' +
        '"lead": {"instrument": "piano", "volume": 0.5, "use": "Plays the tune"}}}';
    const constructionSongText = "The song's rough construction:\n\n- verse (1 bar - C): The tune\n\nThe form: verse (loud), verse (loud)";
    const sectionsText = '- The notes have the section: verse. A section is written once, however many times the form plays it - ' +
        'the form plays it again, so there is no "verse2" for the second time that the verse is played.\n';
    const rememberText = 'Remember:\n\n- The instrument voices (in "parts") are lead, and the drum voices (in "drums") are drums.\n' +
        `${sectionsText}- Section "verse" is 1 bar - C - it has a part for each of drums, lead.\n` +
        '- A bar is an array of 2 beats, and a beat is an array of 1 step.\n' +
        '- A voice that accompanies (the bass, the chords, the drums) has a bar or two that repeat, and the voice that plays the melody ' +
        "has a bar of pitches for each of its section's bars.\n" +
        "- The chords' notes, for the melody, are C = C E G.\n" +
        '- Write the JSON compactly - a bar on one line, with no line breaks and no indentation within it.';
    const checkText = 'A check of the written song:\n\n- The voices of each section (that play a note in it): verse - lead, drums\n' +
        "- The bass notes and the chords agree with the sections' chords";

    // The steps of a new song - each has the replies of the steps before it
    assert.equal(skill.songRequest('concept', context), 'The song to write: A test song\n\nWrite the concept.');
    assert.equal(skill.songRequest('instruments', context), `The song to write: A test song\n\n${conceptText}\n\nWrite the instruments.`);
    assert.equal(
        skill.songRequest('construction', context),
        `The song to write: A test song\n\n${conceptText}\n\n${instrumentsText}\n\nThe song's length is 0:04 (4 seconds). At 60 ` +
            "beats per minute, with 2 beats in a bar, that is 2 bars of the form - a section's bars count each time the form plays it. " +
            'A minute of the song is 30 bars.\n\nWrite the rough construction.'
    );
    assert.equal(
        skill.songRequest('writing', context),
        `The song to write: A test song\n\n${conceptText}\n\n${instrumentsText}\n\n${constructionSongText}\n\n${rememberText}\n\n` +
            'Write the song.'
    );

    // The bars of a song's length, and of a minute of it
    const waltz = testSkillContext('Song');
    Object.assign(waltz.concept, {'bpm': 100, 'beatsPerBar': 3, 'seconds': 150});
    assert.equal(skill.songRequest('construction', waltz).includes(
        "The song's length is 2:30 (150 seconds). At 100 beats per minute, with 3 beats in a bar, that is 83 bars of the form - a " +
            "section's bars count each time the form plays it. A minute of the song is 33.3 bars."
    ), true);
    waltz.concept.seconds = 1;
    assert.equal(skill.songRequest('construction', waltz).includes("The song's length is 0:01 (1 seconds). At 100 beats per "), true);
    assert.equal(skill.songRequest('construction', waltz).includes('that is 1 bar of the form'), true);

    // The review and the revision have the song as it was written
    context.song = songNew(context, testSkillWriting());
    context.review = {'review': 'Too plain', 'changes': [
        {'section': 'verse', 'voice': 'lead', 'change': 'Vary the tune'}, {'section': 'verse', 'voice': 'drums', 'change': 'Add a fill'}
    ]};
    const writtenText = 'The song\'s notes, as they were written:\n\n{"sections": {"verse": {"bars": 1, "parts": {"lead": {"bars": ' +
        '[[[["C4"]], [["-"]]]]}}, "drums": {"drums": {"bars": [[[["kick"]], [["hihat"]]]]}}}}}';
    assert.equal(
        skill.songRequest('review', context),
        `The song to write: A test song\n\n${conceptText}\n\n${instrumentsText}\n\n${constructionSongText}\n\n${writtenText}\n\n` +
            `${checkText}\n\nWrite the review.`
    );
    assert.equal(
        skill.songRequest('revision', context),
        `The song to write: A test song\n\n${conceptText}\n\n${instrumentsText}\n\n${constructionSongText}\n\n${writtenText}\n\n` +
            'The parts to write again, and the changes to make:\n\n- The part of "lead" in the section "verse": Vary the tune\n' +
            '- The part of "drums" in the section "verse": Add a fill\n\n' +
            `${rememberText.replace(sectionsText, '').replace(
                'it has a part for each of drums, lead.', 'write again its part for drums, lead, and no other.'
            )}` +
            '\n\nWrite the revision.'
    );
    assert.deepEqual(songNotes(context.song), testSkillWriting());

    // A song that's changed, for an album - its prompt, its model, and its artwork aren't its music
    context.current = {...testSong('Old'), 'prompt': 'The first prompt', 'model': 'glm:cloud', 'artwork': testArtwork()};
    context.album = 'The song is song 1 of the 2 songs of the album "Album".';
    const changeText = 'The song to change - it is 0:04 long (4 seconds):\n\n{"title": "Old", "genre": "Test", "bpm": 60, ' +
        '"beatsPerBar": 2, "stepsPerBeat": 1, ' +
        '"voices": {"lead": {"instrument": "piano", "volume": 0.5}}, "drums": {"drums": {"volume": 1}}, "sections": {"verse": ' +
        '{"chords": [[{"root": "C", "quality": "major"}]], "parts": {"lead": {"bars": [[[["C4"]], [["-"]]]]}}, "drums": {"drums": ' +
        '{"bars": [[[["kick"]], [["hihat"]]]]}}}}, "form": [{"section": "verse"}, {"section": "verse"}]}\n\n' +
        'The change to make: A test song\n\nThe song is song 1 of the 2 songs of the album "Album".';
    assert.equal(
        skill.songRequest('concept', context),
        `${changeText}\n\nWrite the concept of the changed song - keep what the change does not affect.`
    );
    assert.equal(skill.songRequest('revision', context).startsWith(`${changeText}\n\n${conceptText}`), true);
    assert.equal(skill.songRequest('revision', context).endsWith('Write the revision.'), true);
    assert.equal(Object.hasOwn(context.current, 'prompt'), true);

    // The rough construction's text - each section's chords, by their symbols, and the form - each entry's level, and
    // the voices that rest in it
    assert.equal(
        constructionText({
            'sections': {'intro': {'purpose': 'Sets the mood', 'chords': [
                [{'root': 'A', 'quality': 'minor7'}], [{'root': 'D', 'quality': 'major', 'bass': 'F#'}, {'root': 'G', 'quality': 'major'}]
            ]}},
            'form': [{'section': 'intro', 'level': 'soft', 'rest': ['lead', 'drums']}, {'section': 'intro', 'level': 'loud', 'rest': []}]
        }),
        '- intro (2 bars - Am7 | D/F# G): Sets the mood\n\nThe form: intro (soft, without lead and drums), intro (loud)'
    );
    assert.equal(chordsText([[]]), '1 bar - none');
});


test('Skill.songValidate', () => {
    const context = testSkillContext('Song');

    // The steps' valid replies
    assert.deepEqual(skill.songValidate('concept', {}, context.concept), []);
    assert.deepEqual(skill.songValidate('construction', context, context.construction), []);
    assert.deepEqual(skill.songValidate('instruments', context, context.instruments), []);
    assert.deepEqual(skill.songValidate('writing', context, testSkillWriting()), []);
    assert.deepEqual(skill.songValidate('revision', context, testSkillWriting()), []);
    assert.deepEqual(skill.songValidate('review', context, {'review': 'Good', 'changes': []}), []);

    // A reply that isn't its step's model
    assert.deepEqual(skill.songValidate('concept', {}, {'title': 'Song'}), ['Required member "genre" missing']);
    assert.deepEqual(
        skill.songValidate('concept', {}, {...context.concept, 'seconds': 0}),
        ['Invalid value 0 (type "number") for member "seconds", expected type "int" [>= 1]']
    );
    assert.deepEqual(skill.songValidate('writing', context, {'phrases': {}}), ['Required member "sections" missing']);
    assert.deepEqual(
        skill.songValidate('concept', {}, {...context.concept, 'key': 'C major'}),
        ['Invalid value "C major" (type "string") for member "key", expected type "Key"']
    );

    // The error message of a reply that isn't its step's model is 400 characters at most
    const errors = skill.songValidate('review', context, {'review': 'Good. '.repeat(600), 'changes': []});
    assert.equal(errors.length, 1);
    assert.equal(errors[0].length <= 400, true);
    assert.equal(errors[0].startsWith('Invalid value "Good. Good. '), true);
    assert.equal(errors[0].endsWith('for member "review", expected type "string" [len <= 3000]'), true);
});


test('lengthErrors', () => {
    // A song is about as long as its concept says - the folk rock song's form plays 29 bars, which is 1:02
    const {concept, construction} = testRoadContext();
    assert.deepEqual(lengthErrors(concept, construction), []);
    assert.deepEqual(lengthErrors({...concept, 'seconds': 77}, construction), []);
    assert.deepEqual(lengthErrors({...concept, 'seconds': 50}, construction), []);

    // A song that's too short, and a song that's too long - the error says by how many bars
    assert.deepEqual(lengthErrors({...concept, 'seconds': 180}, construction), [
        "The song is 1:02 long - its form plays 29 bars, at 112 beats per minute - but its concept's length is 3:00, which is 84 " +
            'bars. Make the form 55 bars longer - play sections again, another way (another verse and chorus, a solo over a ' +
            "section's chords, a double last chorus). The sections' bars are intro 4, verse 8, chorus 4, ending 1."
    ]);
    assert.equal(lengthErrors({...concept, 'seconds': 78}, construction).length, 1);
    assert.deepEqual(lengthErrors({...concept, 'seconds': 30}, construction), [
        "The song is 1:02 long - its form plays 29 bars, at 112 beats per minute - but its concept's length is 0:30, which is 14 " +
            "bars. Make the form 15 bars shorter - play fewer sections. The sections' bars are intro 4, verse 8, chorus 4, ending 1."
    ]);
    assert.equal(lengthErrors({...concept, 'seconds': 49}, construction).length, 1);

    // A song of a bar is as long as a concept's length that's less than a bar
    const short = testSkillContext('Song');
    short.construction.form.length = 1;
    assert.deepEqual(lengthErrors({...short.concept, 'seconds': 1}, short.construction), []);
});


test('Skill.songValidate, construction', () => {
    const context = testSkillContext('Song');

    // A song that isn't as long as its concept says
    const long = {...context, 'concept': {...context.concept, 'seconds': 60}};
    assert.deepEqual(skill.songValidate('construction', long, context.construction), [
        "The song is 0:04 long - its form plays 2 bars, at 60 beats per minute - but its concept's length is 1:00, which is 30 bars. " +
            "Make the form 28 bars longer - play sections again, another way (another verse and chorus, a solo over a section's " +
            "chords, a double last chorus). The sections' bars are verse 1."
    ]);

    // A form's section that's unknown, and a voice that rests that isn't one of the song's - a section is as long as it
    // has chords
    const chord = {'root': 'C', 'quality': 'major'};
    let construction = {
        'sections': {
            'verse': {'purpose': 'The tune', 'chords': [[chord], [chord, chord], []]},
            'bridge': {'purpose': 'A change', 'chords': [[chord]]}
        },
        'form': [{'section': 'intro', 'level': 'soft', 'rest': ['horns']}, {'section': 'verse', 'level': 'loud', 'rest': ['lead']}]
    };
    assert.deepEqual(skill.songValidate('construction', context, construction), [
        'Section "verse" bar 3 has 0 chords - a bar of 2 beats has 1 or 2 chords',
        'The form has the unknown section "intro" - the sections are verse, bridge',
        'The form\'s entry 1 ("intro") rests "horns", which is not one of the song\'s voices (drums, lead)',
        'The section "bridge" is not in the form - name it in the form, or leave it out'
    ]);

    // A section that has no chords, a chord that isn't a chord, and an entry of the form that has no level
    const form = [{'section': 'verse', 'level': 'loud', 'rest': []}];
    assert.deepEqual(
        skill.songValidate('construction', context, {'sections': {'verse': {'purpose': 'The tune', 'chords': []}}, form}),
        ['Invalid value [] (type "array") for member "sections.verse.chords", expected type "array" [len > 0]']
    );
    assert.deepEqual(
        skill.songValidate(
            'construction', context, {'sections': {'verse': {'purpose': 'The tune', 'chords': [[{'root': 'H', 'quality': 'major'}]]}}, form}
        ),
        ['Invalid value "H" (type "string") for member "sections.verse.chords.0.0.root", expected type "PitchClass"']
    );
    assert.deepEqual(
        skill.songValidate('construction', context, {
            'sections': {'verse': {'purpose': 'The tune', 'chords': [[chord]]}}, 'form': [{'section': 'verse', 'rest': []}]
        }),
        ['Required member "form.0.level" missing']
    );

    // A song is as long as it should be - a short song
    construction = {'sections': {'verse': {'purpose': 'The tune', 'chords': [[chord]]}}, 'form': [...form, ...form]};
    assert.deepEqual(skill.songValidate('construction', context, construction), []);

    // At most 12 errors are reported
    construction.sections = Object.fromEntries(Array.from({'length': 12}, (_section, ixSection) => [`more${ixSection}`, {
        'purpose': 'More', 'chords': [[chord, chord, chord]]
    }]));
    assert.equal(skill.songValidate('construction', context, construction).length, 12);
});


test('Skill.songValidate, writing', () => {
    const context = testSkillNotesContext();
    const section = {'bars': 1, ...testSectionParts()};
    const beat = {'bars': [[[['kick']], [['hihat']]], [[['kick']], [['hihat']]]]};
    const twoBars = {'bars': 2, 'parts': {'lead': {'bars': [[[['C4']], [['-']]], [[['E4']], [['-']]]]}}, 'drums': {'drums': beat}};

    // Notes that don't have the song's sections, or that have sections that aren't as long as they're planned
    let notes = {'sections': {'verse': section, 'outro': section, 'bridge': section}};
    assert.deepEqual(skill.songValidate('writing', context, notes), [
        'Section "outro" is 1 bars long - it has 2 bars of chords, so it\'s 2 bars long',
        'The section "tag" is not written',
        'The section "bridge" is not one of the song\'s sections (verse, outro, tag)'
    ]);
    notes = {'sections': {'verse': {...twoBars, 'bars': 1}, 'outro': twoBars, 'tag': twoBars}};
    assert.deepEqual(skill.songValidate('writing', context, notes), [
        'Section "verse" voice "lead" has 2 bars - the section has 1',
        'Section "verse" drum voice "drums" has 2 bars - the section has 1'
    ]);
    notes = {'sections': {'verse': {...section, 'bars': 2}, 'outro': twoBars, 'tag': twoBars}};
    assert.deepEqual(skill.songValidate('writing', context, notes), [
        'Section "verse" is 2 bars long - it has 1 bar of chords, so it\'s 1 bar long'
    ]);

    // A revision's notes have the parts that the review's changes are to - they take the place of the written song's
    // parts, and the song that they make is valid
    const written = {'sections': {'verse': section, 'outro': twoBars, 'tag': twoBars}};
    assert.deepEqual(skill.songValidate('writing', context, written), []);
    context.song = songNew(context, written);
    context.review = {'review': 'Plain', 'changes': [
        {'section': 'outro', 'voice': 'lead', 'change': 'Vary the tune'}, {'section': 'tag', 'voice': 'drums', 'change': 'Add a fill'}
    ]};
    const revised = {'bars': [[[['E4']], [['G4']]], [[['C4']], [['-']]]]};
    notes = {'sections': {
        'outro': {'bars': 2, 'parts': {'lead': revised}, 'drums': {}}, 'tag': {'bars': 2, 'parts': {}, 'drums': {'drums': beat}}
    }};
    assert.deepEqual(skill.songValidate('revision', context, notes), []);
    const song = songNew(context, notes);
    assert.deepEqual(song.sections.outro.parts, {'lead': revised});
    assert.deepEqual(song.sections.outro.drums, {'drums': beat});
    assert.deepEqual(song.sections.verse, {'chords': [[{'root': 'C', 'quality': 'major'}]], ...testSectionParts()});
    assert.deepEqual(context.song.sections.outro.parts.lead, twoBars.parts.lead);
    notes = {'sections': {'outro': {'bars': 1, 'parts': {}, 'drums': {}}, 'bridge': section}};
    assert.deepEqual(skill.songValidate('revision', context, notes), [
        'Section "outro" is 1 bars long - it has 2 bars of chords, so it\'s 2 bars long',
        'Section "outro" has no part for the voice "lead" - the review\'s change is to it',
        'The section "tag" is not written',
        'The section "bridge" is not one of the song\'s sections (verse, outro, tag)'
    ]);
    notes = {'sections': {
        'outro': {'bars': 2, 'parts': {'lead': {'bars': [[[['C0']], [['-']]], [[['E4']], [['-']]]]}}, 'drums': {}},
        'tag': {'bars': 2, 'parts': {}, 'drums': {'drums': beat}}
    }};
    assert.deepEqual(skill.songValidate('revision', context, notes), [
        'Voice "lead" plays the note C0 - the instrument "piano" plays from A0 to C8. Write its part higher.'
    ]);
    delete context.song;
    delete context.review;

    // Sections that don't have a part for every voice that plays in them
    const pattern = {'low': 'C3', 'bars': [[[['chord']], [['-']]]]};
    notes = {'sections': {
        'verse': section,
        'outro': {'bars': 2, 'parts': {}, 'drums': {'drums': {'bars': [[[['kick']], [['hihat']]]]}}},
        'tag': {'bars': 2, 'parts': {'lead': pattern}, 'drums': {}}
    }};
    assert.deepEqual(skill.songValidate('writing', context, notes), [
        'Section "outro" has no part for the voice "lead" - a section has a part for every voice that plays in it',
        'Section "tag" has no part for the voice "drums" - a section has a part for every voice that plays in it'
    ]);
    notes.sections.outro.parts.lead = pattern;
    notes.sections.tag.drums.drums = beat;
    assert.deepEqual(skill.songValidate('writing', context, notes), []);

    // A voice that rests whenever a section is played has no part in the section
    context.construction.form[2].rest = ['drums'];
    delete notes.sections.tag.drums.drums;
    assert.deepEqual(skill.songValidate('writing', context, notes), []);
    context.construction.form[2].rest = [];

    // Notes whose voices' notes aren't their instruments' - a pattern's notes are its chords' notes
    notes = {'sections': {
        'verse': section,
        'outro': {'bars': 2, 'parts': {'lead': {'bars': [[[['C0']], [['-']]], [[['E4']], [['-']]]]}}, 'drums': {'drums': beat}},
        'tag': {'bars': 2, 'parts': {'lead': pattern}, 'drums': {'drums': beat}}
    }};
    assert.deepEqual(skill.songValidate('writing', context, notes), [
        'Voice "lead" plays the note C0 - the instrument "piano" plays from A0 to C8. Write its part higher.'
    ]);
    notes.sections.outro.parts.lead = {'low': 'B7', 'bars': [[[['fifth']], [['-']]]]};
    assert.deepEqual(skill.songValidate('writing', context, notes), [
        'Voice "lead" plays the note G8 - the instrument "piano" plays from A0 to C8. Write its part lower.'
    ]);

    // A part of pitches that repeats while the section's chords change is out of harmony - notes of the chord follow
    // the chords, and pitches that repeat with the chords are a riff
    const gMajor = {'root': 'G', 'quality': 'major'};
    notes = {'sections': {
        'verse': section,
        'outro': {'bars': 2, 'parts': {'lead': {'bars': [[[['C4']], [['E4']]]]}}, 'drums': {'drums': beat}},
        'tag': {'bars': 2, 'parts': {'lead': {'low': 'C3', 'bars': [[[['root']], [['fifth']]]]}}, 'drums': {'drums': beat}}
    }};
    assert.deepEqual(skill.songValidate('writing', context, notes), []);
    context.construction.sections.outro.chords = [[{'root': 'C', 'quality': 'major'}], [gMajor]];
    context.construction.sections.tag.chords = [[{'root': 'C', 'quality': 'major'}], [gMajor]];
    assert.deepEqual(skill.songValidate('writing', context, notes), [
        'Section "outro" voice "lead" repeats 1 bar of pitches, but the section\'s chords change under them. Write its bars in notes ' +
            'of the chord ("root", "fifth", "chord" ...), which follow the chords - or write a bar for each of the section\'s 2 bars.'
    ]);
    assert.equal(barsPitch([[[['-'], []], [['root'], ['chord']]]]), false);
    assert.equal(barsPitch([[[['-'], []], [['root'], ['C4']]]]), true);

    // At most 12 errors are reported
    const planSections = context.construction.sections;
    const sections = {};
    for (let ixMore = 0; ixMore < 16; ixMore++) {
        planSections[`more${ixMore}`] = {'purpose': 'More', 'chords': [[{'root': 'C', 'quality': 'major'}]]};
        sections[`more${ixMore}`] = twoBars;
    }
    assert.equal(skill.songValidate('writing', context, {sections}).length, 12);
});


test('songNew', () => {
    // The song of the steps' replies is a valid song - its voices are the instruments' voices, its drum voices are the
    // instruments' drum voices, its sections' chords are its rough construction's, and its form is its rough construction's
    let context = testSkillContext('Song');
    let song = songNew(context, testSkillWriting());
    assert.deepEqual(song, testSongWritten('Song', {'prompt': 'A test song'}));
    assert.deepEqual(validateSong(song), []);
    assert.deepEqual(Object.keys(song), [
        'title', 'genre', 'bpm', 'beatsPerBar', 'stepsPerBeat', 'voices', 'drums', 'sections', 'form', 'description', 'prompt'
    ]);

    // The voices that rest in an entry of the form, and the sections in the rough construction's order
    context = testSkillNotesContext();
    const {form} = context.construction;
    form[1].rest = ['lead'];
    form[2].level = 'soft';
    const twoBars = {'bars': 2, 'parts': {'lead': {'low': 'C3', 'bars': [[[['chord']], [['-']]]]}}, 'drums': {}};
    song = songNew(context, {'sections': {'tag': twoBars, 'outro': twoBars, 'verse': testSkillWriting().sections.verse}});
    assert.deepEqual(validateSong(song), []);
    assert.deepEqual(Object.keys(song.sections), ['verse', 'outro', 'tag']);
    assert.deepEqual(song.form, [
        {'section': 'verse', 'level': 'loud'}, {'section': 'outro', 'level': 'loud', 'rest': ['lead']}, {'section': 'tag', 'level': 'soft'}
    ]);
    const cMajor = {'root': 'C', 'quality': 'major'};
    assert.deepEqual(song.sections.tag, {'chords': [[cMajor], [cMajor]], 'parts': twoBars.parts, 'drums': {}});

    // A section that isn't written has no parts
    song = songNew(context, {'sections': {'verse': testSkillWriting().sections.verse}});
    assert.deepEqual(song.sections.tag, {'chords': [[cMajor], [cMajor]], 'parts': {}, 'drums': {}});

    // The song's model is the model that writes it, and its prompt is 3000 characters at most
    context = testSkillContext('Song');
    Object.assign(context, {'model': 'gemma3:4b', 'description': 'abc'.repeat(1001)});
    song = songNew(context, testSkillWriting());
    assert.deepEqual(song, testSongWritten('Song', {'prompt': 'abc'.repeat(1000), 'model': 'gemma3:4b'}));
    assert.deepEqual(validateSong(song), []);

    // A changed song's prompt is the prompt of the song as it was
    context.current = {...testSong('Old'), 'prompt': 'The first prompt', 'model': 'glm:cloud'};
    song = songNew(context, testSkillWriting());
    assert.deepEqual(song, testSongWritten('Song', {'prompt': 'The first prompt', 'model': 'gemma3:4b'}));
    context.current = testSong('Old');
    assert.deepEqual(songNew(context, testSkillWriting()), testSongWritten('Song', {'model': 'gemma3:4b'}));
});


test('albumRequest', () => {
    const concept = {'title': 'Album', 'concept': 'Songs of the sea', 'songs': 2};
    const plan = {'title': 'Album', 'notes': 'Two songs of the sea', 'songs': [
        {'new': {'title': 'Shanty', 'description': 'A shanty'}},
        {'new': {'title': 'Waltz', 'description': 'A waltz'}}
    ]};
    const context = {'description': 'Sea songs', 'current': null, concept, plan, 'songs': [testSong('One'), testSong('Two')]};
    const conceptText = 'The album\'s concept:\n\n{"concept":"Songs of the sea","songs":2,"title":"Album"}';
    const songsText = 'Song 1: "One" - Test, 60 beats per minute, 2 beats in a bar\n' +
        'Song 2: "Two" - Test, 60 beats per minute, 2 beats in a bar';

    // The steps of a new album
    assert.equal(albumRequest('concept', context), "The album to write: Sea songs\n\nWrite the album's concept.");
    assert.equal(
        albumRequest('construction', context),
        `The album to write: Sea songs\n\n${conceptText}\n\nWrite the album's construction.`
    );
    assert.equal(
        albumRequest('review', context),
        `The album to write: Sea songs\n\n${conceptText}\n\nThe album's notes:\n\nTwo songs of the sea\n\n` +
            `The album's songs, as they were written:\n\n${songsText}\n\nWrite the album's review.`
    );

    // The steps of an album that's changed
    context.current = testAlbum('Old', 'One', 'Two');
    const changeText = `The album to change:\n\nTitle: Old\nNotes: The notes of Old\n${songsText}\n\nThe change to make: Sea songs`;
    assert.equal(albumRequest('concept', context), `${changeText}\n\nWrite the album's concept.`);
    assert.equal(
        albumRequest('construction', context),
        `${changeText}\n\n${conceptText}\n\nWrite the changed album's construction. A song of the album that is kept as it ` +
            'is has only its song number ("keep"), a song that is changed has its song number and the description of its change, and its ' +
            'new title if its title changes ("change"), and a new song has its title and its description ("new"). Leave out a song to ' +
            'remove it.'
    );
    assert.equal(albumRequest('review', context).startsWith(`${changeText}\n\n${conceptText}`), true);

    // The text about a song's album
    assert.equal(
        albumText(context, 1),
        'The song is song 2 of the 2 songs of the album "Album". The album\'s concept: Songs of the sea\n\n' +
            "The album's notes: Two songs of the sea"
    );
});


test('Skill.albumValidate', () => {
    // The concept
    const concept = {'title': 'Album', 'concept': 'Songs of the sea', 'songs': 2};
    assert.deepEqual(skill.albumValidate('concept', {}, concept), []);
    assert.deepEqual(skill.albumValidate('concept', {}, {'title': 'Album', 'concept': 'Songs'}), ['Required member "songs" missing']);

    // The construction - a new album's, and a changed album's
    const plan = {'title': 'Album', 'notes': '', 'songs': [{'keep': 2}, {'new': {'title': 'Shanty', 'description': 'A shanty'}}]};
    assert.deepEqual(skill.albumValidate('construction', {'current': null}, plan), [
        'Plan song 1 has the song number 2 - the album has 0 songs'
    ]);
    assert.deepEqual(skill.albumValidate('construction', {'current': testAlbum('Old', 'One', 'Two')}, plan), []);
    assert.deepEqual(skill.albumValidate('construction', {'current': null}, {'title': 'Album'}), ['Required member "notes" missing']);

    // A plan's songs' numbers and titles are each one song's
    assert.deepEqual(
        skill.albumPlanValidate(1, {'title': 'Album', 'notes': '', 'songs': [
            {'keep': 1},
            {'change': {'song': 1, 'description': 'Faster'}},
            {'change': {'song': 2, 'title': 'Shanty', 'description': 'Slower'}},
            {'new': {'title': 'Shanty', 'description': 'A shanty'}}
        ]}),
        [
            'Plan song 2 has the song number 1, which another plan song has',
            'Plan song 3 has the song number 2 - the album has 1 song',
            'Plan song 4 has the title "Shanty", which another plan song has'
        ]
    );

    // The review - the order is each of the album's song numbers, once
    const context = {'songs': [testSong('One'), testSong('Two'), testSong('Three')]};
    assert.deepEqual(skill.albumValidate('review', context, {'notes': 'Notes', 'order': [3, 1, 2]}), []);
    for (const order of [[1, 2], [1, 2, 2], [1, 2, 4], [1, 2, 3, 3]]) {
        assert.deepEqual(
            skill.albumValidate('review', context, {'notes': 'Notes', order}),
            ["The order is not each of the album's 3 song numbers, once"]
        );
    }
    assert.deepEqual(skill.albumValidate('review', context, {'notes': 'Notes'}), ['Required member "order" missing']);
    assert.deepEqual(albumOrder(3), [1, 2, 3]);
    assert.deepEqual(albumOrder(0), []);

    // The order of an album of ten songs
    const ten = {'songs': albumOrder(10).map((number) => testSong(`Song ${number}`))};
    assert.deepEqual(skill.albumValidate('review', ten, {'notes': 'Notes', 'order': [10, 9, 8, 7, 6, 5, 4, 3, 2, 1]}), []);
});


test('Skill.albumFormat', () => {
    // A new album's plan has only new songs - each has its title and its description
    const newSchema = JSON.parse(typeSchema(skill.types, 'AlbumPlanNew'));
    let format = JSON.parse(skill.albumFormat('construction', {'current': null}));
    assert.deepEqual(format.required, ['title', 'notes', 'songs']);
    assert.deepEqual(format.properties.songs.items, {
        'type': 'object', 'properties': {'new': newSchema}, 'required': ['new'], 'additionalProperties': false
    });

    // A changed album's plan has its songs that are kept and changed, by their numbers, and new songs
    format = JSON.parse(skill.albumFormat('construction', {'current': testAlbum('Old', 'One', 'Two')}));
    const number = {'type': 'integer', 'enum': [1, 2]};
    const songs = format.properties.songs.items.anyOf;
    assert.deepEqual(songs[0], {'type': 'object', 'properties': {'keep': number}, 'required': ['keep'], 'additionalProperties': false});
    const {change} = songs[1].properties;
    assert.deepEqual(change.properties.song, number);
    assert.deepEqual(change.required, ['song', 'description']);
    assert.deepEqual(songs[2], {'type': 'object', 'properties': {'new': newSchema}, 'required': ['new'], 'additionalProperties': false});

    // The review's order has the album's songs' numbers
    const context = {'songs': [testSong('One'), testSong('Two'), testSong('Three')]};
    assert.deepEqual(JSON.parse(skill.albumFormat('review', context)), {
        'type': 'object',
        'properties': {
            'notes': {'type': 'string', 'maxLength': 4000},
            'order': {'type': 'array', 'items': {'type': 'integer', 'enum': [1, 2, 3]}, 'minItems': 3, 'maxItems': 3}
        },
        'required': ['notes', 'order'],
        'additionalProperties': false
    });

    // The concept's format is its model's
    assert.equal(skill.albumFormat('concept', {'current': null}), typeSchema(skill.types, 'AlbumConcept'));
});


test("Skill.songFormat, an album's song's title", () => {
    // An album's song has its plan's title - its concept's request says so, its concept's format has only the title,
    // and a concept that has another title isn't valid
    let context = {
        ...testSkillContext('Song'), 'album': 'The song is song 1 of the 2 songs of the album "Album".', 'title': 'Song "One" $&'
    };
    assert.equal(
        skill.songRequest('concept', context),
        'The song to write: A test song\n\nThe song is song 1 of the 2 songs of the album "Album".\n\n' +
            'The song\'s title is "Song "One" $&".\n\nWrite the concept.'
    );
    const format = JSON.parse(skill.songFormat('concept', context));
    assert.deepEqual(format.properties.title, {'type': 'string', 'enum': ['Song "One" $&']});
    assert.deepEqual(format.properties.genre, {'type': 'string', 'minLength': 1, 'maxLength': 50});
    const {concept} = context;
    assert.deepEqual(skill.songValidate('concept', context, concept), ['The song\'s title is "Song "One" $&" - its album\'s plan has it']);
    assert.deepEqual(skill.songValidate('concept', context, {...concept, 'title': 'Song "One" $&'}), []);

    // A song that isn't an album's has the title that its concept has
    context = testSkillContext('Song');
    assert.equal(skill.songFormat('concept', context), typeSchema(skill.types, 'SongConcept'));
    assert.deepEqual(skill.songValidate('concept', context, context.concept), []);
});
