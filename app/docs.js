// Licensed under the MIT License
// https://github.com/craigahobbs/plunk/blob/main/LICENSE

/** @module app/docs */

import {drums, instruments} from '../plunk/lib/music.js';
import {markdownElements, markdownEscape, markdownParse, schemaDocMarkdown} from '../bare-script/lib/include.js';
import {songMarkdownString} from '../plunk/lib/songMarkdownString.js';
import {songTypes} from '../plunk/lib/model.js';


/** An example song - a valid song, in the song model's order, as JSON text */
export const docsExample = `\
{
    "title": "First Light",
    "genre": "Folk",
    "bpm": 96,
    "beatsPerBar": 4,
    "stepsPerBeat": 2,
    "voices": {
        "bass": {"instrument": "uprightBass", "volume": 0.6},
        "guitar": {"instrument": "acousticGuitar", "volume": 0.5},
        "lead": {"instrument": "flute", "volume": 0.8}
    },
    "drums": {
        "drums": {"volume": 0.7}
    },
    "sections": {
        "verse": {
            "chords": [
                [{"root": "C", "quality": "major"}],
                [{"root": "G", "quality": "major"}],
                [{"root": "A", "quality": "minor"}],
                [{"root": "F", "quality": "major"}, {"root": "G", "quality": "major"}]
            ],
            "parts": {
                "bass": {
                    "low": "E1",
                    "bars": [[[["root"], ["-"]], [["-"], []], [["fifth"], ["-"]], [["root"], []]]]
                },
                "guitar": {
                    "low": "C3",
                    "bars": [[[["chord"], []], [["chord"], ["chord"]], [[], ["chord"]], [["chord"], ["chord"]]]]
                },
                "lead": {"bars": [
                    [[["E5"], ["-"]], [["G5"], ["-"]], [["E5"], ["D5"]], [["C5"], ["-"]]],
                    [[["D5"], ["-"]], [["-"], ["B4"]], [["D5"], ["-"]], [["-"], []]],
                    [[["C5"], ["-"]], [["E5"], ["-"]], [["C5"], ["B4"]], [["A4"], ["-"]]],
                    [[["A4"], ["-"]], [["-"], ["C5"]], [["B4"], ["-"]], [["-"], []]]
                ]}
            },
            "drums": {
                "drums": {
                    "bars": [[[["kick"], ["hihat"]], [["snare"], ["hihat"]], [["kick"], ["hihat"]], [["snare"], ["hihat"]]]],
                    "last": [[["kick"], ["hihat"]], [["snare"], ["hihat"]], [["snare"], ["snare"]], [["lowTom"], ["lowTom"]]]
                }
            }
        },
        "ending": {
            "chords": [
                [{"root": "C", "quality": "major"}]
            ],
            "parts": {
                "bass": {"bars": [[[["C2"], ["-"]], [["-"], ["-"]], [["-"], ["-"]], [["-"], ["-"]]]]},
                "guitar": {"low": "C3", "bars": [[[["chord", "octave"], ["-"]], [["-"], ["-"]], [["-"], ["-"]], [["-"], ["-"]]]]},
                "lead": {"bars": [[[["C5"], ["-"]], [["-"], ["-"]], [["-"], ["-"]], [["-"], []]]]}
            },
            "drums": {
                "drums": {"bars": [[[["kick", "crash"], []], [[], []], [[], []], [[], []]]]}
            }
        }
    },
    "form": [
        {"section": "verse", "level": "soft", "rest": ["lead", "drums"]},
        {"section": "verse", "level": "medium"},
        {"section": "verse", "level": "loud"},
        {"section": "ending"}
    ],
    "description": "A quiet folk tune for the first light of the day - it starts soft, and builds."
}
`;


// The documentation's introduction - how a song plays, and the example song's
const docsIntro = [
    '# Song and album files',
    '',
    'A song file is a JSON object - a song model (see [Song](#struct-song) below). An album file is a JSON object',
    'with the album\'s title, its notes, and its songs - an album model (see [Album](#struct-album) below). A song or an',
    'album can be written in [Song Markdown](#song-markdown), too - a shorter text form of the same models, which AI',
    'models write more reliably. A song\'s or an album\'s **Save** button saves its file, and the library\'s **Load**',
    'button loads a song file (the song is added to the album of your songs, "My Songs") or an album file - JSON or Song',
    'Markdown. A file is checked before it\'s loaded - if it isn\'t valid, its errors are shown. A song\'s description,',
    'and an album\'s notes, are shown with it, and can be read aloud.',
    '',
    '## How a song plays',
    '',
    'A song is a step sequence. A beat is "stepsPerBeat" steps, and a bar is "beatsPerBar" beats - at "bpm" beats',
    'per minute. A song has instrument voices ("voices"), each with its instrument and its volume, and drum voices',
    '("drums"), each with its volume.',
    '',
    '- A **section** has its chords, bar by bar - it\'s as many bars long as it has bars of chords - and the part that',
    '  each voice plays in it: its instrument voices\' parts ("parts") and its drum voices\' parts ("drums"), by voice',
    '  name. A voice that has no part in a section rests for the section.',
    '- A bar\'s **chords** are a list - one chord for the whole bar, two for its halves, or one for each beat: they',
    '  split the bar evenly. A bar that has no chords (a bar of drums alone) is an empty list.',
    '- A **part** is its bars ("bars"). If it has fewer bars than its section, they repeat, in order, to fill the',
    '  section - so a bass line, a strum, a riff, or a drum groove is written once, and a melody has a bar for each of',
    '  the section\'s bars. A part can have a "first" bar and a "last" bar - the section\'s first and last bar, where',
    '  they aren\'t the bars that repeat (a crash, a fill, a chord that\'s held). They are played in place of the',
    '  section\'s first and last bar each time the section is played.',
    '- A **bar** is an array of its beats, a **beat** is an array of its steps, and a **step** is an array of what',
    '  sounds at it - the notes that start at it, or a drum voice\'s drum sounds that are hit at it (e.g.',
    '  `["kick", "hihat"]`). `["-"]` holds the notes of the step before it for another step, and `[]` rests. A hold',
    '  carries over a bar line - a bar that starts with `["-"]` holds the notes that the bar before ended with - but',
    '  not from one section into the next.',
    '- A **note** is a pitch - e.g. `["C4"]` (C4 is middle C), or the chord `["C4", "E4", "G4"]` - or a note of the',
    '  chord that\'s played at its beat: "root", "third", "fifth", "sixth", "seventh", "octave", "bass", "chord" (all of the',
    '  chord\'s notes), and "chord1" to "chord4" (the notes of "chord", one at a time). A bar of notes of the chord',
    '  follows the section\'s chords by itself, so it\'s in harmony with every one of them. A part that has notes of',
    '  the chord has its register ("low") - the lowest note that a chord\'s root is played at. E.g. with the chord A',
    '  minor (A, C, E) and the "low" C3, "root" is A3, "chord" is C3, E3, and A3, and "chord1" is C3. A step can have',
    '  both - e.g. `["chord", "E5"]`.',
    '- The **form** is the sections to play, in order - a section is played again each time it\'s named. An entry of',
    '  the form can have how loud the section is played ("level" - "soft", "medium", or "loud" - it\'s loud, if it has',
    '  none) and the voices that rest in it ("rest") - so a section can be played quietly by a few voices, and then',
    '  loudly by them all. A song is as long as its form - there\'s no shortest or longest song.',
    '- A voice plays its instrument\'s notes - see the instruments below. A note that\'s far outside of an',
    '  instrument\'s range sounds poor.',
    '- Plunk plays with a little expression - a guitar\'s chord is strummed (down on the beat, and up off it),',
    '  and a hi-hat, a ride, a shaker, and a tambourine are louder on the beat than between the beats.',
    '',
    '## An example song',
    '',
    'A song of a bass, a guitar, a flute, and the drums - a four-bar verse that plays three times, and a one-bar',
    'ending. The bass, the guitar, and the drums each have one bar, which repeats - the bass\'s and the guitar\'s are',
    'notes of the chord, so they follow the verse\'s chords (its last bar has two), under the flute\'s tune, and the',
    'drums\' last bar is a fill. The verse is played softly by the bass and the guitar alone, then by everyone, and',
    'then loudly.',
    ''
];


/**
 * Get the Markdown text lines of the song file's guide - how a song plays, an example song, the instruments, and the
 * drums. It's a part of the documentation.
 *
 * @returns {string[]}
 */
export function docsFormat() {
    return [
        ...docsIntro.slice(docsIntro.indexOf('## How a song plays')),
        '~~~ json',
        ...docsExample.trimEnd().split('\n'),
        '~~~',
        '',
        ...docsInstruments()
    ];
}


/**
 * Get the Markdown text lines of the instruments and the drums - each instrument's name, group, range, and sound, and
 * each drum sound's name
 *
 * @returns {string[]}
 */
export function docsInstruments() {
    return [
        '## The instruments',
        '',
        'An instrument voice\'s instrument - each instrument\'s range, whether its notes sound for as long as they\'re',
        'held (or fade as they\'re held), and what it is:',
        '',
        '| Instrument | Group | Range | Held notes | Sound |',
        '| --- | --- | --- | --- | --- |',
        ...instruments.map((instrument) => `| ${instrument.name} | ${instrument.group} | ${instrument.low} - ${instrument.high} | ` +
            `${instrument.held ? 'sound' : 'fade'} | ${markdownEscape(instrument.about)} |`),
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


/**
 * Get the Markdown text lines of the Song Markdown guide - its syntax, how a song plays, an example song, the artwork,
 * and an album. It's the song-writing skill's song file (see app/prompt.js).
 *
 * @returns {string[]}
 */
export function songMarkdownFormat() {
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
        'per minute. Its instrument voices ("## Voices") each have an instrument and a volume, and its drum voices',
        '("## Drums") each have a volume.',
        '',
        '- A **section** ("## verse") has its chords, bar by bar - it\'s as many bars long as it has bars of chords - and',
        '  a line for each voice that plays in it. A voice that has no line in a section rests for the section. The',
        '  "## Voices" and the "## Drums" come before the sections.',
        '- The **chords** line is a chord chart - its bars are separated by "|", and a bar\'s chords by spaces: one chord',
        '  for the whole bar, two for its halves, or one for each beat. A bar that has no chords (a bar of drums alone) is',
        '  ".". A chord is its root, its quality, and maybe a bass note - `C`, `Cm`, `C7`, `Cmaj7`, `Cm7`, `Cm7b5`, `Cdim`,',
        '  `Cdim7`, `Caug`, `Csus2`, `Csus4`, `C5` (a power chord), `C6`, `Cm6`, `C9`, `Cmaj9`, `Cm9`, `Cadd9`, and',
        '  `D/F#`. E.g. `chords: Am | F | C G | E7`.',
        '- A **part** is a voice\'s line - its bars, separated by "|". If it has fewer bars than its section, they repeat,',
        '  in order, to fill the section - so a bass line, a strum, a riff, or a drum groove is written once, and a melody',
        '  has a bar for each of the section\'s bars. A part\'s next bars go on the lines after it, each starting with "|" -',
        '  write a bar on each line. A part can have a first bar and a last bar (e.g. `drums.last:`) - the section\'s first',
        '  and last bar, where they aren\'t the bars that repeat (a crash, a fill, a chord that\'s held). They are played in',
        '  place of the section\'s first and last bar each time the section is played.',
        '- A **bar** is its steps - beatsPerBar x stepsPerBeat tokens, separated by spaces (two spaces between its beats',
        '  make them easy to count). A **step** is `.` (a rest), `-` (hold the notes of the step before it for another',
        '  step), or what sounds at it - the notes that start at it, or a drum voice\'s drum sounds that are hit at it -',
        '  joined with "+" (e.g. `kick+hihat`). A hold carries over a bar line - a bar that starts with `-` holds the',
        '  notes that the bar before ended with - but not from one section into the next.',
        '- A **note** is a pitch - a note name, a sharp ("#") or a flat ("b") if it has one, and an octave from 0 to 8,',
        '  e.g. `C4` (middle C), `F#3`, `Bb2`, or the chord `C4+E4+G4` - or a note of the chord that\'s played at its',
        '  beat: `root`, `third`, `fifth`, `sixth`, `seventh`, `octave`, `bass`, `chord` (all of the chord\'s notes), and',
        '  `chord1` to `chord4` (the notes of `chord`, one at a time). A bar of notes of the chord follows the section\'s',
        '  chords by itself, so it\'s in harmony with every one of them. A part that has notes of the chord has its',
        '  register - its "low", after "@" (e.g. `guitar @C3:`) - the lowest note that a chord\'s root is played at. E.g.',
        '  with the chord A minor (A, C, E) and the low C3, `root` is A3, `chord` is C3, E3, and A3, and `chord1` is C3.',
        '  A step can have both - e.g. `chord+E5`.',
        '- The **form** ("## Form") is the sections to play, in order, a line for each - a section is played again each',
        '  time it\'s named. A line can have how loud the section is played (`soft`, `medium`, or `loud` - it\'s loud, if',
        '  it has none) and, after "rest", the voices that rest in it - so a section can be played quietly by a few',
        '  voices, and then loudly by them all. A song is as long as its form.',
        '- A voice plays its instrument\'s notes - see the instruments below. A note that\'s far outside of an',
        '  instrument\'s range sounds poor.',
        '- Plunk plays with a little expression - a guitar\'s chord is strummed (down on the beat, and up off it),',
        '  and a hi-hat, a ride, a shaker, and a tambourine are louder on the beat than between the beats.',
        '- The **limits**: a song has at most 8 voices, 8 drum voices, 20 sections, and 80 form lines. A section has at',
        '  most 32 bars, a step at most 8 notes (4 drum sounds), and an artwork at most 40 shapes. A title is at most 100',
        '  characters, a genre 50, a description 3000, and an album\'s notes 4000 - and an album has at most 16 songs.',
        '',
        ...docsIntro.slice(docsIntro.indexOf('## An example song')),
        '```',
        ...songMarkdownString(JSON.parse(docsExample)).trimEnd().split('\n'),
        '```',
        '',
        '## An album',
        '',
        'An album file is its "# Album:" heading, its "prompt:" and "model:", its notes (the text under its heading), its',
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
 * Get the documentation's Markdown text lines - the song and album files, how a song plays, an example song, the
 * instruments and the drums, and the models' reference (which is generated from the models)
 *
 * @returns {string[]}
 */
export function docsMarkdown() {
    return [
        ...docsIntro.slice(0, docsIntro.indexOf('## How a song plays')),
        ...docsFormat(),

        // Song Markdown - its syntax, and the example song
        '',
        '## Song Markdown',
        '',
        'Song Markdown is a text form of the song and album models - a song\'s bars are lines of step tokens, its chords',
        'are a chord chart, and its form is a line for each section played. The song-writing skill has its guide. A song',
        'file in Song Markdown:',
        '',
        '~~~',
        ...songMarkdownSyntax,
        '~~~',
        '',
        'The example song, in Song Markdown:',
        '',
        '~~~',
        ...songMarkdownString(JSON.parse(docsExample)).trimEnd().split('\n'),
        '~~~',

        // The models' reference - the song model (and the types it references), and the album model
        '',
        '## Reference',
        '',
        ...docsReference()
    ];
}


/**
 * Get the Markdown text lines of the models' reference - the song model (and the types it references), and the album
 * model. The album's "unwritten" is left out - it's the old writing engine's, and nothing reads it (see the album
 * model).
 *
 * @returns {string[]}
 */
export function docsReference() {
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
            'elem': markdownElements(markdownParse(docsMarkdown()), {'headerIds': true, urlFn})
        };
    }
    return docsElementsCache;
}
