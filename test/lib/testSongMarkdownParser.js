// Licensed under the MIT License
// https://github.com/craigahobbs/plunk/blob/main/LICENSE

import {findSongMarkdown, parseChord, parseSongMarkdown} from '../../lib/songMarkdownParser.js';
import {strict as assert} from 'node:assert';
import {songMarkdownString} from '../../lib/songMarkdownString.js';
import test from 'node:test';


// A small, valid song's Song Markdown
const songText = `\
# Song: Porch Light Hum
genre: Alternative rock
bpm: 112
beatsPerBar: 4
stepsPerBeat: 2

A slow-burning opener
in A minor.

It builds.

## Voices
acoustic: acousticGuitar 0.6
lead:     overdriveGuitar 0.7

## Drums
kit: 0.9

## verse
chords: Am | F | C G | .
acoustic @C3: chord - . chord  . chord chord -
lead:         E5 - D5 C5  D5 - - -
            | D5 - B4 -   G4 - - -
lead.last:    A4 - - -  - - - -
kit:          kick+hihat hihat snare+hihat hihat  kick+hihat hihat snare+hihat hihat
kit.first:    kick+crash hihat snare+hihat hihat  kick+hihat hihat snare+hihat hihat

## Form
verse soft rest lead
verse
verse loud
verse rest
`;


test('parseSongMarkdown', () => {
    const {song, album, errors} = parseSongMarkdown(songText);
    assert.deepEqual(errors, []);
    assert.equal(album, null);
    assert.deepEqual(song, {
        'title': 'Porch Light Hum',
        'genre': 'Alternative rock',
        'bpm': 112,
        'beatsPerBar': 4,
        'stepsPerBeat': 2,
        'voices': {
            'acoustic': {'instrument': 'acousticGuitar', 'volume': 0.6},
            'lead': {'instrument': 'overdriveGuitar', 'volume': 0.7}
        },
        'drums': {'kit': {'volume': 0.9}},
        'sections': {
            'verse': {
                'chords': [
                    [{'root': 'A', 'quality': 'minor'}],
                    [{'root': 'F', 'quality': 'major'}],
                    [{'root': 'C', 'quality': 'major'}, {'root': 'G', 'quality': 'major'}],
                    []
                ],
                'parts': {
                    'acoustic': {'low': 'C3', 'bars': [[[['chord'], ['-']], [[], ['chord']], [[], ['chord']], [['chord'], ['-']]]]},
                    'lead': {
                        'bars': [
                            [[['E5'], ['-']], [['D5'], ['C5']], [['D5'], ['-']], [['-'], ['-']]],
                            [[['D5'], ['-']], [['B4'], ['-']], [['G4'], ['-']], [['-'], ['-']]]
                        ],
                        'last': [[['A4'], ['-']], [['-'], ['-']], [['-'], ['-']], [['-'], ['-']]]
                    }
                },
                'drums': {
                    'kit': {
                        'bars': [[
                            [['kick', 'hihat'], ['hihat']], [['snare', 'hihat'], ['hihat']],
                            [['kick', 'hihat'], ['hihat']], [['snare', 'hihat'], ['hihat']]
                        ]],
                        'first': [
                            [['kick', 'crash'], ['hihat']], [['snare', 'hihat'], ['hihat']],
                            [['kick', 'hihat'], ['hihat']], [['snare', 'hihat'], ['hihat']]
                        ]
                    }
                }
            }
        },
        'form': [
            {'section': 'verse', 'level': 'soft', 'rest': ['lead']},
            {'section': 'verse'},
            {'section': 'verse', 'level': 'loud'},
            {'section': 'verse', 'rest': []}
        ],
        'description': 'A slow-burning opener in A minor.\n\nIt builds.'
    });

    // Its text reads back the same
    const {'song': songAgain} = parseSongMarkdown(songMarkdownString(song));
    assert.deepEqual(songAgain, song);
});


test('parseSongMarkdown, errors', () => {
    const text = songText.
        replace('overdriveGuitar', 'overdrivenGuitar').
        replace('C G', 'Cx G').
        replace('G4 - - -', 'G4 - -').
        replace('D5 C5', 'D5 X9').
        replace('kick+crash', 'kick+crsh');
    assert.deepEqual(parseSongMarkdown(text).errors, [
        'Line 14: "overdrivenGuitar" is not an instrument - did you mean "overdriveGuitar"?',
        'Line 20: Chords bar 3: "Cx" is not a chord - a root, a quality ("", "m", "7", "maj7", "m7", "m7b5", "dim", "dim7", ' +
            '"aug", "sus2", "sus4", "5", "6", "m6", "9", "maj9", "m9", "add9"), and maybe a bass note (e.g. "C", "Am7", "D/F#", ' +
            '"Bbmaj7")',
        'Line 22: "lead" bar 1 beat 2: "X9" is not a note - a pitch (e.g. "C4", "F#3"), a chord note (root, third, fifth, ' +
            'sixth, seventh, octave, bass, chord, chord1, chord2, chord3, chord4), or "-" (hold)',
        'Line 22: "lead" bar 2 has 7 steps - a bar is 8 (4 beats of 2 steps)',
        'Line 26: "kit".first bar 1 beat 1: "crsh" is not a drum sound - did you mean "crash"?'
    ]);
});


test('parseSongMarkdown, model errors have lines', () => {
    const text = songText.
        replace('chords: Am | F | C G | .', 'chords: Am | F | C G D | .').
        replace('acoustic @C3:', 'acoustic:').
        replace('verse loud\n', 'chorus loud\nverse rest bass\n');
    assert.deepEqual(parseSongMarkdown(text).errors, [
        'Line 19: Section "verse" bar 3 has 3 chords - a bar of 4 beats has 1 or 2 or 4 chords',
        'Line 21: Section "verse" voice "acoustic" has notes of a chord ("chord") but no "low" - the lowest note that a ' +
            'chord\'s root is played at',
        'Line 31: The form has the unknown section "chorus"',
        'Line 32: The form\'s entry 4 ("verse") rests "bass", which is not one of the song\'s voices'
    ]);

    // An album's song's errors
    const albumText = `# Album: Album\n\n${text}\n\n${songText}`;
    assert.equal(parseSongMarkdown(albumText).errors[2], 'Line 33: Song 1 ("Porch Light Hum"): The form has the unknown section "chorus"');

    // A model error that doesn't name a line
    assert.deepEqual(parseSongMarkdown(songText.replace('bpm: 112', 'bpm: 500')).errors, [
        'Invalid value 500 (type "number") for member "bpm", expected type "int" [<= 240]'
    ]);

    // A text that's known to be valid isn't validated - only its syntax errors are said
    const unvalidated = parseSongMarkdown(text, {'validate': false});
    assert.deepEqual(unvalidated.errors, []);
    assert.equal(unvalidated.song.title, 'Porch Light Hum');
    assert.equal(parseSongMarkdown('# Song: Bad\nbpm: fast', {'validate': false}).song, null);
});


test('parseSongMarkdown, syntax errors', () => {
    const errors = (text) => parseSongMarkdown(text).errors;
    assert.deepEqual(errors('Hello'), ['Line 1: The text must start with a "# Song: <title>" or a "# Album: <title>" heading']);
    assert.deepEqual(errors(''), ['Line 1: The text must start with a "# Song: <title>" or a "# Album: <title>" heading']);
    assert.deepEqual(errors(`${songText}\n# Song: Another\n`), [
        'Line 34: A song has one "# Song:" heading - use an "# Album:" heading first for many songs'
    ]);
    assert.deepEqual(errors('# Song: Bare\ntempo: 100\nbpm: x\nbpm: 3\ndescription: "\n\nText\n'), [
        'Line 2: Unknown key "tempo" - the keys are "genre", "bpm", "beatsPerBar", "stepsPerBeat", "description", "prompt", "model"',
        'Line 3: The value of "bpm" must be a whole number, not "x"',
        'Line 4: The key "bpm" is repeated',
        'Line 5: The value of "description" is not valid JSON',
        'Line 7: The "description" is given twice - as a key and as text',
        'Line 1: The song "Bare" has no "genre" key',
        'Line 1: The song "Bare" has no "beatsPerBar" key',
        'Line 1: The song "Bare" has no "stepsPerBeat" key',
        'Line 1: The song "Bare" has no "## Form" - the sections to play, in order'
    ]);
    assert.deepEqual(errors('# Album: A\nText\n## Notes\nx\n## Artwork\nbackground #000000\n## Artwork\nbackground #000000\n'), [
        'Line 3: Expected an album\'s "## Artwork" or a "# Song: <title>" heading, not "## Notes"',
        'Line 7: The album has two "## Artwork" sections'
    ]);

    // The song's subsections
    const header = '# Song: S\ngenre: G\nbpm: 100\nbeatsPerBar: 2\nstepsPerBeat: 1\n';
    assert.deepEqual(errors(`${header}
### Deep
x
## Voices
bass bass 0.8
bass: bass
a.b: bass 0.5
bass: bass 2
bass: bass 0.5
x: lute 0.5
## Drums
bass: 0.5
kit: 0.5
## two words
## A
chords: C | G
## A
## B
chords: C |  | Xm
chords: C
nobody: C4 C4
bass @C9: root root
bass: root root
kit @C2: kick kick
kit.last: kick kick | kick kick
kit.last: kick kick
kit.first: kick kick
bass.first @C2: root root
chords.last: C
bad line
| continued
## C
chords: C
bass.last: root root
## Form
A loud rest bass
A extra
`), [
        'Line 7: A song\'s subsections are "##" headings - not "### Deep"',
        'Line 10: A voice is "<name>: <instrument> <volume>" (e.g. "bass: bass 0.8")',
        'Line 11: A voice is "<name>: <instrument> <volume>" (e.g. "bass: bass 0.8")',
        'Line 12: The voice name "a.b" can\'t have spaces or any of : | @ . + #',
        'Line 13: The volume of "bass" must be a number from 0 to 1, not "2"',
        'Line 14: The voice "bass" is named twice',
        'Line 15: "lute" is not an instrument - did you mean "flute"?',
        'Line 17: The voice "bass" is named twice',
        'Line 19: The section name "two words" can\'t have spaces or any of : | @ . + #',
        'Line 22: The section "A" is written twice',
        'Line 24: Chords bar 2 is empty - a bar with no chords is "."',
        'Line 24: Chords bar 3: "Xm" is not a chord - a root, a quality ("", "m", "7", "maj7", "m7", "m7b5", "dim", "dim7", ' +
            '"aug", "sus2", "sus4", "5", "6", "m6", "9", "maj9", "m9", "add9"), and maybe a bass note (e.g. "C", "Am7", ' +
            '"D/F#", "Bbmaj7")',
        'Line 25: The section "B" has two chords lines',
        'Line 26: "nobody" is not one of the song\'s voices (bass, x, kit) - the "## Voices" and "## Drums" come before the sections',
        'Line 27: "@C9" is not a pitch (e.g. "@E1", "@C3")',
        'Line 28: The section "B" has two lines for "bass" - put more bars on its line, or on lines that start with "|"',
        'Line 29: Only a voice\'s main line has its low note ("kit @C2:")',
        'Line 30: "kit.last" is one bar - it has 2',
        'Line 31: The section "B" has two lines for "kit.last"',
        'Line 33: Only a voice\'s main line has its low note ("bass @C2:")',
        'Line 34: The chords line is just "chords: ..."',
        'Line 35: A section\'s lines are "chords: ..." and "<voice>: ..." (or "<voice> @<low>: ...", "<voice>.first: ...", ' +
            '"<voice>.last: ...") - and lines that start with "|" to continue them',
        'Line 37: The section "C" has "bass.first" or "bass.last" but no "bass:" line',
        'Line 42: A form line is "<section> [soft|medium|loud] [rest <voice> ...]" - "extra" is unexpected'
    ].slice(0, 20));
});


test('parseSongMarkdown, artwork errors', () => {
    const text = `${songText}
## Artwork
background #000
star x=1
circle x=1 y=2 color=#ffffff size=3 1,2
polygon color=#ff0000 1,2 3,4 5,6
`;
    assert.deepEqual(parseSongMarkdown(text).errors, [
        'Line 35: "#000" is not a color - a color is "#rrggbb" (e.g. "#f5c45a")',
        'Line 36: An artwork line is "background", "circle", "rect", "line", or "polygon" - not "star"',
        'Line 37: "size=3" is not one of the circle\'s values (x=, y=, radius=, color=, opacity=)',
        'Line 37: "1,2" is not one of the circle\'s values (x=, y=, radius=, color=, opacity=)',
        'Line 37: The circle has no "radius="'
    ]);
    assert.deepEqual(parseSongMarkdown(`${songText}\n## Artwork\npolygon 1,2 x=3\n`).errors, [
        'Line 35: "x=3" is not one of the polygon\'s values (color=, opacity=, and its points "x,y")',
        'Line 35: The polygon has no "color="',
        'Line 34: The artwork has no "background #rrggbb" line'
    ]);
    assert.deepEqual(parseSongMarkdown(`${songText}\n## Artwork\nbackground #000000\npolygon color=#ffffff a,2\n`).errors, [
        'Line 36: "a,2" is not one of the polygon\'s values (color=, opacity=, and its points "x,y")'
    ]);
});


test('parseSongMarkdown, section errors', () => {
    const header = '# Song: S\ngenre: G\nbpm: 100\nbeatsPerBar: 2\nstepsPerBeat: 1\n\n## Voices\nbass: bass 0.8\n';
    assert.deepEqual(parseSongMarkdown(`${header}## A\nbass.last: C2 C2\n## Form\nA\n## Artwork\nbackground #000000 #ffffff\n`).errors, [
        'Line 9: The section "A" has no "chords:" line - its chords set how many bars it is',
        'Line 9: The section "A" has "bass.first" or "bass.last" but no "bass:" line',
        'Line 14: The background is "background #rrggbb"'
    ]);

    // Bars with a "|" at their start and their end
    const {song} = parseSongMarkdown(`${header}## A\nchords: | C | G |\nbass: | C2 C2 | D2 D2 |\n## Form\nA\n`);
    assert.deepEqual(song.sections.A.parts.bass.bars, [[[['C2']], [['C2']]], [[['D2']], [['D2']]]]);
    assert.equal(song.sections.A.chords.length, 2);
});


test('parseSongMarkdown, voice errors', () => {
    const header = '# Song: S\ngenre: G\nbpm: 100\nbeatsPerBar: 2\nstepsPerBeat: 1\n';
    assert.deepEqual(parseSongMarkdown(`${header}## Drums\nkit: 0.5 0.5\n## A\nchords: C\nbass: C2 C2\n## Form\nA\n`).errors, [
        'Line 7: A drum voice is "<name>: <volume>" (e.g. "kit: 0.9")',
        'Line 10: "bass" is not one of the song\'s voices (it has none) - the "## Voices" and "## Drums" come before the sections'
    ]);
    assert.deepEqual(parseSongMarkdown(`${header}## Voices\nx: zzzzzzzzzzzz 0.5\n`).errors[0],
        'Line 7: "zzzzzzzzzzzz" is not an instrument');

    // An experimental instrument isn't a song's - nor one to suggest
    assert.deepEqual(parseSongMarkdown(`${header}## Voices\nx: glockenspielModel 0.5\n`).errors[0],
        'Line 7: "glockenspielModel" is not an instrument - did you mean "glockenspiel"?');

    // A voice can't be named "chords" - a section's "chords:" line is its chords
    assert.deepEqual(parseSongMarkdown(`${header}## Voices\nchords: piano 0.5\n## Drums\nchords: 0.5\n`).errors.slice(0, 2), [
        'Line 7: A voice can\'t be named "chords" - a section\'s "chords:" line is its chords',
        'Line 9: A voice can\'t be named "chords" - a section\'s "chords:" line is its chords'
    ]);

    // A song with no description
    const {song} = parseSongMarkdown(songText);
    delete song.description;
    assert.deepEqual(parseSongMarkdown(songMarkdownString(song)).song, song);
});


test('parseSongMarkdown, beats that aren\'t steps', () => {
    // A bar's steps aren't split into beats unless a beat is some steps, and a bar some beats - the model says what's wrong
    const text = songText.replace('beatsPerBar: 4', 'beatsPerBar: -2').replace('stepsPerBeat: 2', 'stepsPerBeat: -2');
    const {song, errors} = parseSongMarkdown(text);
    assert.equal(song, null);
    assert.equal(errors.some((error) => error.includes('beatsPerBar')), true);
});


test('parseSongMarkdown, error limit', () => {
    const header = '# Song: S\ngenre: G\nbpm: 100\nbeatsPerBar: 2\nstepsPerBeat: 1\n';
    const text = `${header}\n## Voices\n${Array.from({'length': 30}, (unused, ix) => `v${ix}: lute 0.5`).join('\n')}\n`;
    assert.equal(parseSongMarkdown(text).errors.length, 20);
});


test('parseChord', () => {
    assert.deepEqual(parseChord('C'), {'root': 'C', 'quality': 'major'});
    assert.deepEqual(parseChord('Bbmaj7'), {'root': 'Bb', 'quality': 'major7'});
    assert.deepEqual(parseChord('F#m7b5'), {'root': 'F#', 'quality': 'halfDiminished7'});
    assert.deepEqual(parseChord('D/F#'), {'root': 'D', 'quality': 'major', 'bass': 'F#'});
    assert.deepEqual(parseChord('C5'), {'root': 'C', 'quality': 'power'});
    assert.deepEqual(parseChord('Cb'), {'root': 'Cb', 'quality': 'major'});
    assert.equal(parseChord('H'), null);
    assert.equal(parseChord('Cx'), null);
    assert.equal(parseChord('C/H'), null);
});


test('findSongMarkdown', () => {
    assert.equal(findSongMarkdown('# Song: A\nbpm: 1\n'), '# Song: A\nbpm: 1\n');
    // The text around it - the lines before it are blank, so its errors' lines are the text's lines
    assert.equal(findSongMarkdown('Here it is:\n\n```\n# Album: A\n\nNotes\n```\n\nEnjoy!'), '\n\n\n# Album: A\n\nNotes');
    assert.deepEqual(parseSongMarkdown(findSongMarkdown('Here it is:\n```\n# Song: A\ntempo: 1\n```\n')).errors.slice(0, 1), [
        'Line 4: Unknown key "tempo" - the keys are "genre", "bpm", "beatsPerBar", "stepsPerBeat", "description", "prompt", "model"'
    ]);
    assert.equal(findSongMarkdown('{"title": "A"}'), null);
    assert.equal(findSongMarkdown('## Song: A'), null);
});
