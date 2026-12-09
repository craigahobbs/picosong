// Licensed under the MIT License
// https://github.com/craigahobbs/picosong/blob/main/LICENSE

import {strict as assert} from 'node:assert';
import {parseSongMarkdown} from '../../lib/songMarkdownParser.js';
import {songPlayability} from '../../lib/playability.js';
import test from 'node:test';


// A song of a section of four bars, its voices' parts - at 60 beats per minute, of 4 beats of 2 steps, a bar is 4 seconds
function playSong(voices, parts) {
    const {song, errors} = parseSongMarkdown([
        '# Song: Played',
        'genre: Test',
        'bpm: 60',
        'beatsPerBar: 4',
        'stepsPerBeat: 2',
        '',
        '## Voices',
        ...voices,
        '',
        '## verse',
        'chords: C | F | G | C',
        ...parts,
        '',
        '## Form',
        'verse',
        ''
    ].join('\n'));
    assert.deepEqual(errors, []);
    return song;
}


test('songPlayability', () => {
    // A song that a player could play - a saxophone that breathes, a cello's double stop, and a piano's big chord
    assert.deepEqual(songPlayability(playSong(['sax: saxophone 0.8', 'cello: cello 0.6', 'piano: piano 0.5'], [
        'sax:    C5 - - -  D5 - - -  |  E5 - - -  . . . .  |  G5 - - -  F5 - - -  |  E5 - - -  - - . .',
        'cello:  C3+G3 - - -  - - - -',
        'piano:  C3+E3+G3+C4+E4+G4+C5 - - -  - - - -'
    ])), []);

    // Notes outside an instrument's range, a step of more notes than its player plays, and a phrase that never breathes
    assert.deepEqual(songPlayability(playSong(['sax: saxophone 0.8', 'flute: flute 0.7', 'violin: violin 0.6'], [
        'sax:     C5 - - -  D5 - - -  |  E5 - - -  F5 - - -  |  G5 - - -  F5 - - -  |  E5 - - -  - - . .',
        'flute:   G3 - - -  B3 - - -  |  . . . .  . . . .',
        'violin:  C8 - - -  . . . .  |  C4+E4+G4 - - -  . . . .'
    ])), [
        'In "verse", sax (saxophone) plays 15 seconds without a rest - its player breathes at least every 12 seconds: end a ' +
            'long note a step early, or rest, between its phrases',
        'In "verse", flute (flute) plays G3, B3, below its range (C4 to C7) - write them an octave higher',
        'In "verse", violin (violin) plays C8, above its range (G3 to E7) - write them an octave lower',
        'In "verse", violin (violin) plays 3 notes at a step (C4+E4+G4) - its player plays at most 2 notes at a step'
    ]);

    // A bass plays one note at a time - and a part of the chord's notes is its notes at their beats
    assert.deepEqual(songPlayability(playSong(['bass: bass 0.6'], ['bass @C2:  chord - - -  root - - -'])), [
        'In "verse", bass (bass) plays 3 notes at a step (C2+E2+G2) - its player plays at most one note at a step'
    ]);
});
