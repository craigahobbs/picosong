// Licensed under the MIT License
// https://github.com/craigahobbs/picosong/blob/main/LICENSE

import {albumMarkdownString, artworkMarkdownString, barMarkdownString, songMarkdownString} from '../../lib/songMarkdownString.js';
import {findSongMarkdown, parseSongMarkdown} from '../../lib/songMarkdownParser.js';
import {originals, originalsText, testAlbum, testSong} from './util.js';
import {strict as assert} from 'node:assert';
import test from 'node:test';



// A value's JSON text, its objects' members sorted - so that two models compare by their values, not their order
function jsonSorted(value) {
    return JSON.stringify(value, (unusedKey, item) => {
        if (item === null || typeof item !== 'object' || Array.isArray(item)) {
            return item;
        }
        return Object.fromEntries(Object.keys(item).sort().map((key) => [key, item[key]]));
    });
}

// The built-in album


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


test('songMarkdownString, the built-in album', () => {
    // An original's file is its album's Song Markdown text
    assert.equal(albumMarkdownString(originals), originalsText);
    const {album, errors} = parseSongMarkdown(albumMarkdownString(originals));
    assert.deepEqual(errors, []);
    assert.equal(jsonSorted(album), jsonSorted(originals));
    for (const song of originals.songs) {
        const {'song': songAgain} = parseSongMarkdown(songMarkdownString(song));
        assert.equal(jsonSorted(songAgain), jsonSorted(song), song.title);
    }
});


test('songMarkdownString, wrapped prose and chord charts', () => {
    const words = (count, word = 'word') => Array.from({'length': count}, () => word).join(' ');
    const song = testSong('Wrapped');
    const {verse} = song.sections;
    verse.chords = Array.from({'length': 10}, (unused, ix) => [{'root': ix % 2 ? 'Db' : 'C', 'quality': ix === 9 ? 'minor7' : 'major'}]);
    song.description = `${words(30)}\n\n${words(5)}`;
    const text = songMarkdownString(song);

    // A paragraph is wrapped at 100 characters, and a long chord chart is four bars to a line, in columns
    const lines = text.split('\n');
    assert.deepEqual(lines.slice(6, 10), [words(20), words(10), '', words(5)]);
    assert.deepEqual(lines.filter((line) => line.includes('Db')), [
        'chords: C | Db   | C | Db',
        '      | C | Db   | C | Db',
        '      | C | Dbm7'
    ]);
    assert.deepEqual(parseSongMarkdown(text).song, song);

    // A paragraph whose wrapped line would read as something else, or whose words aren't one space apart, is one line
    for (const paragraph of [`${words(20)} # heading`, `${words(20)} \`\`\`code`, `${words(20)}  ${words(5)}`]) {
        song.description = paragraph;
        const paragraphText = songMarkdownString(song);
        assert.equal(paragraphText.includes(`\n${paragraph}\n`), true);
        assert.equal(parseSongMarkdown(paragraphText).song.description, paragraph);
    }

    // An album's notes are wrapped, too
    const album = {...testAlbum('Album', 'One'), 'notes': words(30)};
    assert.equal(albumMarkdownString(album).split('\n')[2], words(20));
});


test('albumMarkdownString, values that are JSON text', () => {
    const album = {
        'title': 'Album',
        'notes': 'Notes\nwith a line break',
        'prompt': 'Write "it"',
        'model': 'test-model',
        'unwritten': {'concept': 'More songs', 'songs': [{'title': 'Next', 'description': 'The next song'}]},
        'artwork': {
            'background': {'red': 0, 'green': 16, 'blue': 255},
            'shapes': [
                {'circle': {'color': {'red': 255, 'green': 255, 'blue': 255}, 'x': 50, 'y': 40, 'radius': 20}},
                {'rect': {'color': {'red': 1, 'green': 2, 'blue': 3}, 'opacity': 0.5, 'x': 0, 'y': 70, 'width': 100, 'height': 30}},
                {'line': {'color': {'red': 9, 'green': 9, 'blue': 9}, 'x1': 0, 'y1': 1, 'x2': 2.5, 'y2': 3, 'width': 2}},
                {'polygon': {
                    'color': {'red': 200, 'green': 0, 'blue': 0},
                    'points': [{'x': 1, 'y': 2}, {'x': -3, 'y': 4}, {'x': 5, 'y': 6}, {'x': 0.0000001, 'y': 0}]
                }}
            ]
        },
        'songs': [
            {
                ...parseSongMarkdown(songText).song,
                'description': 'genre: a description that looks like a key',
                'prompt': ' spaced ',
                'model': 'test-model'
            }
        ]
    };
    const text = albumMarkdownString(album);
    assert.match(text, /^notes: "Notes\\nwith a line break"$/m);
    assert.match(text, /^prompt: Write "it"$/m);
    assert.match(text, /^prompt: " spaced "$/m);
    assert.match(text, /^description: genre: a description that looks like a key$/m);
    assert.match(text, /^polygon color=#c80000 1,2 -3,4 5,6 1e-7,0$/m);
    const {'album': albumAgain, errors} = parseSongMarkdown(text);
    assert.deepEqual(errors, []);
    assert.equal(jsonSorted(albumAgain), jsonSorted(album));

    // A paragraph that starts as a code block's fence is a key's - a code block's fence ends the Song Markdown
    const fenceSong = {...album.songs[0], 'description': 'Intro\n\n```not a fence'};
    const fenceText = songMarkdownString(fenceSong);
    assert.match(fenceText, /^description: "Intro\\n\\n```not a fence"$/m);
    assert.equal(jsonSorted(parseSongMarkdown(findSongMarkdown(fenceText)).song), jsonSorted(fenceSong));

    // An album with no notes
    assert.deepEqual(parseSongMarkdown('# Album: Empty\n').album, {'title': 'Empty', 'songs': [], 'notes': ''});
    assert.equal(albumMarkdownString({'title': 'Empty', 'notes': '', 'songs': []}), '# Album: Empty\n');
});


test('songMarkdownString, names that can\'t be written', () => {
    const {song} = parseSongMarkdown(songText);
    assert.throws(() => songMarkdownString({...song, 'voices': {'a b': song.voices.lead}}), {
        'message': 'The voice name "a b" can\'t be written in Song Markdown'
    });
    assert.throws(() => songMarkdownString({...song, 'drums': {'a.b': song.drums.kit}}), {
        'message': 'The drum voice name "a.b" can\'t be written in Song Markdown'
    });
    assert.throws(() => songMarkdownString({...song, 'sections': {'Form': song.sections.verse}}), {
        'message': 'The section name "Form" can\'t be written in Song Markdown'
    });
    assert.throws(() => songMarkdownString({...song, 'voices': {'chords': song.voices.lead}}), {
        'message': 'The voice name "chords" can\'t be written in Song Markdown'
    });
    assert.throws(() => songMarkdownString({...song, 'drums': {'chords': song.drums.kit}}), {
        'message': 'The drum voice name "chords" can\'t be written in Song Markdown'
    });
    assert.throws(() => songMarkdownString({...song, 'drums': {'lead': song.drums.kit}}), {
        'message': 'The drum voice name "lead" can\'t be written in Song Markdown'
    });
    assert.throws(() => songMarkdownString({...song, 'title': 'Two\nlines'}), {
        'message': 'The title "Two\\nlines" can\'t be written in Song Markdown'
    });
    assert.throws(() => albumMarkdownString({'title': ' Spaced', 'notes': '', 'songs': []}), {
        'message': 'The title " Spaced" can\'t be written in Song Markdown'
    });

    // A section can be named "chords"
    const chordsSong = {...song, 'sections': {'chords': song.sections.verse}, 'form': [{'section': 'chords'}]};
    assert.deepEqual(parseSongMarkdown(songMarkdownString(chordsSong)).song, chordsSong);
    assert.throws(() => songMarkdownString({...song, 'sections': {'a b': song.sections.verse}}), {
        'message': 'The section name "a b" can\'t be written in Song Markdown'
    });
});


test('barMarkdownString', () => {
    assert.equal(barMarkdownString([[['kick', 'hihat'], []], [['snare'], ['-']]]), 'kick+hihat .  snare -');
});


test('artworkMarkdownString', () => {
    assert.equal(
        artworkMarkdownString({
            'background': {'red': 250, 'green': 190, 'blue': 110},
            'shapes': [{'circle': {'color': {'red': 255, 'green': 240, 'blue': 200}, 'opacity': 0.5, 'x': 50, 'y': 46, 'radius': 20}}]
        }),
        'background #fabe6e\ncircle x=50 y=46 radius=20 color=#fff0c8 opacity=0.5'
    );
});
