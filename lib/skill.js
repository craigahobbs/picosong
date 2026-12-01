// Licensed under the MIT License
// https://github.com/craigahobbs/plunk/blob/main/LICENSE

/** @module lib/skill */

import {beatChord, partBars, songSeconds} from './steps.js';
import {chordCounts, chordsErrors, formatTime, songTypes, typeError, typeJSON, validateSong} from './model.js';
import {chordQualities, drums, instruments, instrumentsByName, instrumentsSingle, pitchClassSemitones, pitchNumbers, pitches}
    from './music.js';
import {schemaDocMarkdown, schemaGetEnumValues, schemaParse} from '../bare-script/lib/include.js';
import {Genres} from './genres.js';


//
// The song-writing and album-writing skills - the defined processes by which an AI model writes (or changes) a song
// or an album. A skill is its steps, in order. Each step has a "name", a "title", a "label" (what the step writes),
// the model "type" of the step's reply (see skillTypesText), and its "instructions". A step's reply is validated - as
// its type, and by the step's rules - and the model is asked to correct a reply that isn't valid. The steps' replies
// are the "context" of the steps that follow.
//
// A song is written in a style - its concept names the one of Plunk's styles (see lib/genres.js) that is closest to
// it, and the style's guide is part of the instructions of the steps that follow.
//
// A song's context is the song's "description", the ID of the "model" that writes it, the "album" text of the album
// it's for (if any) and its "title" there, the "current" song that's changed (if any), and the steps' replies - its
// "concept", "instruments", "construction", the written "song" (the "writing" and "revision" steps' replies, made into
// a song), and its "review".
//
// An album's context is the album's "description", the "current" album that's changed (if any), the steps' replies -
// its "concept" and its "plan" (the "construction" step's reply) - and the "songs" that were written for it.
//


/**
 * A step of a skill
 *
 * @typedef {Object} SkillStep
 * @property {string} name - The step's name (e.g. "concept")
 * @property {string} title - The step's title (e.g. "Concept")
 * @property {string} label - What the step writes (e.g. "the concept")
 * @property {string} type - The name of the model type of the step's reply (e.g. "SongConcept")
 * @property {string[]} instructions - The step's instructions' text lines
 */


/**
 * The song-writing skill - its steps, in order
 *
 * @type {module:lib/skill~SkillStep[]}
 */
export const songSkill = [
    {
        'name': 'concept',
        'title': 'Concept',
        'label': 'the concept',
        'type': 'SongConcept',
        'instructions': [
            'Decide what the song is. Give it a title and a genre, and describe its concept in a few sentences - its mood,',
            'the idea or the image behind it, how it starts, where it builds, and how it ends. The title is new - never the',
            'title of an existing song, even if the song is a version of one, or is modeled on one.',
            '',
            "Choose the song's style - the one of the styles below that is closest to the song. The steps that follow are",
            "written from the style's guide - its harmony, its form, its instruments, and its groove.",
            '',
            "Choose the key (its tonic and its mode), the tempo, and the meter. Use one of the style's tempos, and the",
            "style's bar, unless the song's description asks for something else:",
            '',
            '- "beatsPerBar" is 4 for most songs, 3 for a waltz, and 2 for a march, a polka, a samba, or a jig',
            '- "stepsPerBeat" is 2 for straight eighth notes, 3 for the triplets of swing, shuffle, and 6/8 or 12/8 time,',
            "  and 4 for sixteenth notes. The steps are the song's shortest notes - no part can play faster than them.",
            '',
            'Choose the song\'s length, in seconds ("seconds") - one of the style\'s typical lengths, unless the song\'s',
            'description asks for another: a short piece is short, a long one is long, and a length that it names is the',
            "song's length. The song's form is written to be that long."
        ]
    },
    {
        'name': 'instruments',
        'title': 'Instruments',
        'label': 'the instruments',
        'type': 'SongInstruments',
        'instructions': [
            "Choose the song's band - its voices - from the style's typical voices, with one of its alternatives where the concept",
            'asks for it. Most songs have 3 to 6 voices - a bass voice, a drum voice (its instrument is "drums"), a voice for the',
            'chords, and a voice for the melody - but follow the style: a solo piano style has two piano voices (the left',
            'hand and the right hand), and a style with no drums has no drum voice. Two voices may play the same instrument.',
            'Name each voice ("bass", "drums", "leadGuitar" ...).',
            '',
            'The song has no singer, so an instrument plays the tune - what a singer would sing. Choose a voice that leads with',
            'the melody, and, for contrast, a second voice that can take the tune over in a bridge or a solo.',
            '',
            "Describe how each voice is used, from the style's instrument parts:",
            '',
            '- its role - the melody, the chords, the bass line, or the rhythm',
            '- its part, and its rhythm',
            "- its register, within its instrument's range (see the instruments below) - a bass plays in octaves 1 to 3, chords in",
            '  octaves 3 and 4, and a melody in octaves 4 and 5',
            '- long, held notes for an instrument that sustains, and moving or repeated notes for an instrument that fades',
            '',
            'Set the volumes - the instruments are as loud as each other at the same volume. The voice that leads is the',
            'loudest (0.8 to 1), the drums next (0.7 to 0.9), the bass under them (0.5 to 0.7), and the chords and pads',
            'the quietest (0.3 to 0.6) - a chord is louder than a single note.'
        ]
    },
    {
        'name': 'construction',
        'title': 'Rough construction',
        'label': 'the rough construction',
        'type': 'SongConstruction',
        'instructions': [
            'Lay the song out before any of its notes are written. Name each section ("intro", "verse", "chorus", "bridge",',
            '"solo" ...), and give it its purpose (its energy, and what changes from the section before it) and its chords, bar',
            'by bar - a section of 8 bars has 8 bars of chords (4, 8, 12, or 16 bars - 1 or 2 bars for a break or an ending).',
            'A bar is the list of its chords: one chord for most bars, and two (or one for each beat) where the harmony moves',
            "faster - a bar's chords split it evenly. A bar that keeps the chord of the bar before has that chord again, and",
            'every bar has a chord - a drum break, in which no voice plays a chord, has the chord that is held through it.',
            '',
            "- Start from the style's form - its sections, their lengths, and their order - and from its harmony, with the",
            "  chords in the concept's key",
            "- Use one of the style's ways to stand out, and say where, in a section's purpose",
            '- Define each section once - to play it again, another way, name it again in the form: a chorus that is played',
            '  three times is one section, "chorus", three times in the form - not "chorus1", "chorus2", and "chorus3". Add',
            '  another section (e.g. "verse2") only if its chords or its tune differ. Most songs need 4 to 7 sections.',
            '',
            "Then write the form - the song's arrangement. It is the order in which the sections are played - name a section",
            'again to play it again - each with how loud it is played ("level") and the voices that rest in it ("rest"):',
            '',
            '- Start with an intro, contrast the sections, and finish with an ending',
            "- Shape the song's energy with the levels - e.g. a soft intro, medium verses, loud choruses, a soft breakdown, and",
            '  a last chorus that is loud. A song that is loud all the way through has nowhere to go.',
            '- Add and remove voices - a song in which every voice always plays is dull. Rest the melody voice in the intro,',
            '  rest the drums in a breakdown, play the first verse without a voice and the second verse with it, and bring',
            '  every voice in for the last chorus. Rest no voices ("rest" is empty) where the whole band plays.',
            '- Every verse and every chorus keeps the voice that plays its melody',
            '- Make the song as long as its concept says ("seconds") - its length in seconds is',
            '  60 * beatsPerBar * (the bars of the form) / bpm, and a section\'s bars count each time the form plays it. Add',
            "  up the form's bars before you reply. A style's form is often one time through its sections - to make the song",
            '  its length, play the sections again, another way: another verse and chorus, a solo over the verse\'s chords, a',
            '  breakdown, a double last chorus. Make the form longer, not the sections.'
        ]
    },
    {
        'name': 'writing',
        'title': 'Writing',
        'label': 'the song',
        'type': 'SongNotes',
        'instructions': [
            "Write the song's notes, from its concept, its instruments, and its rough construction - a part for every voice",
            'that plays in each section. A part is its bars, and what repeats is written once - a part that has fewer bars',
            'than its section repeats to fill it:',
            '',
            '- For a voice that accompanies - a bass line, strummed or held chords, an arpeggio - write a bar or two in notes',
            '  of the chord ("root", "fifth", "chord" ...). The bars repeat for the whole section, and they follow the section\'s',
            '  chords by themselves - so they are always in harmony.',
            "- For a riff - a short figure that repeats as it is - write its bar or two in pitches, where the section's chords",
            '  repeat with it (e.g. a section of one chord). Where the chords change, write notes of the chord instead.',
            "- For the voice that plays the melody, and for a solo, write a bar for each of the section's bars, in pitches. A",
            '  melody is never a bar that repeats.',
            '',
            "Write the style's groove, as the style's guide describes it:",
            '',
            '- The drums keep time - the kick on the strong beats, the snare (or the clap, or the rim) on the backbeats, the',
            "  hi-hat (or the ride, or the shaker) between them. Write a bar or two, starting from the style's drum bar. Give",
            '  the part a "last" bar that is a fill, and a "first" bar that starts with a crash where a section should start',
            '  with a bang.',
            '- The bass locks with the kick - the chord\'s "root" on the strong beats, and its "fifth" or "octave" between them',
            '  ("root", "third", "fifth", "sixth" for a boogie line). Its "low" is "E1" - a lower one is too deep to hear well.',
            '- The chords are the style\'s strum, comp, or held chords - "chord" at each strum. Their "low" is "C3" or "E3".',
            '- Vary the parts from section to section - the chorus is busier than the verse, and a breakdown is sparse',
            '',
            'Write the melody:',
            '',
            '- Every verse and every chorus has a melody - the song has no singer, so a lead voice plays the tune',
            '- Give the melody a shape - repeat and vary a short motif, let it rise and fall, and let it rest',
            "- The melody follows the section's chords - it plays chord tones on the strong beats",
            '- Keep each voice\'s notes within its instrument\'s range. Hold the notes ("-") of an instrument that sustains.',
            '- A beat cannot hold more than its steps - simplify a roll, a triplet, or a fast run to the steps',
            '- The last section ends on a held note or chord'
        ]
    },
    {
        'name': 'review',
        'title': 'Review',
        'label': 'the review',
        'type': 'SongReview',
        'instructions': [
            'Review the written song, as a listener and as an arranger would, against its concept, its plan, and its style.',
            "The request has a check of the song's notes against its chords - a note that the check found is a change to",
            'make, unless it is a passing note.',
            '',
            "- Does it sound like its style - the groove, the bass line, the chords, and the instruments' parts?",
            '- Does each section do its job, and do the sections contrast?',
            '- Does every verse and chorus have a melody that a listener could hum? Does it have a motif, and does it rest?',
            "- Does the melody agree with the sections' chords?",
            '- Is any part too busy, too empty, or too repetitive?',
            '- Does the ending resolve?',
            '',
            'Write a short review, and list the changes that would most improve the song - 4 at most, the most important',
            "first. A change is to one voice's part in one section: name the section and the voice, and say what to change -",
            "the part's notes, its rhythm, its register, or its shape. Only that part is written again - the rest of the",
            'song stays as it is. The sections, their lengths and chords, the voices, and the form are settled: a change',
            'cannot add a bar, a section, or a voice. List no changes if the song is good.'
        ]
    },
    {
        'name': 'revision',
        'title': 'Revision',
        'label': 'the revision',
        'type': 'SongNotes',
        'instructions': [
            "Write again the parts that the review's changes name - each is one voice's part in one section. Make the change,",
            'and keep what is good about the part. The rest of the song stays as it is - reply with only those sections, and',
            'only those parts.',
            '',
            "- A melody has a bar for each of its section's bars, in pitches - it is never a bar that repeats",
            '- A part that accompanies stays a bar or two that repeat',
            "- Keep each voice's notes within its instrument's range"
        ]
    }
];


// The song's notes - the reply of the writing and the revision steps. Its JSON Schema is the song's own (see
// Skill.notesSchema) - the sections' names and lengths, the voices' names, the bars' beats and steps, the parts'
// registers, and the voices' notes are part of the schema, so that a model that writes by the schema can't get them
// wrong.
const notesDoc = [
    'Reply with only a JSON object - the song\'s notes. Its member "sections" has each of the song\'s sections, by',
    'name, in the order of the song\'s rough construction. A section has its length in bars ("bars"), its instrument',
    'voices\' parts ("parts"), and its drum voices\' parts ("drums"), each by voice name. Write the JSON compactly, as',
    'the example is written - a bar on one line, with no line breaks and no indentation within it.',
    '',
    'A part has its bars ("bars"). If it has fewer bars than its section, they repeat, in order, to fill the section -',
    'so what repeats is written once:',
    '',
    '- 1, 2, or 4 bars, for a voice that accompanies - a bass line, a strum, or an arpeggio, in notes of the chord - and',
    '  for a drum groove',
    '',
    '- as many bars as the section has, in pitches, for a melody or a solo',
    '',
    "- 1, 2, or 4 bars of pitches, for a riff - only where the section's chords repeat with the riff (e.g. a section of",
    '  one chord). Pitches that repeat while the chords change are out of harmony.',
    '',
    'A part can have a "first" bar and a "last" bar - the section\'s first bar and its last bar, where they differ from',
    'the bars that repeat (a crash, a fill, a chord that is held).',
    '',
    'A bar is an array of its beats, and a beat is an array of its steps. A step is an array of what sounds at it:',
    '',
    '- an instrument voice\'s step is the notes that start at it, together - or ["-"] to hold all of the notes of the step',
    '  before it for another step, or [] to rest. A step never has two notes that sound one after the other - a beat',
    '  has its steps, and no more. A note is a pitch, or a note of the chord:',
    '',
    '  - a pitch - e.g. ["C4"] (C4 is middle C), or the chord ["C4", "E4", "G4"] - for a melody, a solo, or a riff',
    '',
    '  - a note of the chord that is played at the beat - e.g. ["root"], ["root", "fifth"], or ["chord"] - which follows',
    '    the section\'s chords by itself: "root", "third", "fifth", and "seventh" (the chord\'s notes, upward from its',
    '    root), "sixth" (the sixth above the root - for a boogie or a walking bass line), "octave" (the root, an octave',
    '    higher), "bass" (the chord\'s bass note), "chord" (all of the chord\'s',
    '    notes together, close to the part\'s low note - a strummed or a held chord), and "chord1", "chord2", "chord3",',
    '    and "chord4" (the notes of "chord" one at a time, from the lowest - an arpeggio). A part that has notes of the',
    '    chord has its register ("low") - the lowest note that a chord\'s root is played at.',
    '',
    '- a drum voice\'s step is the drum sounds that are hit at it - e.g. ["kick", "hihat"] - or [] to rest. The drum',
    `  sounds: ${drumsText()}`
];


// The most characters of the writing step's example
const exampleChars = 3000;


/**
 * The artwork step - the artwork of a song or of an album is drawn after it's written, and it can be drawn again
 *
 * @type {module:lib/skill~SkillStep}
 */
export const artworkStep = {
    'name': 'artwork',
    'title': 'Artwork',
    'label': 'the artwork',
    'type': 'Artwork',
    'instructions': [
        'You are the cover artist of a digital music jukebox. You draw the cover artwork of a song or an album - a square',
        'picture made of a few simple, flat-colored shapes, like a classic record sleeve or a minimalist poster - and you',
        'reply with one JSON object.',
        '',
        "- Choose one strong, simple image that suits the music's title, mood, and genre - a sun over hills, a moon on",
        '  water, a road to the horizon, a city skyline, rings, stripes, or an abstract pattern',
        '- Choose a palette of 3 to 5 colors that suits the mood - the background, and colors that stand out from it. Be',
        '  bold: even a dark, moody picture has a bright color in it.',
        '- Draw 5 to 20 shapes. Draw the large shapes first - the sky, the ground, the sun - and the small details last.',
        '- Fill the whole square - large shapes that reach its edges, with the subject big in its middle. Leave no half',
        '  of the square empty.',
        '- Do not draw letters or words'
    ]
};


// The pitch classes' note names, with sharps and with flats
const notesSharp = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'];
const notesFlat = ['C', 'Db', 'D', 'Eb', 'E', 'F', 'Gb', 'G', 'Ab', 'A', 'Bb', 'B'];


// The most notes that don't agree with the chords that a song's review is given
const factsMax = 8;


// The fewest bars of a section that's checked for a melody
const melodyBars = 4;


/**
 * The repairs that are made to a model's reply, by name - each repair's title. A repair is simple and reliable, and it
 * saves a model a correction - the repairs that are made are counted (see lib/create.js), so that a repair that the
 * models no longer need can be removed.
 */
export const repairs = {
    'text': 'text around the JSON',
    'brackets': 'brackets that do not match',
    'braces': 'missing closing braces',
    'bars': 'bars that are nested wrongly',
    'nested': 'sections and drums that are nested in what is before them',
    'empty': 'missing empty parts',
    'lengths': 'missing section lengths'
};


// The regular expression of a JSON string, and the most closing braces that complete a reply
const rString = /"(?:[^"\\]|\\.)*"/g;
const replyBraces = 3;


/** The most tokens of a step's reply (other than a song's notes) */
export const replyTokens = 8192;


// The most tokens of a song's notes' step of a voice
const stepTokens = 8;


// The most characters of the error message of a reply that isn't its step's model
const errorMax = 400;


// The most errors that validating a step's reply reports
const errorsMax = 12;


/** The most characters of a song's or an album's prompt */
export const promptMax = 3000;


// The index of the built-in song that's the example of a song's writing, if no built-in song has the song's meter
const exampleDefault = 6;


// How far outside of its instrument's range a voice's notes may be, in semitones
const rangeSemitones = 5;


// The most bars that a model writes of a part of notes of a chord - they repeat to fill its section
const patternBars = 4;


// The most notes that a model writes at a step - a voice whose instrument plays one note at a time (see
// instrumentsSingle) has one
const stepNotes = 6;


/**
 * The album-writing skill - its steps, in order. Each of the album's songs is written with the song-writing skill.
 *
 * @type {module:lib/skill~SkillStep[]}
 */
export const albumSkill = [
    {
        'name': 'concept',
        'title': 'Album concept',
        'label': "the album's concept",
        'type': 'AlbumConcept',
        'instructions': [
            'Decide what the album is. Give it a title, and describe its concept in a few sentences - its theme or its story,',
            'its mood, and its sound (the genres and the instruments that its songs share). Decide how many songs it has - 3',
            'to 5 songs, unless the request asks for another number. An album that the request models on another album',
            '("a version of ...", "an album like ...") has about as many songs as that album has - 16 songs at most. Give',
            'it a new title of its own - never the title of the album that it is modeled on.'
        ]
    },
    {
        'name': 'construction',
        'title': 'Album construction',
        'label': "the album's construction",
        'type': 'AlbumPlan',
        'instructions': [
            "Plan the album's songs, in order - the album's flow:",
            '',
            "- The opener sets the album's sound, and the closer resolves it",
            "- Neighboring songs contrast - in tempo, mood, meter, and instruments - so that the songs don't blur together",
            "- The album's energy has an arc, with its peak past the middle",
            '- The songs belong together - they share a palette of instruments, related keys, or a motif',
            '',
            'Give every new song a title of its own ("title") - never the title of an existing song, even if the album is',
            'modeled on another album. Describe each new song in a few sentences ("description") - its place in the',
            "album's flow, its genre, mood, tempo, and key, and its instruments. The description doesn't have the title.",
            "The songs are instrumental. Write the album's notes - what the album is about, and a sentence about each",
            'song.',
            '',
            "The notes are the album's own sleeve notes, written from inside its world - as if this album is the only one",
            'there is. They never mention the request, and never name or allude to an album, a song, or an artist that the',
            "album is modeled on or is a version of. An album of another universe doesn't know of ours - its notes don't",
            'say "alternate", "version", "reimagined", or "inspired by".'
        ]
    },
    {
        'name': 'review',
        'title': 'Album review',
        'label': "the album's review",
        'type': 'AlbumReview',
        'instructions': [
            "Review the album's flow, from its songs as they were written - their genres, keys, tempos, and lengths. Put the",
            "songs in the order that flows best - the order is the song numbers, each of them once. Write the album's final",
            'notes - what the album is about, and a sentence about each song, in order. The notes name the songs by their',
            'titles, never by their numbers.',
            '',
            "The notes are the album's own sleeve notes, written from inside its world - as if this album is the only one",
            'there is. They never mention the request, and never name or allude to an album, a song, or an artist that the',
            "album is modeled on or is a version of. An album of another universe doesn't know of ours - its notes don't",
            'say "alternate", "version", "reimagined", or "inspired by".'
        ]
    }
];


// The Schema Markdown of the models of the skills' steps' replies
const skillTypesText = `\
# An album's concept - the first step of writing an album
struct AlbumConcept

    # The album's title
    string(len > 0, len <= 100) title

    # The album's concept - its theme or story, its mood, and its sound
    string(len > 0, len <= 3000) concept

    # The number of songs
    int(>= 1, <= 16) songs

# An album's plan - what an AI model writes before the songs of a new (or a changed) album are written
struct AlbumPlan

    # The album's title
    string(len > 0, len <= 100) title

    # The album's notes - what the album is about, and what's worth saying about its songs
    string(len <= 4000) notes

    # The album's songs, in order
    AlbumPlanSong[len > 0, len <= 16] songs

# A song of an album's plan
union AlbumPlanSong

    # A song of the album that's kept as it is - its song number (1 is the album's first song)
    int(>= 1) keep

    # A song of the album that's changed
    AlbumPlanChange change

    # A new song
    AlbumPlanNew new

# A song of the album that's changed
struct AlbumPlanChange

    # The song's number (1 is the album's first song)
    int(>= 1) song

    # The song's new title, if its title changes
    optional string(len > 0, len <= 100) title

    # The change
    string(len > 0, len <= 3000) description

# A new song of an album's plan
struct AlbumPlanNew

    # The song's title
    string(len > 0, len <= 100) title

    # The song's description - its place in the album's flow, its genre, mood, tempo, and key, and its instruments
    string(len > 0, len <= 3000) description

# An album's review - the last step of writing an album
struct AlbumReview

    # The album's final notes - what the album is about, and what's worth saying about its songs
    string(len <= 4000) notes

    # The song numbers, in the order that flows best - each song number once (1 is the album's first song)
    int(>= 1)[len > 0, len <= 16] order

# A song's concept - the first step of writing a song
struct SongConcept

    # The song's title
    string(len > 0, len <= 100) title

    # The song's genre, as a listener would name it (e.g. "Folk Rock")
    string(len > 0, len <= 50) genre

    # The song's style - the style that is closest to the song's genre
    SongStyle style

    # The song's concept - its mood, the idea behind it, and how it starts, builds, and ends
    string(len > 0, len <= 3000) concept

    # The song's key
    Key key

    # The tempo, in beats per minute
    int(>= 40, <= 240) bpm

    # The number of beats in a bar
    int(>= 2, <= 7) beatsPerBar

    # The number of steps in a beat - 2 for eighth notes, 3 for triplets (swing), 4 for sixteenth notes
    int(>= 1, <= 6) stepsPerBeat

    # The song's length, in seconds
    int(>= 1, <= 900) seconds

# A key - its tonic and its mode
struct Key

    # The key's tonic (e.g. the "A" of "A minor")
    PitchClass tonic

    # The key's mode
    Mode mode

# A mode
enum Mode
    major
    minor
    dorian
    phrygian
    lydian
    mixolydian
    locrian

# A song's rough construction - its sections and its form, before its notes are written
struct SongConstruction

    # The sections, by name, in the order they're written
    SongConstructionSection{len > 0, len <= 12} sections

    # The form - the sections to play, in order. A section is played again each time it is named.
    SongConstructionEntry[len > 0, len <= 80] form

# An entry of the form of a song's rough construction - a section, and how it is played
struct SongConstructionEntry

    # The section's name
    string(len > 0) section

    # How loud the section is played
    Level level

    # The names of the voices that rest - none if every voice plays
    string(len > 0)[len <= 16] rest

# A section of a song's rough construction
struct SongConstructionSection

    # The section's purpose - its energy, and what changes from the section before it
    string(len > 0, len <= 1000) purpose

    # The section's chords, bar by bar - the section is as many bars long as it has bars of chords
    BarChords[len > 0, len <= 32] chords

# A song's instruments - its voices and how they are used
struct SongInstruments

    # The voices, by name
    SongInstrumentsVoice{len > 0, len <= 8} voices

# A voice of a song's instruments
struct SongInstrumentsVoice

    # The voice's instrument - "drums" for a drum voice
    SongInstrument instrument

    # The voice's volume
    float(>= 0, <= 1) volume

    # How the voice is used - its role, its part, its register, and its rhythm
    string(len > 0, len <= 1500) use

# The instrument of a voice of a song's instruments - an instrument, or the drums
enum SongInstrument (Instrument)

    # The drums - the voice is a drum voice
    drums

# A song's notes - what an AI model writes once the song's sections and voices are planned
struct SongNotes

    # The sections, by section name
    SongNotesSection{len > 0, len <= 20} sections

# A section of a song's notes - its length, and the part that each voice plays in it
struct SongNotesSection

    # The section's length, in bars
    int(>= 1, <= 32) bars

    # The instrument voices' parts, by voice name
    Part{} parts

    # The drum voices' parts, by voice name
    DrumPart{} drums

# A song's review
struct SongReview

    # The review - what works, and what doesn't
    string(len <= 3000) review

    # The changes that would most improve the song, the most important first - none if the song is good
    SongReviewChange[len <= 4] changes

# A change that a song's review asks for - one voice's part in one section is written again
struct SongReviewChange

    # The section's name
    string(len > 0) section

    # The name of the voice (or the drum voice) whose part in the section is written again
    string(len > 0) voice

    # The change to make to the part - its notes, its rhythm, its register, or its shape
    string(len > 0, len <= 1000) change
`;


/**
 * Get a skill's step
 *
 * @param {module:lib/skill~SkillStep[]} skill - The skill
 * @param {string} stepName - The step's name
 * @returns {?module:lib/skill~SkillStep} The step - null if the skill has no such step
 */
export function skillStep(skill, stepName) {
    return skill.find((step) => step.name === stepName) ?? null;
}


// Get an object's own member - "none" if it has no such member
function ownGet(object, key, none = null) {
    return Object.hasOwn(object, key) ? object[key] : none;
}


// Get the text of a number of bars (e.g. "1 bar")
function barsText(bars) {
    return `${bars}${bars === 1 ? ' bar' : ' bars'}`;
}


// Get the text of the drum sounds (e.g. '"kick" (kick), "snare" (snare)')
function drumsText() {
    return Object.entries(drums).map(([drumName, drum]) => `"${drumName}" (${drum.about})`).join(', ');
}


/**
 * Get the instruments' guide - a text line for each group of instruments, of each instrument's name, its range,
 * whether its notes sustain or fade, and what it's about
 *
 * @returns {string[]}
 */
export function instrumentsGuide() {
    const groups = new Map();
    for (const instrument of instruments) {
        if (!groups.has(instrument.group)) {
            groups.set(instrument.group, []);
        }
        groups.get(instrument.group).push(
            `${instrument.name} (${instrument.low}-${instrument.high}, ${instrument.held ? 'sustains' : 'fades'}) ${instrument.about}`
        );
    }
    return Array.from(groups.entries(), ([group, groupTexts]) => `- ${group}: ${groupTexts.join('; ')}`);
}


//
// The models' documentation and JSON Schemas
//


/**
 * Get a model type's documentation, as Markdown text - an AI model's instructions for writing a value of the type. It
 * is the type's documentation, and then the documentation of each of the types that it refers to, in name order.
 *
 * @param {Object} types - The type model
 * @param {string} typeName - The type name
 * @returns {string}
 */
export function typeDoc(types, typeName) {
    return schemaDocMarkdown(types, typeName).join('\n');
}


/**
 * Get a value's JSON text, with its objects' members in name order
 *
 * @param {*} value - The value
 * @returns {string}
 */
export function jsonSorted(value) {
    return JSON.stringify(value, (_key, item) => {
        if (item === null || typeof item !== 'object' || Array.isArray(item)) {
            return item;
        }
        return Object.fromEntries(Object.keys(item).sort().map((key) => [key, item[key]]));
    });
}


// The JSON Schema types of the models' built-in types
const schemaBuiltin = {'float': 'number', 'int': 'integer', 'string': 'string'};


/**
 * Get a model type's JSON Schema, as JSON text - the format of an AI model's reply. Its properties are in the model
 * type's order, since an AI model writes them in the schema's order. The schema has the model type's lengths - its
 * strings', its arrays', and its dictionaries' - and its structs have no other members, so that a model that's held to
 * the schema can't write what the model type doesn't allow. It doesn't have the numbers' ranges: a model that's held
 * to a range writes a number that's in it but isn't the number it meant (20 becomes 200) - a number that's out of
 * its range is an error that the model is asked to correct.
 *
 * @param {Object} types - The type model
 * @param {string} typeName - The type name
 * @returns {string}
 */
export function typeSchema(types, typeName) {
    return typeSchemaType(types, {'user': typeName}, null);
}


/**
 * Get the JSON Schema text of a type of a type model
 *
 * @param {Object} types - The type model
 * @param {Object} type - The type (e.g. {'builtin': 'string'})
 * @param {?Object} attr - The type's attributes (its limits), if it has any
 * @returns {string}
 */
export function typeSchemaType(types, type, attr) {
    // The limits of the type's length
    const {lenEq = null, lenGT = null, lenGTE = null, lenLT = null, lenLTE = null} = attr ?? {};
    const least = lenEq ?? (lenGT !== null ? lenGT + 1 : lenGTE);
    const most = lenEq ?? (lenLT !== null ? lenLT - 1 : lenLTE);
    if ('builtin' in type) {
        const isString = type.builtin === 'string';
        const schema = {'type': schemaBuiltin[type.builtin]};
        if (isString && least !== null) {
            schema.minLength = least;
        }
        if (isString && most !== null) {
            schema.maxLength = most;
        }
        return jsonSorted(schema);
    } else if ('array' in type) {
        const {array} = type;
        return `{"type": "array", "items": ${typeSchemaType(types, array.type, array.attr ?? null)}` +
            `${least !== null ? `, "minItems": ${least}` : ''}${most !== null ? `, "maxItems": ${most}` : ''}}`;
    } else if ('dict' in type) {
        const {dict} = type;
        return `{"type": "object", "additionalProperties": ${typeSchemaType(types, dict.type, dict.attr ?? null)}` +
            `${least !== null ? `, "minProperties": ${least}` : ''}${most !== null ? `, "maxProperties": ${most}` : ''}}`;
    }

    // A typedef?
    const userType = types[type.user];
    if ('typedef' in userType) {
        return typeSchemaType(types, userType.typedef.type, userType.typedef.attr ?? null);
    }

    // An enumeration?
    if ('enum' in userType) {
        return jsonSorted({'type': 'string', 'enum': schemaGetEnumValues(types, userType.enum).map((enumValue) => enumValue.name)});
    }

    // A union - an object of one of its members
    const {struct} = userType;
    if (struct.union ?? false) {
        const memberSchemas = struct.members.map((member) => (
            `{"type": "object", "properties": {${JSON.stringify(member.name)}: ` +
            `${typeSchemaType(types, member.type, member.attr ?? null)}}, "required": [${JSON.stringify(member.name)}], ` +
            '"additionalProperties": false}'
        ));
        return `{"anyOf": [${memberSchemas.join(', ')}]}`;
    }

    // A struct
    const properties = struct.members.map(
        (member) => `${JSON.stringify(member.name)}: ${typeSchemaType(types, member.type, member.attr ?? null)}`
    );
    const required = struct.members.filter((member) => !(member.optional ?? false)).map((member) => member.name);
    return `{"type": "object", "properties": {${properties.join(', ')}}, "required": ${JSON.stringify(required)}, ` +
        '"additionalProperties": false}';
}


//
// A model's reply
//


/**
 * A model's parsed reply
 *
 * @typedef {Object} ParsedReply
 * @property {?Object} reply - The reply's JSON object - null if it has none
 * @property {string} text - The reply's text - the text of its JSON object, if it has one
 * @property {string[]} repairs - The names of the repairs that were made (see
 *     [repairs]{@link module:lib/skill.repairs})
 */


/**
 * Parse a model's reply - its JSON object. The repairs that are made:
 *
 * - "text" - the reply has text around its JSON object (e.g. a code fence) - the JSON object is the text from the first
 *   "{" through the last "}"
 * - "braces" - the last closing braces of the reply's JSON object are missing - they're added (the braces of the JSON
 *   object's strings aren't counted)
 *
 * @param {string} text - The reply's text
 * @returns {module:lib/skill~ParsedReply}
 */
/**
 * The hint of a song's notes that aren't JSON - how a section's objects nest. A model that isn't held to the notes'
 * schema writes thousands of brackets by hand, and loses count of them where a section's parts end.
 */
export const notesHint = 'A section is {"bars": ..., "parts": {...}, "drums": {...}} - close "parts" with "}" before "drums", and the ' +
    'section with "}" after "drums".';


// The tokens of a reply's JSON structure - its strings, and its punctuation
const rToken = /"(?:[^"\\]|\\.)*"|[{}[\]:]/g;


// The most of a reply's objects that aren't closed that an error names
const replyNamesMax = 8;


// The characters of a reply before an error that the error shows
const replyNear = 60;


/**
 * Get the error of a reply that isn't a JSON object - what's wrong with its text, and where, so that a model can
 * correct it: the bracket that doesn't match, the objects and the arrays that are never closed, or what the JSON
 * parser says. A model that's told only that its reply isn't JSON writes the same reply again.
 *
 * @param {string} text - The reply's text (see [replyParse]{@link module:lib/skill.replyParse})
 * @param {?string} [hint = null] - What to add to the error, if a bracket is at fault - how the reply's objects nest
 * @returns {string} The error message
 */
export function replyError(text, hint = null) {
    // The reply's objects and arrays, as they're opened and closed - each with the key that it's the value of
    const hintText = hint !== null ? ` ${hint}` : '';
    const opened = [];
    const openName = (open) => `the ${open.token === '{' ? 'object' : 'array'}${open.key !== null ? ` ${open.key}` : ''}`;
    let lastString = null;
    let key = null;
    for (const match of text.matchAll(rToken)) {
        const [token] = match;
        if (token === '{' || token === '[') {
            opened.push({token, key});
            key = null;
        } else if (token === '}' || token === ']') {
            // A bracket that closes nothing, or that closes what the other kind of bracket opened
            const open = opened.pop() ?? null;
            if (open === null || (open.token === '{') !== (token === '}')) {
                const closes = open !== null ? `closes ${openName(open)}, which "${open.token}" opened` : 'closes nothing';
                const near = text.slice(Math.max(0, match.index - replyNear), match.index + 1);
                return `The reply is not JSON - at character ${match.index + 1}, "${token}" ${closes}. It follows: ${near}${hintText}`;
            }
            key = null;
        } else if (token === ':') {
            key = lastString;
            lastString = null;
        } else {
            lastString = token;
        }
    }

    // The objects and the arrays that are never closed
    if (opened.length) {
        const names = opened.slice(0, replyNamesMax).map((open) => openName(open));
        const more = opened.length > replyNamesMax ? `, and ${opened.length - replyNamesMax} more` : '';
        return `The reply is not JSON - ${opened.length === 1 ? 'this is' : `these ${opened.length} are`} never closed: ` +
            `${names.join(', ')}${more}. Close each where it ends.${hintText}`;
    }

    // What the JSON parser says
    try {
        JSON.parse(text);
    } catch ({message}) {
        return `The reply is not JSON - ${message}`;
    }
    return 'The reply is not a JSON object';
}


// Is a value an object?
function isObject(value) {
    return value !== null && typeof value === 'object' && !Array.isArray(value);
}


// The tokens of a reply's JSON structure, with its commas - its strings, and its punctuation
const rTokenComma = /"(?:[^"\\]|\\.)*"|[{}[\]:,]/g;


/**
 * Balance the brackets of a reply's JSON text - a model that isn't held to a schema writes a song's thousands of
 * brackets by hand, and miscounts them where its arrays end: it closes an object with its arrays still open, or closes
 * an array once more than it opened. A closing bracket that doesn't match what's open is one or the other - what
 * follows it says which: a key (or the object's end) follows what's in an object, and a value follows what's in an
 * array.
 *
 * - "}" where an array is open: in an object, the open arrays are closed first - in an array, the "}" is left out
 * - "]" where an object is open: in an object, the "]" is left out - in an array, the open objects are closed first
 * - a closing bracket where nothing is open is left out
 * - a key where an array is open: the open arrays are closed first - an array has no keys
 *
 * @param {string} text - The reply's JSON text
 * @returns {string} The text, with brackets that match - the same text, if they do already
 */
export function replyBalance(text) {
    const tokens = [...text.matchAll(rTokenComma)];
    const isString = (token) => token !== null && token.startsWith('"');
    const tokenAt = (ixToken) => (ixToken < tokens.length ? tokens[ixToken][0] : null);

    // Is what follows a token an object's - its end, or a key?
    const isKey = (ixToken) => isString(tokenAt(ixToken)) && tokenAt(ixToken + 1) === ':';
    const inObject = (ixToken) => {
        const next = tokenAt(ixToken + 1);
        return next === null || next === '}' || (next === ',' && isKey(ixToken + 2));
    };
    const opened = [];
    const texts = [];
    let ixText = 0;
    for (const [ixToken, match] of tokens.entries()) {
        const [token] = match;
        let tokenText = token;
        if (token === '{' || token === '[') {
            opened.push(token);
        } else if (token === ',' && opened.at(-1) === '[' && isKey(ixToken + 1) && opened.includes('{')) {
            // A key follows - the arrays that are open are closed first
            tokenText = '';
            while (opened.at(-1) === '[') {
                opened.pop();
                tokenText += ']';
            }
            tokenText += token;
        } else if (token === '}' || token === ']') {
            const open = token === '}' ? '{' : '[';
            const close = token === '}' ? ']' : '}';
            if (opened.at(-1) === open) {
                opened.pop();
            } else if (opened.includes(open) && inObject(ixToken) === (token === '}')) {
                // What's open within what the bracket closes is closed first
                tokenText = '';
                while (opened.pop() !== open) {
                    tokenText += close;
                }
                tokenText += token;
            } else {
                // The bracket closes nothing
                tokenText = '';
            }
        }
        texts.push(text.slice(ixText, match.index), tokenText);
        ixText = match.index + token.length;
    }
    texts.push(text.slice(ixText));
    return texts.join('');
}


/**
 * Repair a song's notes that aren't valid - call it with the reply of a writing (or revision) step that isn't valid,
 * and use its notes if they're valid then. A model that isn't held to the notes' schema writes a song's thousands of
 * brackets by hand: its notes are right, but it loses count of the brackets around them. What the brackets should be
 * is known - the notes' shape is the song's:
 *
 * - The bars of a part ("bars", "first", and "last") are nested again. A bar is the song's beats, and a beat its steps,
 *   so the part's steps - its arrays of notes, in order - say all there is to say: whatever the brackets around them,
 *   they're nested as bars of beats of steps, if they're a whole number of bars.
 * - The brackets that don't match are balanced (see [replyBalance]{@link module:lib/skill.replyBalance}), and what's
 *   open at the reply's end is closed
 * - A planned section that's nested in the section before it is one of the sections, and a section's drums that are
 *   nested in its parts are its drums - a model closes one brace too few
 * - A section that has no "parts" (or no "drums") has none - a model leaves out what's empty - and a planned section
 *   that has no length ("bars") has its plan's, which a model leaves out of a revision
 *
 * @param {string} text - The reply's text
 * @param {Object} context - The song's context - its concept (the bar's beats and steps), its instruments (the
 *     voices), and its rough construction (the sections)
 * @returns {?Object} The repaired reply - its "reply", and the names of the "repairs" that were made to it - or null
 *     if it isn't JSON
 */
export function notesRepair(text, context) {
    const {beatsPerBar, stepsPerBeat} = context.concept;
    const barSteps = beatsPerBar * stepsPerBeat;
    const tokens = [...text.matchAll(rTokenComma)];
    const isString = (token) => token !== null && token.startsWith('"');
    const tokenAt = (ixToken) => (ixToken < tokens.length ? tokens[ixToken][0] : null);
    const isKey = (ixToken) => isString(tokenAt(ixToken)) && tokenAt(ixToken + 1) === ':';
    const texts = [];
    let ixText = 0;
    let isBars = false;
    let isOpen = false;
    for (let ixToken = 0; ixToken < tokens.length; ixToken++) {
        const key = tokenAt(ixToken);
        if ((key !== '"bars"' && key !== '"first"' && key !== '"last"') || !isKey(ixToken) || tokenAt(ixToken + 2) !== '[') {
            continue;
        }

        // The member's steps - its arrays of strings - up to its end: the next key, or its object's end
        const steps = [];
        let ixEnd = ixToken + 2;
        for (; ixEnd < tokens.length && tokenAt(ixEnd) !== '}' && !isKey(ixEnd); ixEnd++) {
            if (tokenAt(ixEnd) === '[') {
                const notes = [];
                let ixStep = ixEnd + 1;
                for (; (isString(tokenAt(ixStep)) && !isKey(ixStep)) || tokenAt(ixStep) === ','; ixStep++) {
                    if (tokenAt(ixStep) !== ',') {
                        notes.push(tokenAt(ixStep));
                    }
                }
                if (tokenAt(ixStep) === ']') {
                    steps.push(`[${notes.join(',')}]`);
                    ixEnd = ixStep;
                }
            }
        }

        // The steps are a whole number of bars (one bar, if the member is a bar) - they're bars of beats of steps
        if (steps.length && steps.length % barSteps === 0 && (key === '"bars"' || steps.length === barSteps)) {
            const barTexts = [];
            for (let ixStep = 0; ixStep < steps.length; ixStep += barSteps) {
                const beatTexts = Array.from({'length': beatsPerBar}, (unused, ixBeat) => {
                    const ixBeatStep = ixStep + ixBeat * stepsPerBeat;
                    return `[${steps.slice(ixBeatStep, ixBeatStep + stepsPerBeat).join(',')}]`;
                });
                barTexts.push(`[${beatTexts.join(',')}]`);
            }
            const ixValue = tokens[ixToken + 2].index;
            const ixValueEnd = ixEnd < tokens.length ? tokens[ixEnd].index : text.length;
            const valueText = key === '"bars"' ? `[${barTexts.join(',')}]` : barTexts[0];
            isBars ||= text.slice(ixValue, ixValueEnd).replace(/[\s,]+$/, '').replace(/\s+/g, '') !== valueText;
            texts.push(text.slice(ixText, ixValue), valueText, isKey(ixEnd) ? ', ' : '');
            ixText = ixValueEnd;
            isOpen = ixEnd === tokens.length;
        }
        ixToken = ixEnd - 1;
    }
    texts.push(text.slice(ixText));

    // The reply ends at its last brace - or at its end, if it ends with a part's bars
    const notesText = texts.join('');
    const ixStart = notesText.indexOf('{');
    const ixEnd = isOpen ? notesText.length - 1 : notesText.lastIndexOf('}');
    if (ixStart === -1 || ixEnd <= ixStart) {
        return null;
    }
    const replyText = notesText.slice(ixStart, ixEnd + 1);
    // The reply's JSON object - with brackets that match, and with what's open at its end closed
    const balancedText = replyBalance(replyText);
    const opened = [];
    for (const [token] of balancedText.matchAll(rToken)) {
        if (token === '{' || token === '[') {
            opened.push(token === '{' ? '}' : ']');
        } else if (token === '}' || token === ']') {
            opened.pop();
        }
    }
    let reply;
    try {
        reply = JSON.parse(`${balancedText}${opened.reverse().join('')}`);
    } catch {
        return null;
    }

    // A planned section that's nested in what's before it (a model closes one brace too few) is one of the sections
    const {voices} = context.instruments;
    const isDrums = (voiceName) => Object.hasOwn(voices, voiceName) && voices[voiceName].instrument === 'drums';
    const sectionNames = Object.keys(context.construction.sections).filter((sectionName) => !Object.hasOwn(voices, sectionName));
    const sections = isObject(reply.sections) ? reply.sections : null;
    const nestedFind = (value, isSections) => {
        for (const [key, member] of Object.entries(isObject(value) && sections !== null ? value : {})) {
            if (!isSections && sectionNames.includes(key) && isObject(member) && !Object.hasOwn(sections, key)) {
                return [value, key];
            }
            const found = nestedFind(member, value === reply && key === 'sections');
            if (found !== null) {
                return found;
            }
        }
        return null;
    };
    let isNested = false;
    for (let nested = nestedFind(reply, false); nested !== null; nested = nestedFind(reply, false)) {
        const [parent, key] = nested;
        sections[key] = parent[key];
        delete parent[key];
        isNested = true;
    }

    // A section's drums that are nested in its parts are its drums - its "drums" member, or a drum voice's part - and a
    // section that has no parts (or no drums) has none: a model leaves out what's empty
    let isEmpty = false;
    let isLengths = false;
    const planSections = context.construction.sections;
    for (const [sectionName, section] of Object.entries(sections ?? {}).filter(([, value]) => isObject(value))) {
        for (const member of ['parts', 'drums']) {
            if (!Object.hasOwn(section, member)) {
                section[member] = {};
                isEmpty = true;
            }
        }

        // A planned section's length that's left out is its plan's
        if (!Object.hasOwn(section, 'bars') && Object.hasOwn(planSections, sectionName)) {
            section.bars = planSections[sectionName].chords.length;
            isLengths = true;
        }
        const {parts, 'drums': sectionDrums} = section;
        for (const [key, value] of Object.entries(isObject(parts) && isObject(sectionDrums) ? parts : {})) {
            const isPart = isObject(value) && Object.hasOwn(value, 'bars');
            if (isDrums(key) && isPart && !Object.hasOwn(sectionDrums, key)) {
                sectionDrums[key] = value;
                delete parts[key];
                isNested = true;
            } else if (key === 'drums' && isObject(value) && !isPart && (isDrums(key) || !Object.hasOwn(voices, key))) {
                Object.assign(sectionDrums, {...value, ...sectionDrums});
                delete parts[key];
                isNested = true;
            }
        }
    }
    return {reply, 'repairs': [
        ...(notesText.slice(0, ixStart).trim() !== '' || notesText.slice(ixEnd + 1).trim() !== '' ? ['text'] : []),
        ...(balancedText !== replyText ? ['brackets'] : []),
        ...(opened.length ? ['braces'] : []),
        ...(isBars ? ['bars'] : []),
        ...(isNested ? ['nested'] : []),
        ...(isEmpty ? ['empty'] : []),
        ...(isLengths ? ['lengths'] : [])
    ]};
}


export function replyParse(text) {
    const replyRepairs = [];
    const ixStart = text.indexOf('{');
    const ixEnd = text.lastIndexOf('}');
    if (ixStart === -1 || ixEnd <= ixStart) {
        return {'reply': null, text, 'repairs': replyRepairs};
    }
    const replyText = text.slice(ixStart, ixEnd + 1);
    if (text.slice(0, ixStart).trim() !== '' || text.slice(ixEnd + 1).trim() !== '') {
        replyRepairs.push('text');
    }
    const balancedText = replyBalance(replyText);
    if (balancedText !== replyText) {
        replyRepairs.push('brackets');
    }
    const structure = balancedText.replace(rString, '');
    const opens = structure.length - structure.replaceAll('{', '').length;
    const closes = structure.length - structure.replaceAll('}', '').length;
    let completeText = balancedText;
    if (opens > closes && opens - closes <= replyBraces) {
        completeText = `${balancedText}${'}'.repeat(opens - closes)}`;
        replyRepairs.push('braces');
    }
    let reply = null;
    try {
        reply = JSON.parse(completeText);
    } catch {
        // The reply isn't JSON
    }
    const isReply = isObject(reply);
    return {'reply': isReply ? reply : null, 'text': replyText, 'repairs': isReply ? replyRepairs : []};
}


//
// The artwork step's request
//


/**
 * Get the request of the artwork step
 *
 * @param {Object} written - The song or the album - its "prompt" is what it was written from
 * @param {?string} about - More about it (a song's concept, or an album's notes), if there's any
 * @param {?string} description - The description of the artwork to draw, if there is one
 * @returns {string}
 */
export function artworkRequest(written, about, description) {
    const isSong = 'genre' in written;
    const parts = [`The ${isSong ? 'song' : 'album'}: "${written.title}"${isSong ? ` - ${written.genre}` : ''}`];
    if ((written.prompt ?? null) !== null) {
        parts.push(`It was written from the description: ${written.prompt}`);
    }
    if (about !== null && about !== '') {
        parts.push(about);
    }
    if (description !== null && description !== '') {
        parts.push(`The artwork to draw: ${description}`);
    }
    parts.push('Draw the artwork.');
    return parts.join('\n\n');
}


//
// The song-writing skill's texts and rules
//


// The least and the most of its concept's length that a song's length may be
const lengthLeast = 0.8;
const lengthMost = 1.25;


// Get the bars of a length, in seconds, of a song of a concept's tempo and meter
function lengthBars(concept, seconds) {
    return Math.max(1, Math.round(seconds * concept.bpm / (60 * concept.beatsPerBar)));
}


/**
 * Get the errors of the length of a song's rough construction - the song is about as long as its concept says. A
 * model writes a form that is one time through its style's sections, which is a minute of a song of three, so the
 * error says how many bars longer the form is to be.
 *
 * @param {Object} concept - The song's concept (a "SongConcept" model)
 * @param {Object} construction - The rough construction (a "SongConstruction" model), whose form's sections exist
 * @returns {string[]} The error messages - none if the song is about as long as its concept says
 */
export function lengthErrors(concept, construction) {
    const {sections, form} = construction;
    const formBars = form.reduce((sum, entry) => sum + sections[entry.section].chords.length, 0);
    const seconds = 60 * concept.beatsPerBar * formBars / concept.bpm;
    const bars = lengthBars(concept, concept.seconds);
    if (formBars === bars || (seconds >= lengthLeast * concept.seconds && seconds <= lengthMost * concept.seconds)) {
        return [];
    }
    const sectionTexts = Object.entries(sections).map(([sectionName, section]) => `${sectionName} ${section.chords.length}`);
    const change = formBars < bars
        ? `Make the form ${barsText(bars - formBars)} longer - play sections again, another way (another verse and chorus, a ` +
            "solo over a section's chords, a double last chorus)"
        : `Make the form ${barsText(formBars - bars)} shorter - play fewer sections`;
    return [
        `The song is ${formatTime(Math.round(seconds))} long - its form plays ${barsText(formBars)}, at ${concept.bpm} beats per ` +
            `minute - but its concept's length is ${formatTime(concept.seconds)}, which is ${barsText(bars)}. ${change}. The ` +
            `sections' bars are ${sectionTexts.join(', ')}.`
    ];
}


/**
 * Get the text of a song's rough construction - its sections, each with its purpose and its chords (by their symbols,
 * e.g. "Am7"), and its form - each entry's section, its level, and the voices that rest in it
 *
 * @param {Object} construction - The rough construction (a "SongConstruction" model)
 * @returns {string}
 */
export function constructionText(construction) {
    const lines = Object.entries(construction.sections).map(
        ([sectionName, section]) => `- ${sectionName} (${chordsText(section.chords)}): ${section.purpose}`
    );
    const entryTexts = construction.form.map(
        (entry) => `${entry.section} (${entry.level}${entry.rest.length ? `, without ${entry.rest.join(' and ')}` : ''})`
    );
    lines.push('', `The form: ${entryTexts.join(', ')}`);
    return lines.join('\n');
}


/**
 * Get the text of a section's chords - its length, and its bars' chords' symbols (e.g. "2 bars - Am7 | D/F# G")
 *
 * @param {Object[][]} chords - The section's bars' chords
 * @returns {string}
 */
export function chordsText(chords) {
    const barTexts = chords.map((barChords) => (barChords.length ? barChords.map((chord) => chordSymbol(chord)).join(' ') : 'none'));
    return `${barsText(barTexts.length)} - ${barTexts.join(' | ')}`;
}


/**
 * Get a song's notes - its sections, each with its length in bars (and without its chords)
 *
 * @param {Object} song - The song model
 * @returns {Object} The song's notes (a "SongNotes" model)
 */
export function songNotes(song) {
    return {'sections': Object.fromEntries(Object.entries(song.sections).map(
        ([sectionName, section]) => [sectionName, {'bars': section.chords.length, 'parts': section.parts, 'drums': section.drums}]
    ))};
}


/**
 * Get the parts that a song's review's changes are to - each section's voices' names, by section name, in the rough
 * construction's order
 *
 * @param {Object} context - The song's context
 * @returns {Object}
 */
export function revisionParts(context) {
    const changes = (context.review ?? null) !== null ? context.review.changes : [];
    const parts = [];
    for (const sectionName of Object.keys(context.construction.sections)) {
        const voiceNames = sectionVoices(context, sectionName).filter(
            (voiceName) => changes.some((change) => change.section === sectionName && change.voice === voiceName)
        );
        if (voiceNames.length) {
            parts.push([sectionName, voiceNames]);
        }
    }
    return Object.fromEntries(parts);
}


/**
 * Get the names of the voices that play in a section of a song that's written - a voice plays in a section unless it
 * rests in every entry of the form that is the section
 *
 * @param {Object} context - The song's context
 * @param {string} sectionName - The section's name
 * @returns {string[]}
 */
export function sectionVoices(context, sectionName) {
    const entries = context.construction.form.filter((entry) => entry.section === sectionName);
    return Object.keys(context.instruments.voices).filter(
        (voiceName) => !entries.length || entries.some((entry) => !entry.rest.includes(voiceName))
    );
}


/**
 * Get the most tokens of a song-writing step's reply - a reply that's longer is cut off, so that a model that writes
 * on and on (e.g. whitespace within its JSON) is stopped. A song's notes are as long as the song - each of its voices'
 * steps, in each of its bars.
 *
 * @param {string} stepName - The step's name
 * @param {Object} context - The song's context
 * @returns {number}
 */
export function songTokens(stepName, context) {
    if (stepName !== 'writing' && stepName !== 'revision') {
        return replyTokens;
    }
    const {concept} = context;
    const bars = Object.values(context.construction.sections).reduce((sum, section) => sum + section.chords.length, 0);
    const voices = Object.keys(context.instruments.voices).length;
    return replyTokens + Math.ceil(bars * concept.beatsPerBar * concept.stepsPerBeat * voices * stepTokens);
}


/**
 * Do a section's chords repeat every "barCount" bars, more than once? Bars of pitches that repeat with them are in
 * harmony each time.
 *
 * @param {Object[][]} chords - The section's bars' chords
 * @param {number} barCount - The number of bars
 * @returns {boolean}
 */
export function chordsRepeat(chords, barCount) {
    if (barCount >= chords.length || chords.length % barCount) {
        return false;
    }
    return chords.every((barChords, ixBar) => jsonSorted(barChords) === jsonSorted(chords[ixBar % barCount]));
}


// Get the JSON Schema text of a bar of a song - its beats, each of its steps - "stepSchema" is a step's JSON Schema text
function barSchema(concept, stepSchema) {
    const {stepsPerBeat, beatsPerBar} = concept;
    const beatSchema = `{"type": "array", "items": ${stepSchema}, "minItems": ${stepsPerBeat}, "maxItems": ${stepsPerBeat}}`;
    return `{"type": "array", "items": ${beatSchema}, "minItems": ${beatsPerBar}, "maxItems": ${beatsPerBar}}`;
}


/**
 * Get a chord's tones - the pitch classes of its notes (0 is C) - and its bass note's pitch class (null if it's the
 * root)
 *
 * @param {Object} chord - The chord model
 * @returns {{tones: number[], bass: ?number}}
 */
export function chordTones(chord) {
    const root = pitchClassSemitones[chord.root];
    return {
        'tones': chordQualities[chord.quality].intervals.map((interval) => (root + interval) % 12),
        'bass': 'bass' in chord ? pitchClassSemitones[chord.bass] : null
    };
}


/**
 * Get a chord's symbol (e.g. "Am7" or "D/F#")
 *
 * @param {Object} chord - The chord model
 * @returns {string}
 */
export function chordSymbol(chord) {
    return `${chord.root}${chordQualities[chord.quality].symbol}${'bass' in chord ? `/${chord.bass}` : ''}`;
}


/**
 * Get a chord's notes' names (e.g. "A C E G") - the notes are named with flats in the keys that have them
 *
 * @param {Object} chord - The chord model
 * @returns {string}
 */
export function chordNames(chord) {
    const rootName = chord.root;
    const isMinor = chordQualities[chord.quality].intervals[1] === 3;
    const isFlat = rootName.endsWith('b') || rootName === 'F' || rootName === 'C' || (isMinor && (rootName === 'G' || rootName === 'D'));
    const noteNames = isFlat ? notesFlat : notesSharp;
    return chordTones(chord).tones.map((tone) => noteNames[tone]).join(' ');
}


/**
 * Get the reminders of a song's writing - its voices, each section's length, chords, and voices, its bar, what repeats
 * and what is written out, its chords' notes, and to write its JSON compactly. A revision's reminders are of the
 * sections' parts that are written again.
 *
 * @param {Object} context - The song's context
 * @param {?Object} [parts = null] - The parts that are written again, if the song is revised (see
 *     [revisionParts]{@link module:lib/skill.revisionParts})
 * @returns {string[]}
 */
export function songReminders(context, parts = null) {
    const {concept} = context;
    const {voices} = context.instruments;
    const voiceNames = Object.keys(voices).filter((voiceName) => voices[voiceName].instrument !== 'drums');
    const drumNames = Object.keys(voices).filter((voiceName) => voices[voiceName].instrument === 'drums');
    const reminders = [
        `The instrument voices (in "parts") are ${voiceNames.length ? voiceNames.join(', ') : 'none'}, and the drum voices (in "drums") ` +
            `are ${drumNames.length ? drumNames.join(', ') : 'none'}.`
    ];
    const chordTexts = new Set();
    const planSections = context.construction.sections;
    if (parts === null) {
        // A model that isn't held to the notes' schema writes a section for each time the form plays it
        const sectionNames = Object.keys(planSections);
        reminders.push(
            `The notes have ${sectionNames.length === 1 ? 'the section' : `these ${sectionNames.length} sections, and no others`}: ` +
                `${sectionNames.join(', ')}. A section is written once, however many times the form plays it - the form plays it ` +
                'again, so there is no "verse2" for the second time that the verse is played.'
        );
    }
    for (const sectionName of Object.keys(parts ?? planSections)) {
        const {chords} = planSections[sectionName];
        reminders.push(
            `Section "${sectionName}" is ${chordsText(chords)}${parts !== null
                ? ` - write again its part for ${parts[sectionName].join(', ')}, and no other.`
                : ` - it has a part for each of ${sectionVoices(context, sectionName).join(', ')}.`}`
        );
        for (const chord of chords.flat()) {
            chordTexts.add(`${chordSymbol(chord)} = ${chordNames(chord)}`);
        }
    }
    const {beatsPerBar, stepsPerBeat} = concept;
    reminders.push(
        `A bar is an array of ${beatsPerBar} beats, and a beat is an array of ${stepsPerBeat}${stepsPerBeat === 1 ? ' step.' : ' steps.'}`,
        'A voice that accompanies (the bass, the chords, the drums) has a bar or two that repeat, and the voice that plays the melody ' +
            "has a bar of pitches for each of its section's bars.",
        `The chords' notes, for the melody, are ${[...chordTexts].join('; ')}.`,
        'Write the JSON compactly - a bar on one line, with no line breaks and no indentation within it.'
    );
    return reminders;
}


// Does a part's bars play a note (or a drum sound)?
function partPlays(bars) {
    return bars.flat(3).some((note) => note !== '-');
}


/**
 * Get the facts of a written song, for its review - each section's voices, the notes that don't agree with the
 * sections' chords (a bass voice whose first note of a bar isn't one of its chord's notes, and a voice's chord - 3 or
 * more notes together - that has a note that isn't one of them), and the sections that have no melody
 *
 * @param {Object} context - The song's context - its "song" is the written song
 * @returns {string[]}
 */
export function songFacts(context) {
    const {song} = context;
    const sectionTexts = [];
    const findings = new Map();
    const tuneless = [];
    const playing = new Set();
    for (const [sectionName, section] of Object.entries(song.sections)) {
        const {chords} = section;
        const voiceNames = [];
        for (const partKind of ['parts', 'drums']) {
            for (const voiceName of Object.keys(section[partKind])) {
                if (partPlays(partBars(song, sectionName, partKind, voiceName))) {
                    voiceNames.push(voiceName);
                    playing.add(voiceName);
                }
            }
        }
        sectionTexts.push(`${sectionName} - ${voiceNames.length ? voiceNames.join(', ') : 'no voices'}`);
        const isLong = chords.length >= melodyBars;
        let tuneVoices = 0;
        let tunes = 0;
        for (const [voiceName, part] of Object.entries(section.parts)) {
            const bars = partBars(song, sectionName, 'parts', voiceName);
            const isWhole = part.bars.length === chords.length;
            const isBass = instrumentsByName[song.voices[voiceName].instrument].group === 'Basses';

            // Does the voice play a tune - a part that has a bar for each of the section's, whose rhythm changes from bar to bar?
            if (isLong && !isBass && partPlays(bars)) {
                const rhythms = new Set(bars.map(
                    (bar) => bar.flat().map((step) => (step.length && step[0] !== '-' ? 'x' : '.')).join('')
                ));
                tuneVoices += 1;
                tunes += isWhole && rhythms.size > 1 ? 1 : 0;
            }

            // A bar's first notes (a bass voice), or its chords
            for (const [ixBar, bar] of bars.entries()) {
                let played = null;
                let chord = null;
                for (const [ixBeat, beat] of bar.entries()) {
                    const barChord = beatChord(chords[ixBar], ixBeat, bar.length);
                    const tones = barChord !== null ? chordTones(barChord) : null;
                    for (const step of (barChord !== null ? beat : [])) {
                        const notes = step.filter((note) => note !== '-');
                        const isPlayed = isBass ? played === null && notes.length > 0 : notes.length >= 3;
                        for (const note of (isPlayed ? (isBass ? [notes[0]] : notes) : [])) {
                            const tone = pitchNumbers[note] % 12;
                            if (!tones.tones.includes(tone) && tone !== tones.bass) {
                                played = JSON.stringify(notes);
                                chord = barChord;
                            }
                        }
                        played = isBass && played === null && notes.length ? '' : played;
                    }
                }
                if (played !== null && played !== '') {
                    const finding = `The voice "${voiceName}" plays ${played}${isBass ? ' first' : ''} in a bar of the chord ` +
                        `${chordSymbol(chord)} (${chordNames(chord)})`;
                    if (!findings.has(finding)) {
                        findings.set(finding, ` - section "${sectionName}", bar ${ixBar + 1}`);
                    }
                }
            }
        }
        if (tuneVoices && !tunes) {
            tuneless.push(`"${sectionName}"`);
        }
    }
    const facts = [`The voices of each section (that play a note in it): ${sectionTexts.join('; ')}`];
    const silent = [...Object.keys(song.voices), ...Object.keys(song.drums)].filter((voiceName) => !playing.has(voiceName)).map(
        (voiceName) => `"${voiceName}"`
    );
    if (silent.length) {
        const isOne = silent.length === 1;
        facts.push(
            `The ${isOne ? `voice ${silent[0]} plays` : `voices ${silent.join(', ')} play`} in no section - the song is planned ` +
                `with ${isOne ? 'it' : 'them'}. Write ${isOne ? 'its part' : 'their parts'}.`
        );
    }
    for (const [finding, place] of [...findings.entries()].slice(0, factsMax)) {
        facts.push(`${finding}${place}`);
    }
    if (!findings.size) {
        facts.push("The bass notes and the chords agree with the sections' chords");
    }
    if (tuneless.length) {
        facts.push(
            `No voice plays a melody in ${tuneless.join(', ')} - each voice there repeats a bar or two, or the rhythm of one bar. A ` +
                "melody has a bar for each of its section's bars, and its rhythm changes from bar to bar - long notes and short ones, " +
                'rests, and a line that rises and falls.'
        );
    }
    return facts;
}


/**
 * Get the error messages of a valid song's parts of pitches that repeat while their sections' chords change - such
 * bars are in harmony the first time, and out of it after
 *
 * @param {Object} song - The song model
 * @returns {string[]}
 */
export function songRiffs(song) {
    const errors = [];
    for (const [sectionName, section] of Object.entries(song.sections)) {
        const {chords} = section;
        for (const [voiceName, part] of Object.entries(section.parts)) {
            const barCount = part.bars.length;
            if (barCount < chords.length && barsPitch(part.bars) && !chordsRepeat(chords, barCount)) {
                errors.push(
                    `Section "${sectionName}" voice "${voiceName}" repeats ${barsText(barCount)} of pitches, but the section's chords ` +
                        'change under them. Write its bars in notes of the chord ("root", "fifth", "chord" ...), which follow the chords ' +
                        `- or write a bar for each of the section's ${chords.length} bars.`
                );
            }
        }
    }
    return errors;
}


/**
 * Do an instrument voice's bars have a pitch?
 *
 * @param {string[][][][]} bars - The bars
 * @returns {boolean}
 */
export function barsPitch(bars) {
    return bars.flat(3).some((note) => Object.hasOwn(pitchNumbers, note));
}


/**
 * Get the error messages of a valid song's voices whose notes (a note of a chord is the chord's notes) are outside of
 * their instruments' ranges - a voice's lowest note and its highest note may be a few semitones outside
 *
 * @param {Object} song - The song model
 * @returns {string[]}
 */
export function songRanges(song) {
    // The voices' lowest and highest notes
    const voiceNotes = new Map();
    for (const [sectionName, section] of Object.entries(song.sections)) {
        for (const voiceName of Object.keys(section.parts)) {
            for (const note of partBars(song, sectionName, 'parts', voiceName).flat(3)) {
                const notes = voiceNotes.get(voiceName) ?? null;
                if (note === '-') {
                    continue;
                } else if (notes === null) {
                    voiceNotes.set(voiceName, [note, note]);
                } else if (pitchNumbers[note] < pitchNumbers[notes[0]]) {
                    notes[0] = note;
                } else if (pitchNumbers[note] > pitchNumbers[notes[1]]) {
                    notes[1] = note;
                }
            }
        }
    }

    // The voices whose notes are too low or too high
    const errors = [];
    for (const [voiceName, notes] of voiceNotes.entries()) {
        const instrument = instrumentsByName[song.voices[voiceName].instrument];
        const low = pitchNumbers[instrument.low] - rangeSemitones;
        const high = pitchNumbers[instrument.high] + rangeSemitones;
        const range = ` - the instrument "${instrument.name}" plays from ${instrument.low} to ${instrument.high}`;
        if (pitchNumbers[notes[0]] < low) {
            errors.push(`Voice "${voiceName}" plays the note ${notes[0]}${range}. Write its part higher.`);
        } else if (pitchNumbers[notes[1]] > high) {
            errors.push(`Voice "${voiceName}" plays the note ${notes[1]}${range}. Write its part lower.`);
        }
    }
    return errors;
}


/**
 * Create a song from the song-writing steps' replies - its title, genre, tempo, and meter are its concept's, its
 * voices and drum voices are its instruments', its sections' chords and its form are its rough construction's, and
 * its sections' parts are its notes'. If the song is written (the context has it), the notes' parts take the place of
 * its parts - a revision's notes have only the parts that are written again. Its prompt is the description it was first
 * written from - a changed song's prompt is the prompt of the song as it was - and its model is the model that wrote
 * it.
 *
 * @param {Object} context - The song's context
 * @param {Object} notes - The song's notes (a "SongNotes" model)
 * @returns {Object} The song model
 */
export function songNew(context, notes) {
    const {concept, construction} = context;
    const current = context.current ?? null;
    const prompt = (current !== null ? current.prompt : context.description) ?? null;
    const model = context.model ?? null;
    const instrumentsVoices = Object.entries(context.instruments.voices);
    const voices = instrumentsVoices.filter(([, voice]) => voice.instrument !== 'drums').map(
        ([voiceName, voice]) => [voiceName, {'instrument': voice.instrument, 'volume': voice.volume}]
    );
    const drumVoices = instrumentsVoices.filter(([, voice]) => voice.instrument === 'drums').map(
        ([voiceName, voice]) => [voiceName, {'volume': voice.volume}]
    );

    // The sections - each has its rough construction's chords, and its notes' parts
    const written = context.song ?? null;
    const noParts = {'parts': {}, 'drums': {}};
    const sections = Object.entries(construction.sections).map(([sectionName, section]) => {
        const notesSection = ownGet(notes.sections, sectionName, noParts);
        const writtenSection = written !== null ? written.sections[sectionName] : noParts;
        return [sectionName, {
            'chords': section.chords,
            'parts': {...writtenSection.parts, ...notesSection.parts},
            'drums': {...writtenSection.drums, ...notesSection.drums}
        }];
    });

    // The form - an entry in which no voices rest has no "rest"
    const form = construction.form.map((entry) => ({
        'section': entry.section,
        'level': entry.level,
        ...(entry.rest.length ? {'rest': entry.rest} : {})
    }));
    const song = {
        'title': concept.title,
        'genre': concept.genre,
        'bpm': concept.bpm,
        'beatsPerBar': concept.beatsPerBar,
        'stepsPerBeat': concept.stepsPerBeat,
        'voices': Object.fromEntries(voices),
        'drums': Object.fromEntries(drumVoices),
        'sections': Object.fromEntries(sections),
        form,
        'description': concept.concept
    };
    if (prompt !== null) {
        song.prompt = prompt.slice(0, promptMax);
    }
    if (model !== null) {
        song.model = model;
    }
    if (current !== null && 'artwork' in current) {
        song.artwork = current.artwork;
    }
    return song;
}


//
// The album-writing skill's texts and rules
//


/**
 * Get a line of text about each of an album's songs
 *
 * @param {Object[]} songs - The song models
 * @returns {string}
 */
export function albumSongsText(songs) {
    return songs.map(
        (song, ixSong) => `Song ${ixSong + 1}: "${song.title}" - ${song.genre}, ${song.bpm} beats per minute, ` +
            `${song.beatsPerBar} beats in a bar`
    ).join('\n');
}


/**
 * Get the request of an album-writing step - what's to be written, and the replies of the steps before it
 *
 * @param {string} stepName - The step's name
 * @param {Object} context - The album's context
 * @returns {string}
 */
export function albumRequest(stepName, context) {
    const current = context.current ?? null;
    const parts = [];
    if (current !== null) {
        parts.push(
            `The album to change:\n\nTitle: ${current.title}\nNotes: ${current.notes}\n${albumSongsText(current.songs)}`,
            `The change to make: ${context.description}`
        );
    } else {
        parts.push(`The album to write: ${context.description}`);
    }
    if (stepName !== 'concept') {
        parts.push(`The album's concept:\n\n${jsonSorted(context.concept)}`);
    }
    if (stepName === 'construction' && current !== null) {
        parts.push(
            "Write the changed album's construction. A song of the album that is kept as it is has only its song number " +
                '("keep"), a song that is changed has its song number and the description of its change, and its new title if its ' +
                'title changes ("change"), and a new song has its title and its description ("new"). Leave out a song to remove it.'
        );
    } else if (stepName === 'review') {
        parts.push(
            `The album's notes:\n\n${context.plan.notes}`,
            `The album's songs, as they were written:\n\n${albumSongsText(context.songs)}`,
            "Write the album's review."
        );
    } else {
        parts.push(`Write ${skillStep(albumSkill, stepName).label}.`);
    }
    return parts.join('\n\n');
}


/**
 * Get the song numbers of an album, in order
 *
 * @param {number} songCount - The number of songs
 * @returns {number[]}
 */
export function albumOrder(songCount) {
    return Array.from({'length': songCount}, (_song, ixSong) => ixSong + 1);
}


/**
 * Get the text about a song's album, for the song's requests - the album's concept, and the song's place in it
 *
 * @param {Object} context - The album's context
 * @param {number} ixPlanSong - The index of the song in the album's plan
 * @returns {string}
 */
export function albumText(context, ixPlanSong) {
    const {plan, concept} = context;
    return `The song is song ${ixPlanSong + 1} of the ${plan.songs.length} songs of the album "${plan.title}". The album's ` +
        `concept: ${concept.concept}\n\nThe album's notes: ${plan.notes}`;
}


//
// The skills
//


/**
 * The song-writing, album-writing, and artwork skills, with Plunk's styles - each step's instructions and request, its
 * reply's format (JSON Schema text), and its reply's validation.
 *
 * @property {module:lib/genres.Genres} genres - The styles
 * @property {Object} originals - The built-in album model - its songs are the examples of a song's notes
 * @property {Object} types - The type model of the song and album models, and of the models of the skills' steps'
 *     replies ("SongConcept", "SongInstruments", "SongConstruction", "SongNotes", "SongReview", "AlbumConcept",
 *     "AlbumPlan", "AlbumReview") - the "SongStyle" type is the styles
 */
export class Skill {
    /**
     * Create the skills
     *
     * @param {Object} styles - The styles' data ("static/data/styles.json") - its "families" and its "styles"
     * @param {Object} originals - The built-in album model ("static/data/originals.json")
     */
    constructor(styles, originals) {
        this.genres = new Genres(styles);
        this.originals = originals;
        this.types = schemaParse(`${skillTypesText}\n${this.genres.styleTypeLines().join('\n')}\n`, {...songTypes});
    }

    /**
     * Get the system instructions of a skill's step. The styles are a part of the instructions of a song's concept, and
     * the guide of the song's style is a part of the instructions of the steps that follow it.
     *
     * @param {module:lib/skill~SkillStep[]} skill - The skill
     * @param {string} role - What the model is (e.g. "the composer of a song")
     * @param {string} stepName - The step's name
     * @param {?Object} context - The song's context - null for an album's step
     * @returns {string}
     */
    instructions(skill, role, stepName, context) {
        const lines = [
            `You are ${role} for a digital music jukebox, whose songs are instrumental. You work in steps, and you reply`,
            'to each step with one JSON object. The steps are:',
            '',
            ...skill.map((skillItem, ixStep) => `${ixStep + 1}. ${skillItem.title}${skillItem.name === stepName ? ' (this step)' : ''}`)
        ];
        const step = skillStep(skill, stepName);
        lines.push('', `# ${step.title}`, '', ...step.instructions);

        // The styles, or the style's guide
        const concept = context !== null ? (context.concept ?? null) : null;
        if (step.type === 'SongConcept') {
            lines.push(
                '',
                '# The styles',
                '',
                'The styles, by family - each with its tempos, in beats per minute, its bar ("4x2" is a bar of 4 beats of 2',
                'steps), and its typical lengths, in minutes and seconds:',
                '',
                ...this.genres.index()
            );
        } else if (concept !== null) {
            lines.push('', ...this.genres.guide(concept.style));
        }

        // The instruments
        if (step.type === 'SongInstruments') {
            lines.push(
                '',
                '# The instruments',
                '',
                'The instruments, by group - each with its range of notes, whether its notes sustain or fade as they are held,',
                'and what it is:',
                '',
                ...instrumentsGuide()
            );
        }
        if (step.type !== 'SongNotes') {
            lines.push('', `Reply with only a JSON object that follows the model "${step.type}":`, '', typeDoc(this.types, step.type));
            return lines.join('\n');
        }

        // The song's notes, and an example - the first sections of a built-in song that has the song's meter, if
        // there is one
        const {songs} = this.originals;
        const example = songs.find(
            (song) => song.stepsPerBeat === concept.stepsPerBeat && song.beatsPerBar === concept.beatsPerBar
        ) ?? songs[Math.min(exampleDefault, songs.length - 1)];
        const exampleNotes = songNotes(example);
        const exampleSections = {};
        const exampleLines = [];
        for (const entry of example.form) {
            const sectionName = entry.section;
            const exampleText = typeJSON(this.types, 'SongNotes', {'sections': exampleSections});
            if (!Object.hasOwn(exampleSections, sectionName) && (!exampleLines.length || exampleText.length < exampleChars)) {
                exampleSections[sectionName] = exampleNotes.sections[sectionName];
                exampleLines.push(`- ${sectionName}: ${chordsText(example.sections[sectionName].chords)}`);
            }
        }
        lines.push(
            '',
            ...notesDoc,
            '',
            '# Example',
            '',
            `The first sections of a song of ${example.beatsPerBar} beats of ${example.stepsPerBeat} steps in a bar, with the voices ` +
                `${[...Object.keys(example.voices), ...Object.keys(example.drums)].join(', ')}. The sections' chords, bar by bar:`,
            '',
            ...exampleLines,
            '',
            typeJSON(this.types, 'SongNotes', {'sections': exampleSections})
        );
        return lines.join('\n');
    }

    /**
     * Get the system instructions of the artwork step
     *
     * @returns {string}
     */
    artworkInstructions() {
        return [
            ...artworkStep.instructions,
            '',
            'Reply with only a JSON object that follows the model "Artwork":',
            '',
            typeDoc(this.types, 'Artwork')
        ].join('\n');
    }

    /**
     * Get the format of the artwork step's reply - JSON Schema text
     *
     * @returns {string}
     */
    artworkFormat() {
        return typeSchema(this.types, 'Artwork');
    }

    /**
     * Get the request of a song-writing step - what's to be written, and the replies of the steps before it
     *
     * @param {string} stepName - The step's name
     * @param {Object} context - The song's context
     * @returns {string}
     */
    songRequest(stepName, context) {
        const current = context.current ?? null;
        const album = context.album ?? null;
        const title = context.title ?? null;
        const parts = [];
        if (current !== null) {
            // The song to change, without what isn't its music
            const currentMusic = {...current};
            delete currentMusic.prompt;
            delete currentMusic.model;
            delete currentMusic.artwork;
            const currentSeconds = Math.round(songSeconds(current));
            parts.push(
                `The song to change - it is ${formatTime(currentSeconds)} long (${currentSeconds} seconds):\n\n` +
                    `${typeJSON(this.types, 'Song', currentMusic)}`,
                `The change to make: ${context.description}`
            );
        } else {
            parts.push(`The song to write: ${context.description}`);
        }
        if (album !== null) {
            parts.push(album);
        }
        if (title !== null) {
            parts.push(`The song's title is "${title}".`);
        }

        // The replies of the steps before
        if (stepName !== 'concept') {
            parts.push(`The song's concept:\n\n${typeJSON(this.types, 'SongConcept', context.concept)}`);
        }
        if (stepName !== 'concept' && stepName !== 'instruments') {
            parts.push(`The song's instruments:\n\n${typeJSON(this.types, 'SongInstruments', context.instruments)}`);
        }
        if (stepName === 'writing' || stepName === 'review' || stepName === 'revision') {
            parts.push(`The song's rough construction:\n\n${constructionText(context.construction)}`);
        }
        if (stepName === 'review' || stepName === 'revision') {
            parts.push(`The song's notes, as they were written:\n\n${typeJSON(this.types, 'SongNotes', songNotes(context.song))}`);
        }
        if (stepName === 'review') {
            parts.push(`A check of the written song:\n\n- ${songFacts(context).join('\n- ')}`);
        }
        if (stepName === 'construction') {
            // The bars of the song's length, and of a minute, at the concept's tempo and meter
            const {concept} = context;
            parts.push(
                `The song's length is ${formatTime(concept.seconds)} (${concept.seconds} seconds). At ${concept.bpm} beats per ` +
                    `minute, with ${concept.beatsPerBar} beats in a bar, that is ${barsText(lengthBars(concept, concept.seconds))} ` +
                    'of the form - a section\'s bars count each time the form plays it. A minute of the song is ' +
                    `${(concept.bpm / concept.beatsPerBar).toFixed(1).replace(/\.0*$/, '')} bars.`
            );
        }
        if (stepName === 'revision') {
            const changeTexts = context.review.changes.map(
                (change) => `The part of "${change.voice}" in the section "${change.section}": ${change.change}`
            );
            parts.push(`The parts to write again, and the changes to make:\n\n- ${changeTexts.join('\n- ')}`);
        }
        if (stepName === 'writing' || stepName === 'revision') {
            const reminders = songReminders(context, stepName === 'revision' ? revisionParts(context) : null);
            parts.push(`Remember:\n\n- ${reminders.join('\n- ')}`);
        }
        const isChange = current !== null && stepName !== 'review' && stepName !== 'revision';
        const changeText = isChange ? ' of the changed song - keep what the change does not affect.' : '.';
        parts.push(`Write ${skillStep(songSkill, stepName).label}${changeText}`);
        return parts.join('\n\n');
    }

    /**
     * Validate a song-writing step's reply
     *
     * @param {string} stepName - The step's name
     * @param {Object} context - The song's context
     * @param {*} reply - The reply
     * @returns {string[]} The reply's error messages - empty if the reply is valid
     */
    songValidate(stepName, context, reply) {
        // A model error's value can be the whole reply
        const schemaError = typeError(this.types, skillStep(songSkill, stepName).type, reply);
        if (schemaError !== null) {
            return [schemaError.slice(0, errorMax)];
        }
        const errors = [];
        if (stepName === 'concept') {
            // An album's song has its plan's title
            const title = context.title ?? null;
            if (title !== null && reply.title !== title) {
                errors.push(`The song's title is "${title}" - its album's plan has it`);
            }
        } else if (stepName === 'construction') {
            // A bar has chords, which split it evenly
            const {beatsPerBar} = context.concept;
            const sectionNames = Object.keys(reply.sections);
            for (const sectionName of sectionNames) {
                errors.push(...chordsErrors(beatsPerBar, sectionName, reply.sections[sectionName].chords, false));
            }

            // The form's sections exist, and the voices that rest are the song's
            const formSections = new Set();
            const {voices} = context.instruments;
            for (const [ixEntry, entry] of reply.form.entries()) {
                const sectionName = entry.section;
                if (!Object.hasOwn(reply.sections, sectionName)) {
                    errors.push(`The form has the unknown section "${sectionName}" - the sections are ${sectionNames.join(', ')}`);
                }
                for (const voiceName of entry.rest) {
                    if (!Object.hasOwn(voices, voiceName)) {
                        errors.push(
                            `The form's entry ${ixEntry + 1} ("${sectionName}") rests "${voiceName}", which is not one of the song's ` +
                                `voices (${Object.keys(voices).join(', ')})`
                        );
                    }
                }
                formSections.add(sectionName);
            }

            // Every section is played
            for (const sectionName of sectionNames) {
                if (!formSections.has(sectionName)) {
                    errors.push(`The section "${sectionName}" is not in the form - name it in the form, or leave it out`);
                }
            }

            // The song is about as long as its concept says
            if (!errors.length) {
                errors.push(...lengthErrors(context.concept, reply));
            }
        } else if (stepName === 'review') {
            // A change is to the part of a voice that plays in a section
            const planSections = context.construction.sections;
            for (const [ixChange, change] of reply.changes.entries()) {
                const sectionName = change.section;
                if (!Object.hasOwn(planSections, sectionName)) {
                    errors.push(
                        `Change ${ixChange + 1} is to the section "${sectionName}", which is not one of the song's sections ` +
                            `(${Object.keys(planSections).join(', ')})`
                    );
                } else if (!sectionVoices(context, sectionName).includes(change.voice)) {
                    errors.push(
                        `Change ${ixChange + 1} is to the voice "${change.voice}" in the section "${sectionName}" - the voices that ` +
                            `play in it are ${sectionVoices(context, sectionName).join(', ')}`
                    );
                }
            }
        } else if (stepName === 'writing' || stepName === 'revision') {
            // The notes have the planned sections, each as long as it's planned and with a part for each voice that plays
            // in it (a revision's notes have the parts that the review's changes are to), and the song is valid, and its
            // voices' notes are their instruments'
            const planSections = context.construction.sections;
            const {voices} = context.instruments;
            const {sections} = reply;
            const parts = stepName === 'revision' ? revisionParts(context) : null;
            for (const sectionName of Object.keys(parts ?? planSections)) {
                const section = ownGet(sections, sectionName);
                const bars = planSections[sectionName].chords.length;
                if (section === null) {
                    errors.push(`The section "${sectionName}" is not written`);
                    continue;
                } else if (section.bars !== bars) {
                    errors.push(
                        `Section "${sectionName}" is ${section.bars} bars long - it has ${barsText(bars)} of chords, so it's ` +
                            `${barsText(bars)} long`
                    );
                }
                for (const voiceName of (parts !== null ? parts[sectionName] : sectionVoices(context, sectionName))) {
                    const partKind = voices[voiceName].instrument === 'drums' ? 'drums' : 'parts';
                    if (!Object.hasOwn(section[partKind], voiceName)) {
                        const whyText = parts !== null ? "the review's change is to it"
                            : 'a section has a part for every voice that plays in it';
                        errors.push(`Section "${sectionName}" has no part for the voice "${voiceName}" - ${whyText}`);
                    }
                }
            }
            for (const sectionName of Object.keys(sections)) {
                if (!Object.hasOwn(planSections, sectionName)) {
                    errors.push(
                        `The section "${sectionName}" is not one of the song's sections (${Object.keys(planSections).join(', ')})`
                    );
                }
            }
            if (!errors.length) {
                const song = songNew(context, reply);
                errors.push(...validateSong(song));
                if (!errors.length) {
                    errors.push(...songRiffs(song), ...songRanges(song));
                }
            }
        }
        return errors.slice(0, errorsMax);
    }

    /**
     * Get the format of a song-writing step's reply - JSON Schema text. An album's song's concept has its plan's title,
     * a bar of the rough construction has as many chords as split it evenly, the voices that rest in an entry of its
     * form are the song's voices, a review's change is to the part of a voice that plays in a section, and the song's
     * notes have the song's own schema - a revision's notes have only the parts that the review's changes are to.
     *
     * @param {string} stepName - The step's name
     * @param {Object} context - The song's context
     * @returns {string}
     */
    songFormat(stepName, context) {
        const step = skillStep(songSkill, stepName);
        if (step.type === 'SongNotes') {
            return this.notesSchema(context, stepName === 'revision' ? revisionParts(context) : null);
        }
        let schema = typeSchema(this.types, step.type);
        if (stepName === 'review') {
            // A change is to the part of a voice that plays in a section
            const changeSchema = typeSchemaType(this.types, {'builtin': 'string'}, {'lenGT': 0, 'lenLTE': 1000});
            const changeSchemas = [];
            for (const sectionName of Object.keys(context.construction.sections)) {
                const voiceNames = sectionVoices(context, sectionName);
                if (voiceNames.length) {
                    changeSchemas.push(
                        `{"type": "object", "properties": {"section": {"type": "string", "enum": ${JSON.stringify([sectionName])}}, ` +
                            `"voice": {"type": "string", "enum": ${JSON.stringify(voiceNames)}}, "change": ${changeSchema}}, ` +
                            '"required": ["section", "voice", "change"], "additionalProperties": false}'
                    );
                }
            }
            schema = schema.replaceAll(typeSchema(this.types, 'SongReviewChange'), () => `{"anyOf": [${changeSchemas.join(', ')}]}`);
        }
        if (stepName === 'construction') {
            // The voices that rest are the song's voices
            const restType = {'array': {'type': {'builtin': 'string'}, 'attr': {'lenGT': 0}}};
            const restSchema = `"rest": ${typeSchemaType(this.types, restType, {'lenLTE': 16})}`;
            const voiceNames = Object.keys(context.instruments.voices);
            schema = schema.replaceAll(
                restSchema,
                () => `"rest": {"type": "array", "items": {"type": "string", "enum": ${JSON.stringify(voiceNames)}}, ` +
                    `"maxItems": ${voiceNames.length}}`
            );

            // A bar has as many chords as split it evenly
            const chordSchema = typeSchema(this.types, 'Chord');
            const barSchemas = chordCounts(context.concept.beatsPerBar).map(
                (count) => `{"type": "array", "items": ${chordSchema}, "minItems": ${count}, "maxItems": ${count}}`
            );
            schema = schema.replaceAll(typeSchema(this.types, 'BarChords'), () => `{"anyOf": [${barSchemas.join(', ')}]}`);
        }
        if (stepName === 'concept' && (context.title ?? null) !== null) {
            const titleSchema = `"title": ${typeSchemaType(this.types, {'builtin': 'string'}, {'lenGT': 0, 'lenLTE': 100})}`;
            schema = schema.replaceAll(titleSchema, () => `"title": {"type": "string", "enum": ${JSON.stringify([context.title])}}`);
        }
        return schema;
    }

    /**
     * Get the JSON Schema text of a song's notes. The schema is the song's own: its sections (in the rough
     * construction's order, which is the order a model writes them in), each section's length, and a part for each
     * voice that plays in the section. An instrument voice's part is either a few bars of the notes of the chords with
     * its register - a note that its instrument plays - or bars of pitches, which are the notes that its instrument
     * plays (see [songRanges]{@link module:lib/skill.songRanges}) - a bar for each of the section's bars, unless the
     * section's chords repeat. A drum voice's part is bars of drum sounds. A part has no more bars than its section,
     * and every bar has the song's beats and steps.
     *
     * @param {Object} context - The song's context
     * @param {?Object} [parts = null] - If it isn't null, the schema has only these sections' parts: each section's
     *     voices' names, by section name (see [revisionParts]{@link module:lib/skill.revisionParts})
     * @returns {string}
     */
    notesSchema(context, parts = null) {
        const {concept} = context;

        // The notes of a chord
        const chordNotes = schemaGetEnumValues(this.types, this.types.Note.enum).map((enumValue) => enumValue.name).filter(
            (note) => note !== '-' && !Object.hasOwn(pitchNumbers, note)
        );

        // The schemas of each voice's bar - of its pitches (and its notes of a chord), or of its drum sounds - and the
        // schema of its low note
        const {voices} = context.instruments;
        const voiceBars = {};
        const voiceChordBars = {};
        const voiceLows = {};
        const stepSchema = (names, stepMax) => `{"type": "array", "items": {"type": "string", "enum": ${JSON.stringify(names)}}, ` +
            `"maxItems": ${stepMax}}`;
        for (const [voiceName, voice] of Object.entries(voices)) {
            if (voice.instrument === 'drums') {
                voiceBars[voiceName] = barSchema(concept, stepSchema(Object.keys(drums), 4));
            } else {
                const instrument = instrumentsByName[voice.instrument];
                const low = pitchNumbers[instrument.low] - rangeSemitones;
                const high = pitchNumbers[instrument.high] + rangeSemitones;
                const notes = pitches.filter((pitch) => pitchNumbers[pitch] >= low && pitchNumbers[pitch] <= high);
                const lows = notes.filter(
                    (pitch) => pitchNumbers[pitch] >= pitchNumbers[instrument.low] && pitchNumbers[pitch] + 12 <= high
                );
                const stepMax = instrumentsSingle.has(instrument.group) ? 1 : stepNotes;
                voiceBars[voiceName] = barSchema(concept, stepSchema(['-', ...notes], stepMax));
                voiceChordBars[voiceName] = barSchema(concept, stepSchema(['-', ...chordNotes], stepMax));
                voiceLows[voiceName] = `{"type": "string", "enum": ${JSON.stringify(lows)}}`;
            }
        }

        // The sections
        const planSections = context.construction.sections;
        const sectionNames = Object.keys(parts ?? planSections);
        const sectionTexts = sectionNames.map((sectionName) => {
            const {chords} = planSections[sectionName];
            const bars = chords.length;

            // Do the section's chords repeat? If they don't, a part of pitches has a bar for each of the section's bars.
            const isRepeat = chordsRepeat(chords, 1) || chordsRepeat(chords, 2) || chordsRepeat(chords, 4);
            const partTexts = {'parts': [], 'drums': []};
            const partNames = {'parts': [], 'drums': []};
            for (const voiceName of (parts !== null ? parts[sectionName] : sectionVoices(context, sectionName))) {
                const isDrum = !Object.hasOwn(voiceLows, voiceName);
                const voiceBar = voiceBars[voiceName];
                let partSchema = `{"type": "object", "properties": {"bars": {"type": "array", "items": ${voiceBar}, "minItems": ` +
                    `${isDrum || isRepeat ? 1 : bars}, "maxItems": ${bars}}, "first": ${voiceBar}, "last": ${voiceBar}}, ` +
                    '"required": ["bars"], "additionalProperties": false}';
                if (!isDrum) {
                    const chordBar = voiceChordBars[voiceName];
                    partSchema = `{"anyOf": [{"type": "object", "properties": {"low": ${voiceLows[voiceName]}, "bars": {"type": "array", ` +
                        `"items": ${chordBar}, "minItems": 1, "maxItems": ${Math.min(bars, patternBars)}}, "first": ${chordBar}, ` +
                        `"last": ${chordBar}}, "required": ["low", "bars"], "additionalProperties": false}, ${partSchema}]}`;
                }
                partTexts[isDrum ? 'drums' : 'parts'].push(`${JSON.stringify(voiceName)}: ${partSchema}`);
                partNames[isDrum ? 'drums' : 'parts'].push(voiceName);
            }
            return `${JSON.stringify(sectionName)}: {"type": "object", "properties": {"bars": {"type": "integer", "enum": [${bars}]}, ` +
                `"parts": {"type": "object", "properties": {${partTexts.parts.join(', ')}}, "required": ` +
                `${JSON.stringify(partNames.parts)}, "additionalProperties": false}, "drums": {"type": "object", "properties": {` +
                `${partTexts.drums.join(', ')}}, "required": ${JSON.stringify(partNames.drums)}, "additionalProperties": false}}, ` +
                '"required": ["bars", "parts", "drums"], "additionalProperties": false}';
        });
        return `{"type": "object", "properties": {"sections": {"type": "object", "properties": {${sectionTexts.join(', ')}}, ` +
            `"required": ${JSON.stringify(sectionNames)}, "additionalProperties": false}}, "required": ["sections"], ` +
            '"additionalProperties": false}';
    }

    /**
     * Get the system instructions of a song-writing step
     *
     * @param {string} stepName - The step's name
     * @param {Object} context - The song's context
     * @returns {string}
     */
    songInstructions(stepName, context) {
        return this.instructions(songSkill, 'the composer of a song', stepName, context);
    }

    /**
     * Get the system instructions of an album-writing step
     *
     * @param {string} stepName - The step's name
     * @returns {string}
     */
    albumInstructions(stepName) {
        return this.instructions(albumSkill, 'the producer of an album', stepName, null);
    }

    /**
     * Get the format of an album-writing step's reply - JSON Schema text. The construction's and the review's are the
     * album's own - a new album's plan has only new songs; a changed album's plan's kept and changed songs are its
     * songs, by number; and the review's order is the album's songs' numbers.
     *
     * @param {string} stepName - The step's name
     * @param {Object} context - The album's context
     * @returns {string}
     */
    albumFormat(stepName, context) {
        if (stepName === 'construction') {
            const current = context.current ?? null;
            const songCount = current !== null ? current.songs.length : 0;
            const schema = typeSchema(this.types, 'AlbumPlan');
            if (!songCount) {
                // A new song only
                const newSchema = `{"type": "object", "properties": {"new": ${typeSchema(this.types, 'AlbumPlanNew')}}, ` +
                    '"required": ["new"], "additionalProperties": false}';
                return schema.replaceAll(typeSchema(this.types, 'AlbumPlanSong'), () => newSchema);
            }
            return schema.replaceAll('{"type":"integer"}', () => `{"type": "integer", "enum": ${JSON.stringify(albumOrder(songCount))}}`);
        } else if (stepName === 'review') {
            const songCount = context.songs.length;
            return `{"type": "object", "properties": {"notes": ${typeSchemaType(this.types, {'builtin': 'string'}, {'lenLTE': 4000})}, ` +
                `"order": {"type": "array", "items": {"type": "integer", "enum": ${JSON.stringify(albumOrder(songCount))}}, ` +
                `"minItems": ${songCount}, "maxItems": ${songCount}}}, "required": ["notes", "order"], "additionalProperties": false}`;
        }
        return typeSchema(this.types, skillStep(albumSkill, stepName).type);
    }

    /**
     * Validate an album-writing step's reply
     *
     * @param {string} stepName - The step's name
     * @param {Object} context - The album's context
     * @param {*} reply - The reply
     * @returns {string[]} The reply's error messages - empty if the reply is valid
     */
    albumValidate(stepName, context, reply) {
        if (stepName === 'construction') {
            const current = context.current ?? null;
            return this.albumPlanValidate(current !== null ? current.songs.length : 0, reply);
        }
        const schemaError = typeError(this.types, skillStep(albumSkill, stepName).type, reply);
        if (schemaError !== null) {
            return [schemaError];
        }
        const errors = [];
        if (stepName === 'review') {
            // The order is each of the album's song numbers, once
            const songCount = context.songs.length;
            const order = reply.order.toSorted((number1, number2) => number1 - number2);
            if (JSON.stringify(order) !== JSON.stringify(albumOrder(songCount))) {
                errors.push(`The order is not each of the album's ${songCount} song numbers, once`);
            }
        }
        return errors;
    }

    /**
     * Validate the plan of an album that has a number of songs. A plan is valid if it's an album plan model "AlbumPlan"
     * whose kept and changed songs are each one of the album's songs, once, and whose songs' titles are each a song's
     * own.
     *
     * @param {number} songCount - The album's number of songs - 0 for a new album
     * @param {*} plan - The plan
     * @returns {string[]} The plan's error messages - empty if the plan is valid
     */
    albumPlanValidate(songCount, plan) {
        const schemaError = typeError(this.types, 'AlbumPlan', plan);
        if (schemaError !== null) {
            return [schemaError];
        }
        const errors = [];
        const songNumbers = new Set();
        const songTitles = new Set();
        for (const [ixPlanSong, planSong] of plan.songs.entries()) {
            const planTitle = `Plan song ${ixPlanSong + 1}`;
            const change = planSong.change ?? null;
            const songNumber = planSong.keep ?? (change !== null ? change.song : null);
            const songTitle = (planSong.new ?? change)?.title ?? null;
            if (songTitle !== null && songTitles.has(songTitle)) {
                errors.push(`${planTitle} has the title "${songTitle}", which another plan song has`);
            } else if (songTitle !== null) {
                songTitles.add(songTitle);
            }
            if (songNumber !== null && songNumber > songCount) {
                errors.push(
                    `${planTitle} has the song number ${songNumber} - the album has ${songCount}${songCount === 1 ? ' song' : ' songs'}`
                );
            } else if (songNumber !== null && songNumbers.has(songNumber)) {
                errors.push(`${planTitle} has the song number ${songNumber}, which another plan song has`);
            } else if (songNumber !== null) {
                songNumbers.add(songNumber);
            }
        }
        return errors;
    }
}
