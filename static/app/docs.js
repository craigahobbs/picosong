// Licensed under the MIT License
// https://github.com/craigahobbs/plunk/blob/main/LICENSE

/** @module app/docs */

import {artworkMarkdownString, songMarkdownString} from 'picosong/lib/songMarkdownString.js';
import {drums, instruments} from 'picosong/lib/music.js';
import {markdownElements, markdownEscape, markdownParse, schemaDocMarkdown} from 'bare-script/lib/include.js';
import {songTypes} from 'picosong/lib/model.js';


/** An example song - a valid song model, in the song model's order */
export const docsExample = {
    'title': 'First Light',
    'genre': 'Folk',
    'bpm': 96,
    'beatsPerBar': 4,
    'stepsPerBeat': 2,
    'voices': {
        'bass': {'instrument': 'uprightBass', 'volume': 0.6},
        'guitar': {'instrument': 'acousticGuitar', 'volume': 0.5},
        'lead': {'instrument': 'flute', 'volume': 0.8}
    },
    'drums': {
        'drums': {'volume': 0.7}
    },
    'sections': {
        'verse': {
            'chords': [
                [{'root': 'C', 'quality': 'major'}],
                [{'root': 'G', 'quality': 'major'}],
                [{'root': 'A', 'quality': 'minor'}],
                [{'root': 'F', 'quality': 'major'}, {'root': 'G', 'quality': 'major'}]
            ],
            'parts': {
                'bass': {
                    'low': 'E1',
                    'bars': [[[['root'], ['-']], [['-'], []], [['fifth'], ['-']], [['root'], []]]]
                },
                'guitar': {
                    'low': 'C3',
                    'bars': [[[['chord'], []], [['chord'], ['chord']], [[], ['chord']], [['chord'], ['chord']]]]
                },
                'lead': {'bars': [
                    [[['E5'], ['-']], [['G5'], ['-']], [['E5'], ['D5']], [['C5'], ['-']]],
                    [[['D5'], ['-']], [['-'], ['B4']], [['D5'], ['-']], [['-'], []]],
                    [[['C5'], ['-']], [['E5'], ['-']], [['C5'], ['B4']], [['A4'], ['-']]],
                    [[['A4'], ['-']], [['-'], ['C5']], [['B4'], ['-']], [['-'], []]]
                ]}
            },
            'drums': {
                'drums': {
                    'bars': [[[['kick'], ['hihat']], [['snare'], ['hihat']], [['kick'], ['hihat']], [['snare'], ['hihat']]]],
                    'last': [[['kick'], ['hihat']], [['snare'], ['hihat']], [['snare'], ['snare']], [['lowTom'], ['lowTom']]]
                }
            }
        },
        'ending': {
            'chords': [
                [{'root': 'C', 'quality': 'major'}]
            ],
            'parts': {
                'bass': {'bars': [[[['C2'], ['-']], [['-'], ['-']], [['-'], ['-']], [['-'], ['-']]]]},
                'guitar': {'low': 'C3', 'bars': [[[['chord', 'octave'], ['-']], [['-'], ['-']], [['-'], ['-']], [['-'], ['-']]]]},
                'lead': {'bars': [[[['C5'], ['-']], [['-'], ['-']], [['-'], ['-']], [['-'], []]]]}
            },
            'drums': {
                'drums': {'bars': [[[['kick', 'crash'], []], [[], []], [[], []], [[], []]]]}
            }
        }
    },
    'form': [
        {'section': 'verse', 'level': 'soft', 'rest': ['lead', 'drums']},
        {'section': 'verse', 'level': 'medium'},
        {'section': 'verse', 'level': 'loud'},
        {'section': 'ending'}
    ],
    'description': 'A quiet folk tune for the first light of the day - it starts soft, and builds.'
};


// The example song's description - its sections, and how its parts play
const docsExampleAbout = [
    'A song of a bass, a guitar, a flute, and the drums - a four-bar verse that plays three times, and a one-bar',
    'ending. The bass, the guitar, and the drums each have one bar, which repeats - the bass\'s and the guitar\'s are',
    'notes of the chord, so they follow the verse\'s chords (its last bar has two), under the flute\'s tune, and the',
    'drums\' last bar is a fill. The verse is played softly by the bass and the guitar alone, then by everyone, and',
    'then loudly.'
];


/**
 * The artwork that's the documentation's and the skill's example - a sun over the sea
 *
 * @type {Object}
 */
export const artworkExample = {
    'background': {'red': 250, 'green': 190, 'blue': 110},
    'shapes': [
        {'circle': {'color': {'red': 255, 'green': 240, 'blue': 200}, 'x': 50, 'y': 46, 'radius': 20}},
        {'rect': {'color': {'red': 30, 'green': 70, 'blue': 120}, 'x': 0, 'y': 58, 'width': 100, 'height': 42}},
        {'line': {'color': {'red': 255, 'green': 240, 'blue': 200}, 'x1': 38, 'y1': 68, 'x2': 62, 'y2': 68, 'width': 2}},
        {'polygon': {
            'color': {'red': 20, 'green': 30, 'blue': 60},
            'points': [{'x': 0, 'y': 100}, {'x': 22, 'y': 74}, {'x': 44, 'y': 100}]
        }}
    ]
};


/**
 * Get the Markdown text lines of the instruments and the drums - each instrument's name, group, range, and sound, how
 * its player plays it (an instrument whose parts a player shapes), and each drum sound's name
 *
 * @returns {string[]}
 */
export function docsInstruments() {
    return [
        '## The instruments',
        '',
        'An instrument voice\'s instrument - each instrument\'s range, whether its notes sound for as long as they\'re',
        'held (or fade as they\'re held), the most notes that its player plays at a step ("Notes" - a step has at most 8),',
        'how often its player breathes ("Breath" - a phrase is at most that many seconds without a rest), and what it is:',
        '',
        '| Instrument | Group | Range | Held notes | Notes | Breath | Sound |',
        '| --- | --- | --- | --- | --- | --- | --- |',
        ...instruments.map((instrument) => `| ${instrument.name} | ${instrument.group} | ${instrument.low} - ${instrument.high} | ` +
            `${instrument.held ? 'sound' : 'fade'} | ${instrument.notes ?? ''} | ` +
            `${'breath' in instrument ? `${instrument.breath}s` : ''} | ${markdownEscape(instrument.about)} |`),
        '',
        'Write an instrument\'s part as its player plays it - a part that no player could play sounds like a machine.',
        'How the instruments are played:',
        '',
        ...instruments.filter((instrument) => 'played' in instrument).map(
            (instrument) => `- **${instrument.name}** is played ${instrument.played}`
        ),
        '',
        '## The drums',
        '',
        'The drum sounds of a drum voice\'s steps:',
        '',
        '| Drum | Sound |',
        '| --- | --- |',
        ...Object.entries(drums).map(([drumName, drum]) => `| ${drumName} | ${markdownEscape(drum.about)} |`)
    ];
}


// Song Markdown's syntax - a song file's outline
const songMarkdownSyntax = [
    '# Song: <title>',
    'genre: <genre>',
    'bpm: <beats per minute, 40-240>',
    'beatsPerBar: <2-7>',
    'stepsPerBeat: <1-6 - 2 for eighth notes, 3 for triplets (swing), 4 for sixteenth notes>',
    'prompt: <the request that the song is written from, word for word>',
    'model: <the name of the model that wrote it>',
    '',
    '<the description - a paragraph or two>',
    '',
    '## Voices',
    '<voice>: <instrument> <volume, 0-1>',
    '',
    '## Drums',
    '<drum voice>: <volume, 0-1>',
    '',
    '## <section>',
    'chords: <chord chart>',
    '<voice>: <bars>',
    '<voice> @<low>: <bars>',
    '<voice>.first: <bar>',
    '<voice>.last: <bar>',
    '',
    '## Form',
    '<section> [soft|medium|loud] [rest <voice> ...]',
    '',
    '## Artwork',
    'background #rrggbb',
    '<shape> ...'
];


// Get a link's text - in the documentation, a link to a type of the models' reference (e.g. "struct-voice"), and
// in the skill, which has no reference, the text alone
function typeLink(isDocs, text, typeId) {
    return isDocs ? `[${text}](#${typeId})` : text;
}


/**
 * Get the Markdown text lines of the Song Markdown guide - its syntax, how a song plays, an example song, and an
 * album. It's the documentation's - and it's the text of the song-writing skill's song file (picosong's "SKILL.md",
 * which is written by hand - the documentation's test checks that the skill has it).
 *
 * @param {boolean} [isDocs = false] - If true, the guide is the documentation's - its words that are the models' types
 *     link to the types' reference
 * @returns {string[]}
 */
export function songMarkdownFormat(isDocs = false) {
    const link = (text, typeId) => typeLink(isDocs, text, typeId);
    return [
        'A song file is written in Song Markdown - a "# Song:" heading, a few "key: value" lines, its description, and',
        'then its subsections, each a "##" heading. A name (of a voice, or of a section) has no spaces, and none of',
        '`: | @ . + #`.',
        '',
        '```',
        ...songMarkdownSyntax,
        '```',
        '',
        '## How a song plays',
        '',
        'A song is a step sequence. A beat is "stepsPerBeat" steps, and a bar is "beatsPerBar" beats - at "bpm" beats',
        `per minute. Its ${link('instrument voices', 'struct-voice')} ("## Voices") each have an ` +
            `${link('instrument', 'enum-instrument')} and a volume, and its ${link('drum voices', 'struct-drumvoice')}`,
        '("## Drums") each have a volume.',
        '',
        `- A **${link('section', 'struct-section')}** ("## verse") has its chords, bar by bar - it's as many bars long ` +
            'as it has bars of chords - and',
        '  a line for each voice that plays in it. A voice that has no line in a section rests for the section. The',
        '  "## Voices" and the "## Drums" come before the sections.',
        `- The **${link('chords', 'typedef-barchords')}** line is a chord chart - its bars are separated by "|", and a ` +
            'bar\'s chords by spaces: one chord',
        '  for the whole bar, two for its halves, or one for each beat. A bar that has no chords (a bar of drums alone) is',
        `  ".". A ${link('chord', 'struct-chord')} is its root, its ${link('quality', 'enum-chordquality')}, and maybe ` +
            'a bass note - `C`, `Cm`, `C7`, `Cmaj7`, `Cm7`, `Cm7b5`, `Cdim`,',
        '  `Cdim7`, `Caug`, `Csus2`, `Csus4`, `C5` (a power chord), `C6`, `Cm6`, `C9`, `Cmaj9`, `Cm9`, `Cadd9`, and',
        '  `D/F#`. E.g. `chords: Am | F | C G | E7`.',
        `- A **${link('part', 'struct-part')}** is a voice's line - its bars, separated by "|". If it has fewer bars ` +
            'than its section, they repeat,',
        '  in order, to fill the section - so a bass line, a strum, a riff, or a drum groove is written once, and a melody',
        '  has a bar for each of the section\'s bars. A part\'s next bars go on the lines after it, each starting with "|" -',
        '  write a bar on each line. A part can have a first bar and a last bar (e.g. `drums.last:`) - the section\'s first',
        '  and last bar, where they aren\'t the bars that repeat (a crash, a fill, a chord that\'s held). They are played in',
        '  place of the section\'s first and last bar each time the section is played.',
        `- A **${link('bar', 'typedef-bar')}** is its steps - beatsPerBar x stepsPerBeat tokens, separated by spaces ` +
            '(two spaces between its beats',
        `  make them easy to count). A **${link('step', 'typedef-step')}** is \`.\` (a rest), \`-\` (hold the notes ` +
            'of the step before it for another',
        '  step), or what sounds at it - the notes that start at it, or a drum voice\'s drum sounds that are hit at it -',
        '  joined with "+" (e.g. `kick+hihat`). A hold carries over a bar line - a bar that starts with `-` holds the',
        '  notes that the bar before ended with - but not from one section into the next.',
        `- A **${link('note', 'enum-note')}** is a ${link('pitch', 'enum-pitch')} - a note name, a sharp ("#") or a ` +
            'flat ("b") if it has one, and an octave from 0 to 8,',
        '  e.g. `C4` (middle C), `F#3`, `Bb2`, or the chord `C4+E4+G4` - or a note of the chord that\'s played at its',
        '  beat: `root`, `third`, `fifth`, `sixth`, `seventh`, `octave`, `bass`, `chord` (all of the chord\'s notes), and',
        '  `chord1` to `chord4` (the notes of `chord`, one at a time). A bar of notes of the chord follows the section\'s',
        '  chords by itself, so it\'s in harmony with every one of them. A part that has notes of the chord has its',
        '  register - its "low", after "@" (e.g. `guitar @C3:`) - the lowest note that a chord\'s root is played at. E.g.',
        '  with the chord A minor (A, C, E) and the low C3, `root` is A3, `chord` is C3, E3, and A3, and `chord1` is C3.',
        '  A step can have both - e.g. `chord+E5`.',
        `- The **${link('form', 'struct-formentry')}** ("## Form") is the sections to play, in order, a line for each - ` +
            'a section is played again each',
        `  time it's named. A line can have how ${link('loud', 'enum-level')} the section is played (\`soft\`, ` +
            '`medium`, or `loud` - it\'s loud, if',
        '  it has none) and, after "rest", the voices that rest in it - so a section can be played quietly by a few',
        '  voices, and then loudly by them all. A song is as long as its form.',
        '- A voice plays its instrument\'s notes - see the instruments below. A note that\'s far outside of an',
        '  instrument\'s range sounds poor.',
        '- A song is played with a little expression - a guitar\'s chord is strummed (down on the beat, and up off it),',
        '  and a hi-hat, a ride, a shaker, and a tambourine are louder on the beat than between the beats.',
        '- The **limits**: a song has at most 8 voices, 8 drum voices, 20 sections, and 80 form lines. A section has at',
        '  most 32 bars, a step at most 8 notes (4 drum sounds), and an artwork at most 40 shapes. A title is at most 100',
        '  characters, a genre 50, a description 3000, and an album\'s notes 4000 - and an album has at most 16 songs.',
        '',
        '## An example song',
        '',
        ...docsExampleAbout,
        '',
        '```',
        ...songMarkdownString(docsExample).trimEnd().split('\n'),
        '```',
        '',
        '## An album',
        '',
        `An ${link('album', 'struct-album')} file is its "# Album:" heading, its "prompt:" and "model:", its notes (the ` +
            'text under its heading), its',
        '"## Artwork", and then its songs, each starting with its own "# Song:" heading:',
        '',
        '```',
        '# Album: <title>',
        'prompt: <the request that the album is written from, word for word>',
        'model: <the name of the model that wrote it>',
        '',
        '<the album\'s notes>',
        '',
        '## Artwork',
        '...',
        '',
        '# Song: <the first song\'s title>',
        '...',
        '',
        '# Song: <the second song\'s title>',
        '...',
        '```'
    ];
}


/**
 * Get the Markdown text lines of the artwork's Song Markdown - its picture's shapes and colors, and an example. It's
 * the documentation's, and the text of the song-writing skill's (see "songMarkdownFormat").
 *
 * @param {boolean} [isDocs = false] - If true, the lines are the documentation's - its words that are the models'
 *     types link to the types' reference
 * @returns {string[]}
 */
export function artworkMarkdownFormat(isDocs = false) {
    const link = (text, typeId) => typeLink(isDocs, text, typeId);
    return [
        'The picture is 100 units wide and 100 high - (0, 0) is its top-left corner. The "## Artwork" has a background',
        `line, and then a line for each ${link('shape', 'union-artworkshape')}, in the order they're drawn (a shape ` +
            'covers the shapes before it): a',
        `"${link('circle', 'struct-artworkcircle')}" (x=, y=, radius=), a "${link('rect', 'struct-artworkrect')}" (x=, ` +
            `y=, width=, height=), a "${link('line', 'struct-artworkline')}" (x1=, y1=, x2=, y2=, width=), or a`,
        `"${link('polygon', 'struct-artworkpolygon')}" (its 3 to 12 corners, each "x,y"). A ${link('color', 'struct-color')} ` +
            'is "#rrggbb", and every shape has its color= and can have',
        'an opacity= (from 0 to 1). For example - a sun over the sea:',
        '',
        '```',
        '## Artwork',
        artworkMarkdownString(artworkExample),
        '```'
    ];
}


/**
 * Get the documentation's Markdown text lines - Song Markdown: its syntax, how a song plays, an example song, an album,
 * the artwork, the instruments and the drums - and the reference of the song model, which Song Markdown is a text of
 * (it's generated from the models)
 *
 * @returns {string[]}
 */
export function docsMarkdown() {
    return [
        '# Song Markdown',
        '',
        'A song is written in Song Markdown - its chords bar by bar, the parts that its instruments and its drums play,',
        'and its arrangement, as a songwriter thinks of it. It\'s what an AI model writes for Plunk, and what the',
        'library\'s **Load** button and the create view\'s **Paste and Load** load - a song is added to the album of your',
        'songs, "My Songs". A file is checked before it\'s loaded - if it isn\'t valid, its errors are shown, each with its',
        'line. A song\'s description, and an album\'s notes, are shown with it, and can be read aloud.',
        '',
        'Song Markdown is a text of Plunk\'s song model ([Song](#struct-song) - see the [Reference](#reference) below).',
        'A song\'s or an album\'s **Save** button saves its model as JSON, and **Load** loads JSON, too.',
        '',
        ...songMarkdownFormat(true),
        '',
        '## The artwork',
        '',
        'A song\'s artwork, and an album\'s, is a square picture made of a few simple, flat-colored shapes - its',
        '"## Artwork" ([Artwork](#struct-artwork)):',
        '',
        ...artworkMarkdownFormat(true),
        '',
        ...docsInstruments(),

        // The models' reference
        '',
        '## Reference',
        '',
        'The song and album models - Song Markdown is read as them, and a JSON song file is one:',
        '',
        ...docsReference()
    ];
}


// Get the Markdown text lines of the models' reference - the song model (and the types it references), and the album
// model. The album's "unwritten" is left out - it's the old writing engine's, and nothing reads it (see the album model).
function docsReference() {
    return [
        ...schemaDocMarkdown(songTypes, 'Song', {'headerPrefix': '###'}),
        '',
        '---',
        '',
        ...schemaDocMarkdown(songTypes, 'Album', {'headerPrefix': '###', 'hideReferenced': true}).
            filter((line) => !line.startsWith('| unwritten '))
    ];
}


/**
 * Get the URL of a link of the documentation - a link to one of its headers (e.g. "#struct-song") is the header's URL
 *
 * @param {string} url - The link's URL
 * @param {function} headerHref - The function that gets the URL of a header of the documentation
 * @returns {string}
 */
export function docsURL(url, headerHref) {
    return url.startsWith('#') ? headerHref(url.slice(1)) : url;
}


// The documentation view's element model - it's the same whenever it's shown, so it's made once
let docsElementsCache = null;


// Get a Markdown model whose code blocks that have no language are Markdown's - the documentation's code blocks are
// Song Markdown, and they're highlighted as Markdown is (their fences are the song-writing skill's, too, so they're
// written without a language)
function markdownCodeBlocks(markdown) {
    for (const part of markdown.parts) {
        if ('codeBlock' in part) {
            part.codeBlock.language ??= 'markdown';
        }
    }
    return markdown;
}


/**
 * Create the documentation view's element model. The documentation's links to its headers are the application's URLs -
 * the documentation view's, with the header to show.
 *
 * @param {function} headerHref - The function that gets the URL of a header of the documentation - it's called with
 *     the header's ID
 * @returns {Object}
 */
export function docsElements(headerHref) {
    if (docsElementsCache === null) {
        const urlFn = ([url]) => docsURL(url, headerHref);
        docsElementsCache = {
            'html': 'div',
            'attr': {'class': 'markdown'},
            'elem': markdownElements(markdownCodeBlocks(markdownParse(docsMarkdown())), {'headerIds': true, urlFn})
        };
    }
    return docsElementsCache;
}
