// Licensed under the MIT License
// https://github.com/craigahobbs/picosong/blob/main/LICENSE

/** @module lib/model */

import {SchemaValidationError, schemaParse, schemaValidate} from 'bare-script/lib/include.js';
import {drums, instruments, pitchClasses, pitchNumbers, pitches} from './music.js';


// The Schema Markdown of an enumeration of values - each a description (or null) and a value
function enumText(description, name, values) {
    const lines = [`# ${description}`, `enum ${name}`];
    for (const [valueDescription, value] of values) {
        if (valueDescription !== null) {
            lines.push('', `    # ${valueDescription}`);
        }
        lines.push(`    "${value}"`);
    }
    return lines.join('\n');
}


// The song and album models' Schema Markdown
const songTypesText = `\
# An album - a collection of songs with notes
struct Album

    # The album's title
    string(len > 0, len <= 100) title

    # The album's notes - what the album is about, and what's worth saying about its songs
    string(len <= 4000) notes

    # The album's songs
    Song[len <= 16] songs

    # The description that the album was first written from, if an AI model wrote it
    optional string(len > 0, len <= 3000) prompt

    # The ID of the AI model that wrote the album, if one did
    optional string(len > 0, len <= 100) model

    # The URL of the album's file (Song Markdown or JSON), if it's published - an album that has one can be shared: its
    # share link loads the file into the library of whoever opens it
    optional string(len > 0, len <= 1000) url

    # The album's artwork, if it has any
    optional Artwork artwork

    # What the album has yet to have, if an AI model's writing of it was interrupted. Plunk no longer writes an
    # album a song at a time - the member is here so that an album file that has it is still an album file.
    optional AlbumUnwritten unwritten

# What an album has yet to have - an AI model was writing it, and its writing was interrupted (or a song of it
# was not written)
struct AlbumUnwritten

    # The album's concept - what its songs are written from
    string(len > 0, len <= 3000) concept

    # The songs that are yet to be written
    UnwrittenSong[len > 0, len <= 16] songs

# A song that is yet to be written
struct UnwrittenSong

    # The song's title
    string(len > 0, len <= 100) title

    # The song's description - what the song is written from
    string(len > 0, len <= 3000) description

# A song - a step sequence. A beat is "stepsPerBeat" steps, and a bar is "beatsPerBar" beats. The song's sections
# are its music - each section has its chords, and the part that each of the song's voices plays in it - and its
# form is the order in which its sections are played.
struct Song

    # The song's title
    string(len > 0, len <= 100) title

    # The song's genre (e.g. "Chicago Blues") - its style's name, alone or with words of its own
    string(len > 0, len <= 50) genre

    # The tempo, in beats per minute
    int(>= 40, <= 240) bpm

    # The number of beats in a bar
    int(>= 2, <= 7) beatsPerBar

    # The number of steps in a beat - 2 for eighth notes, 3 for triplets (swing), 4 for sixteenth notes
    int(>= 1, <= 6) stepsPerBeat

    # The instrument voices, by voice name
    Voice{len <= 8} voices

    # The drum voices, by voice name
    DrumVoice{len <= 8} drums

    # The sections, by section name
    Section{len > 0, len <= 20} sections

    # The form - the sections to play, in order. A section is played again each time it is named.
    FormEntry[len > 0, len <= 80] form

    # The song's description - its mood, the idea behind it, and how it unfolds
    optional string(len > 0, len <= 3000) description

    # The description that the song was first written from, if an AI model wrote it
    optional string(len > 0, len <= 3000) prompt

    # The ID of the AI model that wrote the song, if one did
    optional string(len > 0, len <= 100) model

    # The song's artwork, if it has any
    optional Artwork artwork

# An instrument voice
struct Voice

    # The voice's instrument
    Instrument instrument

    # The voice's volume
    float(>= 0, <= 1) volume

# A drum voice
struct DrumVoice

    # The voice's volume
    float(>= 0, <= 1) volume

# An entry of a song's form - a section, and how it is played
struct FormEntry

    # The section's name
    string(len > 0) section

    # How loud the section is played - it's loud if it has none
    optional Level level

    # The names of the voices (and the drum voices) that rest - every voice plays if it has none
    optional string(len > 0)[len <= 16] rest

# How loud a section is played
enum Level

    # Soft - a quiet intro, a breakdown, or an ending that fades
    soft

    # Medium - a verse that leaves room for the chorus to lift
    medium

    # Loud - a chorus, a solo, or a climax
    loud

# A section of a song - its chords, and the part that each voice plays in it. A voice that has no part in the section
# rests for the section.
struct Section

    # The section's chords, bar by bar - the section is as many bars long as it has bars of chords
    BarChords[len > 0, len <= 32] chords

    # The instrument voices' parts, by voice name
    Part{} parts

    # The drum voices' parts, by voice name
    DrumPart{} drums

# A bar's chords - the chords that are played in the bar, which split it evenly: one chord for the whole bar, two
# chords for its halves, or a chord for each of its beats. A bar that has no chords (e.g. a bar of drums alone) is
# empty.
typedef Chord[len <= 7] BarChords

# An instrument voice's part in a section
struct Part

    # The part's register - the lowest note that a chord's root is played at (e.g. with "E1", the root of "C" is "C2",
    # and the root of "E" is "E1"). A part that has notes of a chord ("root", "chord" ...) has its register.
    optional Pitch low

    # The part's bars. If the part has fewer bars than its section, they repeat, in order, to fill the section - so a
    # bass line, a strum, or a riff that repeats is written once.
    Bar[len > 0, len <= 32] bars

    # The bar that the section's first bar is, if it isn't the first of "bars"
    optional Bar first

    # The bar that the section's last bar is, if it isn't the last of "bars" as they repeat (e.g. a fill, or a chord
    # that is held)
    optional Bar last

# A bar of an instrument voice - its beats, "beatsPerBar" of them
typedef Beat[len > 0, len <= 7] Bar

# A beat of an instrument voice - its steps, "stepsPerBeat" of them
typedef Step[len > 0, len <= 6] Beat

# A step of an instrument voice - the notes that start at the step. A step that has no notes is a rest.
typedef Note[len <= 8] Step

# A note - a pitch (for a melody, a solo, or a riff), a note of the chord that is played at the note's beat (for a
# part that follows the section's chords by itself - a beat that has no chord is a rest), or "-"
enum Note (Pitch)

    # Hold the notes of the step before it for another step. A step that has other notes, too, plays them over the notes
    # that it holds, and they ring on together (a picked chord) - but a note that it plays again starts again.
    "-"

    # The chord's root - the first one at or above the part's low note
    root

    # The chord's third, above the root (a suspended chord's second or fourth) - a chord that has none plays its fifth
    third

    # The chord's fifth, above the root
    fifth

    # The sixth above the root (e.g. the "A" above a "C") - for a boogie or a walking bass line
    sixth

    # The chord's seventh (or its sixth), above the root - a chord that has none plays the root an octave higher
    seventh

    # The root, an octave higher
    octave

    # The chord's bass note - its root, unless the chord has another bass note - the first one at or above the
    # part's low note
    bass

    # All of the chord's notes, close together - each is the first one at or above the part's low note, so the notes
    # stay in one octave, and one chord moves smoothly to the next
    chord

    # The lowest of the notes of "chord"
    chord1

    # The second lowest of the notes of "chord"
    chord2

    # The third lowest of the notes of "chord" - past the chord's highest note, the notes go on an octave higher
    chord3

    # The fourth lowest of the notes of "chord" - past the chord's highest note, the notes go on an octave higher
    chord4

# A drum voice's part in a section
struct DrumPart

    # The part's bars. If the part has fewer bars than its section, they repeat, in order, to fill the section - so a
    # groove is written once.
    DrumBar[len > 0, len <= 32] bars

    # The bar that the section's first bar is, if it isn't the first of "bars" (e.g. a bar that starts with a crash)
    optional DrumBar first

    # The bar that the section's last bar is, if it isn't the last of "bars" as they repeat (e.g. a fill)
    optional DrumBar last

# A bar of a drum voice - its beats, "beatsPerBar" of them
typedef DrumBeat[len > 0, len <= 7] DrumBar

# A beat of a drum voice - its steps, "stepsPerBeat" of them
typedef DrumStep[len > 0, len <= 6] DrumBeat

# A step of a drum voice - the drum sounds that are hit at the step. A step that has no drum sounds is a rest.
typedef Drum[len <= 4] DrumStep

# A song's or an album's artwork - a square picture of simple, flat-colored shapes. The picture is 100 units wide and
# 100 units high - (0, 0) is its top-left corner, and (100, 100) is its bottom-right corner.
struct Artwork

    # The background color
    Color background

    # The shapes, in the order they are drawn - a shape covers the shapes before it
    ArtworkShape[len > 0, len <= 40] shapes

# A shape of an artwork
union ArtworkShape
    ArtworkCircle circle
    ArtworkRect rect
    ArtworkLine line
    ArtworkPolygon polygon

# A circle
struct ArtworkCircle

    # The circle's color
    Color color

    # The circle's opacity - it's solid (1) if it has none
    optional float(> 0, <= 1) opacity

    # The circle's center
    float(>= -100, <= 200) x
    float(>= -100, <= 200) y

    # The circle's radius
    float(> 0, <= 200) radius

# A rectangle
struct ArtworkRect

    # The rectangle's color
    Color color

    # The rectangle's opacity - it's solid (1) if it has none
    optional float(> 0, <= 1) opacity

    # The rectangle's top-left corner
    float(>= -100, <= 200) x
    float(>= -100, <= 200) y

    # The rectangle's size
    float(> 0, <= 300) width
    float(> 0, <= 300) height

# A line
struct ArtworkLine

    # The line's color
    Color color

    # The line's opacity - it's solid (1) if it has none
    optional float(> 0, <= 1) opacity

    # The line's ends
    float(>= -100, <= 200) x1
    float(>= -100, <= 200) y1
    float(>= -100, <= 200) x2
    float(>= -100, <= 200) y2

    # The line's width
    float(> 0, <= 100) width

# A polygon
struct ArtworkPolygon

    # The polygon's color
    Color color

    # The polygon's opacity - it's solid (1) if it has none
    optional float(> 0, <= 1) opacity

    # The polygon's corners
    ArtworkPoint[len >= 3, len <= 12] points

# A point of a polygon
struct ArtworkPoint
    float(>= -100, <= 200) x
    float(>= -100, <= 200) y

# A color - its red, its green, and its blue, each from 0 to 255
struct Color
    int(>= 0, <= 255) red
    int(>= 0, <= 255) green
    int(>= 0, <= 255) blue

# A chord
struct Chord

    # The chord's root (e.g. the "A" of "Am7")
    PitchClass root

    # The chord's quality
    ChordQuality quality

    # The chord's bass note, if it isn't the root (e.g. the "F#" of "D/F#")
    optional PitchClass bass

# A chord's quality
enum ChordQuality

    # A major triad (e.g. "C")
    major

    # A minor triad (e.g. "Cm")
    minor

    # A dominant seventh (e.g. "C7")
    dominant7

    # A major seventh (e.g. "Cmaj7")
    major7

    # A minor seventh (e.g. "Cm7")
    minor7

    # A half-diminished seventh (e.g. "Cm7b5")
    halfDiminished7

    # A diminished triad (e.g. "Cdim")
    diminished

    # A diminished seventh (e.g. "Cdim7")
    diminished7

    # An augmented triad (e.g. "Caug")
    augmented

    # A suspended second (e.g. "Csus2")
    sus2

    # A suspended fourth (e.g. "Csus4")
    sus4

    # A power chord - the root and the fifth (e.g. "C5")
    power

    # A major sixth (e.g. "C6")
    major6

    # A minor sixth (e.g. "Cm6")
    minor6

    # A dominant ninth (e.g. "C9")
    dominant9

    # A major ninth (e.g. "Cmaj9")
    major9

    # A minor ninth (e.g. "Cm9")
    minor9

    # A major triad with an added ninth (e.g. "Cadd9")
    add9
`;


/**
 * The song and album models, defined with Schema Markdown - every song that picosong plays is a "Song", and its songs are
 * collected in albums ("Album"). The models are used to create songs and albums, to validate them, and to play them.
 * The "Instrument" type is picosong's instruments, and the "Pitch", "PitchClass", and "Drum" types are its pitches and
 * its drum sounds (see lib/music.js).
 */
export const songTypes = schemaParse([
    songTypesText,
    enumText('An instrument', 'Instrument', instruments.map((instrument) => [null, instrument.name])),
    enumText(
        'A pitch - a pitch class and an octave, from 0 to 8 (e.g. "C4" is middle C, and "A4" is the A above it)',
        'Pitch',
        pitches.map((pitch) => [null, pitch])
    ),
    enumText(
        'A pitch class - a note name, with a sharp ("#") or a flat ("b") if it has one',
        'PitchClass',
        pitchClasses.map((pitchClass) => [null, pitchClass])
    ),
    enumText(
        'A drum sound',
        'Drum',
        Object.entries(drums).map(([drumName, drum]) => [`${drum.about.slice(0, 1).toUpperCase()}${drum.about.slice(1)}`, drumName])
    )
].join('\n\n'));


// The most errors that validating a song or an album reports
const errorsMax = 12;


// The least difference of luminance of an artwork's background and the shape that stands out from it the most
const artworkContrast = 0.3;


/**
 * Get the error message of a value that isn't of a model type - null if it is
 *
 * @param {Object} types - The type model
 * @param {string} typeName - The type name
 * @param {*} value - The value
 * @returns {?string}
 */
export function typeError(types, typeName, value) {
    try {
        schemaValidate(types, typeName, value);
    } catch (error) {
        /* node:coverage ignore next 3 */
        if (!(error instanceof SchemaValidationError)) {
            throw error;
        }
        return error.message;
    }
    return null;
}


/**
 * Validate a song. A song is valid if it's a song model "Song" that has a voice, whose sections' bars' chords split
 * their bars evenly, whose sections' parts are its voices' (of whole bars of whole beats, no more than their sections
 * have - a part that has notes of a chord has its register), and whose form names its sections and its voices.
 *
 * It's for a song from outside the application - a file that's fetched from a URL it was given, say. The library's
 * functions that take a song assume that it's valid, and don't check it. A song that's parsed from Song Markdown is
 * validated as it's parsed. Validating a song takes tens of milliseconds.
 *
 * @param {*} song - The song - any value
 * @returns {string[]} The song's error messages - empty if the song is valid
 */
export function validateSong(song) {
    // A song model?
    const schemaError = typeError(songTypes, 'Song', song);
    if (schemaError !== null) {
        return [schemaError];
    }
    return songErrors(song);
}


// The errors of a song model - what its model's types don't say (see validateSong). A song is validated as a model once -
// an album's songs are validated as the album's (the model's validation is most of a song's validation).
function songErrors(song) {
    const {voices, 'drums': drumVoices, sections, beatsPerBar} = song;
    const errors = [];
    if (!Object.keys(voices).length && !Object.keys(drumVoices).length) {
        errors.push('The song has no voices');
    }

    // The sections' chords, and their parts
    for (const [sectionName, section] of Object.entries(sections)) {
        const barCount = section.chords.length;
        errors.push(...chordsErrors(beatsPerBar, sectionName, section.chords));
        for (const partKind of ['parts', 'drums']) {
            const isDrums = partKind === 'drums';
            const kindVoices = isDrums ? drumVoices : voices;
            const kindNames = Object.keys(kindVoices);
            for (const [voiceName, part] of Object.entries(section[partKind])) {
                const partTitle = `Section "${sectionName}" ${isDrums ? 'drum voice' : 'voice'} "${voiceName}"`;
                if (!Object.hasOwn(kindVoices, voiceName)) {
                    const kindText = kindNames.length ? ` (${kindNames.join(', ')})` : ' - it has none';
                    errors.push(`${partTitle} is not one of the song's ${isDrums ? 'drum voices' : 'voices'}${kindText}`);
                    continue;
                }

                // The part has no more bars than the section
                if (part.bars.length > barCount) {
                    errors.push(`${partTitle} has ${part.bars.length} bars - the section has ${barCount}`);
                }

                // The part's bars, and its first and its last bar
                const partBars = [];
                for (const [ixBar, bar] of part.bars.entries()) {
                    partBars.push(bar);
                    errors.push(...barErrors(song, bar, `${partTitle} bar ${ixBar + 1}`));
                }
                for (const barName of ['first', 'last']) {
                    if (barName in part) {
                        partBars.push(part[barName]);
                        errors.push(...barErrors(song, part[barName], `${partTitle} ${barName} bar`));
                    }
                }

                // A part that has notes of a chord has its register
                const chordNote = !isDrums && !('low' in part) ? barsChordNote(partBars) : null;
                if (chordNote !== null) {
                    errors.push(
                        `${partTitle} has notes of a chord ("${chordNote}") but no "low" - the lowest note that a chord's root is played at`
                    );
                }
            }
        }
    }

    // The form
    for (const [ixEntry, entry] of song.form.entries()) {
        if (!Object.hasOwn(sections, entry.section)) {
            errors.push(`The form has the unknown section "${entry.section}"`);
        }
        for (const voiceName of entry.rest ?? []) {
            if (!Object.hasOwn(voices, voiceName) && !Object.hasOwn(drumVoices, voiceName)) {
                errors.push(
                    `The form's entry ${ixEntry + 1} ("${entry.section}") rests "${voiceName}", which is not one of the song's voices`
                );
            }
        }
    }

    // The artwork
    if ('artwork' in song) {
        errors.push(...validateArtwork(song.artwork));
    }
    return errors.slice(0, errorsMax);
}


/**
 * Get the error messages of a section's bars' chords - a bar's chords split the bar evenly, so a bar has as many
 * chords as divide its beats (or none - a bar of drums alone)
 *
 * @param {number} beatsPerBar - The number of beats in a bar
 * @param {string} sectionName - The section's name
 * @param {Object[][]} chords - The section's bars' chords
 * @returns {string[]}
 */
export function chordsErrors(beatsPerBar, sectionName, chords) {
    const errors = [];
    for (const [ixBar, barChords] of chords.entries()) {
        const count = barChords.length;
        if (count && beatsPerBar % count) {
            errors.push(
                `Section "${sectionName}" bar ${ixBar + 1} has ${count} chords - a bar of ${beatsPerBar} beats has ` +
                    `${chordCounts(beatsPerBar).join(' or ')} chords`
            );
        }
    }
    return errors;
}


/**
 * Get the numbers of chords that a bar can have - the numbers that divide the bar's beats
 *
 * @param {number} beatsPerBar - The number of beats in a bar
 * @returns {number[]}
 */
export function chordCounts(beatsPerBar) {
    const counts = [];
    for (let count = 1; count <= beatsPerBar; count++) {
        if (!(beatsPerBar % count)) {
            counts.push(count);
        }
    }
    return counts;
}


/**
 * Get the first note of a chord (e.g. "root") of an instrument voice's bars - null if they have none
 *
 * @param {string[][][][]} bars - The bars
 * @returns {?string}
 */
export function barsChordNote(bars) {
    for (const note of bars.flat(3)) {
        if (note !== '-' && !(note in pitchNumbers)) {
            return note;
        }
    }
    return null;
}


// Get the error messages of a bar - it has the song's beats, and a beat has the song's steps
function barErrors(song, bar, barTitle) {
    const errors = [];
    if (bar.length !== song.beatsPerBar) {
        errors.push(`${barTitle} has ${bar.length} beats - a bar has ${song.beatsPerBar}`);
    }
    for (const [ixBeat, beat] of bar.entries()) {
        if (beat.length !== song.stepsPerBeat) {
            errors.push(`${barTitle} beat ${ixBeat + 1} has ${beat.length} steps - a beat has ${song.stepsPerBeat}`);
        }
    }
    return errors;
}


/**
 * Validate an artwork. An artwork is valid if it's an artwork model "Artwork" that has a shape whose color stands out
 * from its background.
 *
 * @param {*} artwork - The artwork
 * @returns {string[]} The artwork's error messages - empty if the artwork is valid
 */
export function validateArtwork(artwork) {
    const schemaError = typeError(songTypes, 'Artwork', artwork);
    if (schemaError !== null) {
        return [schemaError];
    }
    const background = colorLuminance(artwork.background);
    const contrast = Math.max(...artwork.shapes.map((shape) => Math.abs(colorLuminance(Object.values(shape)[0].color) - background)));
    if (contrast < artworkContrast) {
        return [
            "The artwork has little contrast - none of its shapes' colors stands out from its background. Use bright colors on a " +
                'dark background, or dark colors on a light one.'
        ];
    }
    return [];
}


// Get a color's luminance, from 0 (black) to 1 (white)
function colorLuminance(color) {
    return (0.299 * color.red + 0.587 * color.green + 0.114 * color.blue) / 255;
}


/**
 * Validate an album. An album is valid if it's an album model "Album" of valid songs. It's for an album from outside
 * the application, as [validateSong]{@link module:lib/model.validateSong} is for a song.
 *
 * @param {*} album - The album - any value
 * @returns {string[]} The album's error messages - empty if the album is valid
 */
export function validateAlbum(album) {
    const schemaError = typeError(songTypes, 'Album', album);
    if (schemaError !== null) {
        return [schemaError];
    }
    const errors = 'artwork' in album ? validateArtwork(album.artwork) : [];
    for (const [ixSong, song] of album.songs.entries()) {
        errors.push(...songErrors(song).map((songError) => `Song ${ixSong + 1} ("${song.title}"): ${songError}`));
    }
    return errors.slice(0, errorsMax);
}


/**
 * Get the JSON text of a value of a model type - a struct's members are in the type's order, which is the order in
 * which a song is written (its voices, then its sections, and its form)
 *
 * @param {Object} types - The type model
 * @param {string} typeName - The type name
 * @param {*} value - The value
 * @returns {string}
 */
export function typeJSON(types, typeName, value) {
    return typeJSONHelper(types, {'user': typeName}, value);
}


function typeJSONHelper(types, type, value) {
    if ('array' in type) {
        return `[${value.map((item) => typeJSONHelper(types, type.array.type, item)).join(', ')}]`;
    } else if ('dict' in type) {
        const items = Object.entries(value).map(([key, item]) => `${JSON.stringify(key)}: ${typeJSONHelper(types, type.dict.type, item)}`);
        return `{${items.join(', ')}}`;
    }
    const userType = 'user' in type ? types[type.user] : null;
    if (userType !== null && 'typedef' in userType) {
        return typeJSONHelper(types, userType.typedef.type, value);
    } else if (userType === null || !('struct' in userType)) {
        return JSON.stringify(value);
    }

    // A struct (or a union) - its members, in its type's order
    const members = [];
    for (const member of userType.struct.members) {
        if (member.name in value) {
            members.push(`${JSON.stringify(member.name)}: ${typeJSONHelper(types, member.type, value[member.name])}`);
        }
    }
    return `{${members.join(', ')}}`;
}


/**
 * Format a number of seconds as minutes and seconds (e.g. "2:05")
 *
 * @param {number} seconds - The number of seconds
 * @returns {string}
 */
export function formatTime(seconds) {
    const whole = Math.floor(seconds);
    return `${Math.floor(whole / 60)}:${String(whole % 60).padStart(2, '0')}`;
}
