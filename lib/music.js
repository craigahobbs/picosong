// Licensed under the MIT License
// https://github.com/craigahobbs/picosong/blob/main/LICENSE

/** @module lib/music */


/**
 * The instruments, in order - each instrument's "name", its "group", the lowest and the highest notes it plays ("low"
 * and "high"), whether its notes sound for as long as they are "held" (the notes of the others - the plucked and the
 * struck instruments - fade), what it is "about", and - for an instrument whose parts a player shapes - how it's
 * "played": what its player does, and can't do - and its player's limits: the most "notes" at a step (an instrument
 * that has none plays as many as a step has), and how often its player "breath"es (seconds - a phrase is at most that
 * long without a rest; see lib/playability.js). They are the instruments that a song's voices play (the synthesizer's -
 * see lib/synth.js), and what an AI model knows of the instruments when it chooses a song's voices and writes their
 * parts.
 */
export const instruments = [
    {'name': 'piano', 'group': 'Keyboards', 'low': 'A0', 'high': 'C8', 'held': false,
        'about': 'a grand piano - chords, bass lines, and melodies'},
    {'name': 'honkyTonkPiano', 'group': 'Keyboards', 'low': 'A0', 'high': 'C8', 'held': false,
        'about': 'an out-of-tune saloon piano - ragtime, honky-tonk, and old rock and roll'},
    {'name': 'electricPiano', 'group': 'Keyboards', 'low': 'E1', 'high': 'C7', 'held': false,
        'about': 'a warm, bell-like electric piano - soul, jazz, and soft pop chords'},
    {'name': 'clavinet', 'group': 'Keyboards', 'low': 'F1', 'high': 'E6', 'held': false,
        'about': 'a sharp, funky keyboard - short, syncopated sixteenth-note riffs'},
    {'name': 'organ', 'group': 'Keyboards', 'low': 'C2', 'high': 'C7', 'held': true,
        'about': 'a drawbar organ - held chords, stabs, and gospel and rock leads'},
    {'name': 'pipeOrgan', 'group': 'Keyboards', 'low': 'C1', 'high': 'C7', 'held': true,
        'about': 'a church organ - grand held chords, hymns, and baroque counterpoint'},
    {'name': 'harpsichord', 'group': 'Keyboards', 'low': 'F1', 'high': 'F6', 'held': false,
        'about': 'a bright, plucked baroque keyboard - running lines and broken chords'},
    {'name': 'accordion', 'group': 'Keyboards', 'low': 'F2', 'high': 'A6', 'held': true,
        'about': 'a reedy squeezebox - polka, tango, Cajun, Celtic, and Latin melodies and chords'},
    {'name': 'celesta', 'group': 'Keyboards', 'low': 'C3', 'high': 'C8', 'held': false,
        'about': 'a soft, bell-like keyboard - delicate, magical high melodies'},
    {'name': 'musicBox', 'group': 'Keyboards', 'low': 'C4', 'high': 'C8', 'held': false,
        'about': 'a tinkling music box - lullabies and fragile high melodies'},
    {'name': 'guitar', 'group': 'Guitars and plucked strings', 'low': 'E2', 'high': 'B5', 'held': false, 'notes': 6,
        'about': 'a nylon-string classical guitar - bossa nova, flamenco, and gentle fingerpicking'},
    {'name': 'acousticGuitar', 'group': 'Guitars and plucked strings', 'low': 'D2', 'high': 'C6', 'held': false, 'notes': 6,
        'about': 'a steel-string acoustic guitar - strummed chords and fingerpicking in folk, country, and rock'},
    {'name': 'electricGuitar', 'group': 'Guitars and plucked strings', 'low': 'D2', 'high': 'E6', 'held': false, 'notes': 6,
        'about': 'a clean electric guitar - jangly chords, arpeggios, and twangy or jazzy leads'},
    {'name': 'mutedGuitar', 'group': 'Guitars and plucked strings', 'low': 'D2', 'high': 'E5', 'held': false, 'notes': 6,
        'about': 'a palm-muted electric guitar - short, percussive funk scratches, reggae skanks, and chugging lines'},
    {'name': 'overdriveGuitar', 'group': 'Guitars and plucked strings', 'low': 'D2', 'high': 'E6', 'held': true, 'notes': 6,
        'about': 'a crunchy overdriven guitar - rock power chords, riffs, and singing leads'},
    {'name': 'distortionGuitar', 'group': 'Guitars and plucked strings', 'low': 'B1', 'high': 'E6', 'held': true, 'notes': 6,
        'about': 'a heavy distorted guitar - metal and hard rock riffs, power chords, and solos'},
    {'name': 'steelGuitar', 'group': 'Guitars and plucked strings', 'low': 'B2', 'high': 'E6', 'held': true, 'notes': 6,
        'about': 'a crying pedal steel guitar - country and Hawaiian fills and held, sliding melodies'},
    {'name': 'banjo', 'group': 'Guitars and plucked strings', 'low': 'C3', 'high': 'D6', 'held': false, 'notes': 5,
        'about': 'a bright, twangy banjo - fast bluegrass rolls and old-time melodies'},
    {'name': 'mandolin', 'group': 'Guitars and plucked strings', 'low': 'G3', 'high': 'E6', 'held': false, 'notes': 4,
        'about': 'a bright, doubled-string mandolin - bluegrass chops, Celtic and Italian melodies'},
    {'name': 'ukulele', 'group': 'Guitars and plucked strings', 'low': 'G3', 'high': 'E6', 'held': false, 'notes': 4,
        'about': 'a small, sweet ukulele - light strummed chords'},
    {'name': 'harp', 'group': 'Guitars and plucked strings', 'low': 'C1', 'high': 'G7', 'held': false,
        'about': 'a concert harp - arpeggios, glissando-like runs, and gentle melodies'},
    {'name': 'sitar', 'group': 'Guitars and plucked strings', 'low': 'C3', 'high': 'C6', 'held': false,
        'about': 'a buzzing sitar - Indian melodies over a drone, and psychedelic color'},
    {'name': 'bass', 'group': 'Basses', 'low': 'B0', 'high': 'C4', 'held': false, 'notes': 1,
        'about': 'an electric bass guitar - the bass of most rock, pop, soul, and country'},
    {'name': 'uprightBass', 'group': 'Basses', 'low': 'C1', 'high': 'C4', 'held': false, 'notes': 1,
        'about': 'a plucked double bass - walking jazz lines, and the bass of bluegrass, rockabilly, and Latin music'},
    {'name': 'slapBass', 'group': 'Basses', 'low': 'B0', 'high': 'C4', 'held': false, 'notes': 1,
        'about': 'a slapped and popped electric bass - bright, percussive funk lines'},
    {'name': 'synthBass', 'group': 'Basses', 'low': 'C1', 'high': 'C4', 'held': true, 'notes': 1,
        'about': 'a punchy synthesizer bass - dance, synth-pop, and funk bass lines'},
    {'name': 'acidBass', 'group': 'Basses', 'low': 'C1', 'high': 'C4', 'held': true, 'notes': 1,
        'about': 'a squelchy, resonant synthesizer bass - acid house and techno sixteenth-note lines'},
    {'name': 'subBass', 'group': 'Basses', 'low': 'A0', 'high': 'G3', 'held': true, 'notes': 1,
        'about': 'a deep, booming sine bass - the long 808 bass notes of trap, hip hop, and dubstep'},
    {'name': 'strings', 'group': 'Strings', 'low': 'C2', 'high': 'C7', 'held': true,
        'about': 'a string section - held chords, sweeping melodies, and stabs',
        'played': 'by a section of bows - held chords of three or four notes whose notes move by step from chord to chord, ' +
            'swells over a bar or two, and melodies in octaves; short stabs, but not fast repeated chords'},
    {'name': 'violin', 'group': 'Strings', 'low': 'G3', 'high': 'E7', 'held': true, 'notes': 2,
        'about': 'a solo violin or fiddle - singing melodies, and fast folk and country tunes',
        'played': 'with a bow, a phrase at a time - notes held ("-") where a singer would hold them, runs that move by step ' +
            'or by the chord\'s notes (a leap of more than an octave is rare), and a rest between phrases; a fiddle tune\'s ' +
            'eighth notes come in pairs, its long notes on the beat. At most two notes at a step - a double stop, a third to ' +
            'an octave apart, or a note with an open string (G3, D4, A4, E5) ringing under it.'},
    {'name': 'cello', 'group': 'Strings', 'low': 'C2', 'high': 'A5', 'held': true, 'notes': 2,
        'about': 'a solo cello - warm low melodies and bass lines',
        'played': 'with a bow - singing lines that move by step and by small leaps, mostly from C3 to A4 (its top ' +
            'octave strains), long notes held across the bar line, and bass lines of the chord\'s root and fifth. At most ' +
            'two notes at a step - a double stop, a fifth or a sixth apart.'},
    {'name': 'pizzicato', 'group': 'Strings', 'low': 'C2', 'high': 'C6', 'held': false, 'notes': 4,
        'about': 'plucked strings - short, light bass notes and playful chords',
        'played': 'plucked - short notes that ring a moment, never held: walking or oom-pah bass notes, and light chords ' +
            'of two to four notes off the beat'},
    {'name': 'brass', 'group': 'Brass', 'low': 'E2', 'high': 'C6', 'held': true, 'notes': 4,
        'about': 'a brass section - punchy stabs, riffs, and fanfares',
        'played': 'by a section of horns - punchy stabs and riffs, chords of three or four notes, a held chord at a phrase\'s ' +
            'end, and rests between phrases (the players breathe together)'},
    {'name': 'trumpet', 'group': 'Brass', 'low': 'E3', 'high': 'C6', 'held': true, 'notes': 1, 'breath': 12,
        'about': 'a solo trumpet - bright melodies, fanfares, and jazz and mariachi leads',
        'played': 'with a breath - fanfares and riffs of short, tongued notes, a held note at a phrase\'s end, its top notes ' +
            '(above G5) only at a climax, and briefly, and a rest every two to four bars (a trumpeter tires). One note at a ' +
            'time.'},
    {'name': 'mutedTrumpet', 'group': 'Brass', 'low': 'E3', 'high': 'C6', 'held': true, 'notes': 1, 'breath': 12,
        'about': 'a muted trumpet - a thin, intimate jazz lead',
        'played': 'with a breath - soft, sparse jazz phrases with space between them, and long notes at their ends. ' +
            'One note at a time.'},
    {'name': 'trombone', 'group': 'Brass', 'low': 'E2', 'high': 'C5', 'held': true, 'notes': 1, 'breath': 12,
        'about': 'a trombone - warm low melodies, counter-lines, and tailgate smears',
        'played': 'with a breath and a slide - warm, unhurried lines (a fast run is hard on a slide), smears between notes, ' +
            'and a rest after each phrase. One note at a time.'},
    {'name': 'frenchHorn', 'group': 'Brass', 'low': 'B1', 'high': 'F5', 'held': true, 'notes': 1, 'breath': 12,
        'about': 'a French horn - noble, mellow melodies and held harmonies',
        'played': 'with a breath - noble, held melodies and harmony notes, calls that leap a fourth or a fifth, few fast ' +
            'notes, and a rest after each phrase. One note at a time.'},
    {'name': 'tuba', 'group': 'Brass', 'low': 'D1', 'high': 'F4', 'held': true, 'notes': 1, 'breath': 12,
        'about': 'a tuba - the oom-pah bass of marches, polka, and New Orleans brass bands',
        'played': 'with a breath - bass notes on the strong beats (the oom of an oom-pah), short and separate, with rests ' +
            'between them. One note at a time.'},
    {'name': 'saxophone', 'group': 'Woodwinds and reeds', 'low': 'A2', 'high': 'E6', 'held': true, 'notes': 1, 'breath': 12,
        'about': 'a saxophone - soulful melodies, riffs, and jazz and rock and roll solos',
        'played': 'with a breath and a reed - phrases of two to four bars, each ending in a rest (a player breathes), long notes ' +
            'held at a phrase\'s end, quick runs of scale and chord notes, and riffs that repeat. One note at a time.'},
    {'name': 'flute', 'group': 'Woodwinds and reeds', 'low': 'C4', 'high': 'C7', 'held': true, 'notes': 1, 'breath': 12,
        'about': 'a flute - airy, agile high melodies',
        'played': 'with a breath - airy phrases with a rest every two to four bars, quick runs and turns (a flute is agile), and ' +
            'long notes in its middle and top octaves (its lowest notes are soft). One note at a time.'},
    {'name': 'panFlute', 'group': 'Woodwinds and reeds', 'low': 'G3', 'high': 'G6', 'held': true, 'notes': 1, 'breath': 12,
        'about': 'a breathy pan flute - Andean and new age melodies',
        'played': 'with a breath across its pipes - slow, simple melodies of long notes, steps and small leaps, and a rest after ' +
            'each phrase. One note at a time.'},
    {'name': 'whistle', 'group': 'Woodwinds and reeds', 'low': 'C4', 'high': 'D7', 'held': true, 'notes': 1, 'breath': 12,
        'about': 'a tin whistle - bright, pure Celtic and folk melodies',
        'played': 'with a breath - lively folk tunes of quick notes, by step and in turns, and a breath between phrases. One ' +
            'note at a time.'},
    {'name': 'clarinet', 'group': 'Woodwinds and reeds', 'low': 'D3', 'high': 'G6', 'held': true, 'notes': 1, 'breath': 12,
        'about': 'a clarinet - a woody, agile voice for jazz, klezmer, and classical melodies',
        'played': 'with a breath - smooth, agile lines with wide leaps, runs and arpeggios, and a rest every two to four ' +
            'bars. One note at a time.'},
    {'name': 'oboe', 'group': 'Woodwinds and reeds', 'low': 'A3', 'high': 'G6', 'held': true, 'notes': 1, 'breath': 12,
        'about': 'an oboe - a nasal, plaintive classical melody voice',
        'played': 'with a breath - slow, singing melodies of long notes, few fast runs, and phrases that end in a rest. One note ' +
            'at a time.'},
    {'name': 'bassoon', 'group': 'Woodwinds and reeds', 'low': 'A1', 'high': 'E5', 'held': true, 'notes': 1, 'breath': 12,
        'about': 'a bassoon - a reedy, characterful low voice for bass lines and droll melodies',
        'played': 'with a breath - bass lines, and droll, bouncing melodies of short notes, leaps, and rests. One note at a ' +
            'time.'},
    {'name': 'harmonica', 'group': 'Woodwinds and reeds', 'low': 'C3', 'high': 'C7', 'held': true, 'notes': 3, 'breath': 12,
        'about': 'a harmonica - wailing blues, folk, and country melodies and fills',
        'played': 'with a breath, blown and drawn - a harmonica is in one key, so its notes are the song\'s scale (a ' +
            'blues\'s flat third and flat seventh are its bent notes, held and wailed); phrases of a bar or two that answer ' +
            'the band, each ending in a held note (its vibrato swells on it) and a rest; short riffs that repeat; and a ' +
            'train rhythm\'s chug - chords of two or three neighboring notes, short and steady. Mostly from C4 to C6.'},
    {'name': 'choir', 'group': 'Voices', 'low': 'E2', 'high': 'C6', 'held': true,
        'about': 'a choir singing "aah" - held chords and wordless melodies'},
    {'name': 'marimba', 'group': 'Mallets and bells', 'low': 'C2', 'high': 'C7', 'held': false,
        'about': 'a woody marimba - bubbling patterns and Latin and African melodies'},
    {'name': 'xylophone', 'group': 'Mallets and bells', 'low': 'F3', 'high': 'C8', 'held': false,
        'about': 'a dry, bright xylophone - quick, playful melodies'},
    {'name': 'vibraphone', 'group': 'Mallets and bells', 'low': 'F3', 'high': 'F6', 'held': false,
        'about': 'a ringing vibraphone - cool jazz chords and melodies'},
    {'name': 'glockenspiel', 'group': 'Mallets and bells', 'low': 'G5', 'high': 'C8', 'held': false,
        'about': 'a sparkling glockenspiel - high melody doubling and twinkling figures'},
    {'name': 'bell', 'group': 'Mallets and bells', 'low': 'C4', 'high': 'F5', 'held': false,
        'about': 'a chiming bell - slow, ringing notes'},
    {'name': 'steelDrum', 'group': 'Mallets and bells', 'low': 'C3', 'high': 'E6', 'held': false,
        'about': 'a Caribbean steel pan - calypso and soca melodies'},
    {'name': 'kalimba', 'group': 'Mallets and bells', 'low': 'C3', 'high': 'E6', 'held': false,
        'about': 'a plucked thumb piano - gentle, interlocking African patterns'},
    {'name': 'timpani', 'group': 'Mallets and bells', 'low': 'C2', 'high': 'C4', 'held': false,
        'about': 'orchestral kettle drums - tuned low hits and rolls on the chord\'s root and fifth'},
    {'name': 'synthLead', 'group': 'Synthesizers', 'low': 'C3', 'high': 'C7', 'held': true,
        'about': 'a bright sawtooth synthesizer lead - melodies and riffs'},
    {'name': 'synthSquare', 'group': 'Synthesizers', 'low': 'C2', 'high': 'C7', 'held': true,
        'about': 'a hollow square-wave synthesizer - chiptune melodies, arpeggios, and bass'},
    {'name': 'synthSine', 'group': 'Synthesizers', 'low': 'C3', 'high': 'C7', 'held': true,
        'about': 'a pure, whistling sine lead - G-funk and lo-fi melodies'},
    {'name': 'superSaw', 'group': 'Synthesizers', 'low': 'C2', 'high': 'C7', 'held': true,
        'about': 'a huge stack of detuned sawtooths - trance and EDM chords and leads'},
    {'name': 'synthPluck', 'group': 'Synthesizers', 'low': 'C2', 'high': 'C7', 'held': false,
        'about': 'a short, plucked synthesizer - arpeggios and syncopated chord stabs'},
    {'name': 'synthPad', 'group': 'Synthesizers', 'low': 'C2', 'high': 'C6', 'held': true,
        'about': 'a soft, slow synthesizer pad - held background chords'},
    {'name': 'synthStrings', 'group': 'Synthesizers', 'low': 'C2', 'high': 'C7', 'held': true,
        'about': 'a lush synthesizer string ensemble - disco, synth-pop, and new wave chords'},
    {'name': 'synthBrass', 'group': 'Synthesizers', 'low': 'C2', 'high': 'C6', 'held': true,
        'about': 'a punchy synthesizer brass - 1980s stabs and fanfare riffs'}
];


/**
 * The experimental instruments - played by the synthesizer (see lib/synth.js), in the sound check, and by the
 * calibration tools (measure/render/), but not a song's: they aren't in the song model, or in what an AI model is told
 * of the instruments. Each is an instrument as the instruments are.
 */
export const instrumentsExperimental = [
    {'name': 'glockenspielModel', 'group': 'Mallets and bells', 'low': 'G5', 'high': 'C8', 'held': false,
        'about': "an experimental glockenspiel, modeled from its bars' physics rather than recorded - as the glockenspiel"},
    {'name': 'celestaModel', 'group': 'Keyboards', 'low': 'C3', 'high': 'C8', 'held': false,
        'about': "an experimental celesta, modeled from its bars' and resonators' physics rather than recorded - as the celesta"},
    {'name': 'electricGuitarModel', 'group': 'Guitars and plucked strings', 'low': 'E2', 'high': 'C#6', 'held': false,
        'about': "an experimental electric guitar, a solid body's, modeled from its parts rather than recorded - as the electric guitar"}
];


/** The instruments, by name */
export const instrumentsByName = Object.fromEntries(
    [...instruments, ...instrumentsExperimental].map((instrument) => [instrument.name, instrument])
);


/** The group of the instruments whose chords are strummed - a chord's notes start one after another */
export const instrumentsStrummed = 'Guitars and plucked strings';


/** The group of the basses - they're in the middle of the stereo mix */
export const instrumentsBass = 'Basses';


/** The drums, by name - each drum's synthesizer "sound", its "volume", and what it is "about" */
export const drums = {
    'kick': {'sound': 'drumKick', 'volume': 0.75, 'about': 'kick'},
    'kick808': {'sound': 'drumKick808', 'volume': 0.8, 'about': 'the long, deep kick of an 808 drum machine'},
    'snare': {'sound': 'drumSnare', 'volume': 0.8, 'about': 'snare'},
    'brushSnare': {'sound': 'drumBrush', 'volume': 0.8, 'about': 'a soft snare played with brushes'},
    'hihat': {'sound': 'drumHihat', 'volume': 0.5, 'about': 'closed hi-hat'},
    'openHihat': {'sound': 'drumOpenhat', 'volume': 0.5, 'about': 'open hi-hat'},
    'lowTom': {'sound': 'drumTomLow', 'volume': 0.8, 'about': 'low tom'},
    'midTom': {'sound': 'drumTomMid', 'volume': 0.8, 'about': 'mid tom'},
    'highTom': {'sound': 'drumTomHigh', 'volume': 0.8, 'about': 'high tom'},
    'clap': {'sound': 'drumClap', 'volume': 0.75, 'about': 'clap'},
    'crash': {'sound': 'drumCrash', 'volume': 0.6, 'about': 'crash cymbal'},
    'ride': {'sound': 'drumRide', 'volume': 0.6, 'about': 'ride cymbal'},
    'rideBell': {'sound': 'drumRideBell', 'volume': 0.7, 'about': 'the bell of the ride cymbal'},
    'rim': {'sound': 'drumRim', 'volume': 0.8, 'about': 'rim click'},
    'shaker': {'sound': 'drumShaker', 'volume': 1, 'about': 'shaker'},
    'tambourine': {'sound': 'drumTambourine', 'volume': 0.8, 'about': 'tambourine'},
    'cowbell': {'sound': 'drumCowbell', 'volume': 1, 'about': 'cowbell'},
    'claves': {'sound': 'drumClave', 'volume': 0.8, 'about': 'claves'},
    'woodblock': {'sound': 'drumWoodblock', 'volume': 0.8, 'about': 'woodblock'},
    'highConga': {'sound': 'drumCongaHigh', 'volume': 0.75, 'about': 'high conga'},
    'lowConga': {'sound': 'drumCongaLow', 'volume': 0.75, 'about': 'low conga'},
    'highBongo': {'sound': 'drumBongoHigh', 'volume': 0.75, 'about': 'high bongo'},
    'lowBongo': {'sound': 'drumBongoLow', 'volume': 0.75, 'about': 'low bongo'},
    'timbale': {'sound': 'drumTimbale', 'volume': 0.8, 'about': 'timbale'},
    'guiro': {'sound': 'drumGuiro', 'volume': 0.8, 'about': 'guiro scrape'},
    'triangle': {'sound': 'drumTriangle', 'volume': 0.9, 'about': 'triangle'}
};


/** The drum sounds that keep time - a drummer plays them louder on the beat than between the beats */
export const drumsTime = new Set(['hihat', 'ride', 'shaker', 'tambourine']);


/**
 * The pitch classes - the note names of an octave, with sharps and flats. The last four are the other names of "B",
 * "E", "F", and "C" - a key that has many flats or sharps spells them so (e.g. the "Cb" of "Abm").
 */
export const pitchClasses = [
    'C', 'C#', 'Db', 'D', 'D#', 'Eb', 'E', 'F', 'F#', 'Gb', 'G', 'G#', 'Ab', 'A', 'A#', 'Bb', 'B', 'Cb', 'Fb', 'E#', 'B#'
];


/** The pitch classes' semitones above "C" */
export const pitchClassSemitones = {
    'C': 0, 'C#': 1, 'Db': 1, 'D': 2, 'D#': 3, 'Eb': 3, 'E': 4, 'F': 5, 'F#': 6, 'Gb': 6, 'G': 7, 'G#': 8, 'Ab': 8, 'A': 9,
    'A#': 10, 'Bb': 10, 'B': 11, 'Cb': 11, 'Fb': 4, 'E#': 5, 'B#': 0
};


// The octaves that a pitch class's pitch is above its octave's - "Cb4" is the note below "C4", and "B#3" is "C4"
const pitchClassOctaves = {'Cb': -1, 'B#': 1};


// The number of pitch classes that a MIDI note number is named with - never "Cb", "Fb", "E#", or "B#"
const pitchClassesNamed = 17;


/** The pitches - each pitch class in each octave, from 0 to 8 (e.g. "C4" is middle C) */
export const pitches = [];


/** The pitches' MIDI note numbers, by pitch (e.g. "C4" is 60) */
export const pitchNumbers = {};


/** The pitch of each MIDI note number - the one that's named with a sharp, if there are two */
export const pitchNames = {};


for (let octave = 0; octave <= 8; octave++) {
    for (const [ixPitchClass, pitchClass] of pitchClasses.entries()) {
        const pitch = `${pitchClass}${octave}`;
        const noteNumber = 12 * (octave + 1 + (pitchClassOctaves[pitchClass] ?? 0)) + pitchClassSemitones[pitchClass];
        pitches.push(pitch);
        pitchNumbers[pitch] = noteNumber;
        if (ixPitchClass < pitchClassesNamed && !(noteNumber in pitchNames)) {
            pitchNames[noteNumber] = pitch;
        }
    }
}


/**
 * The chord qualities - each's "symbol" (e.g. "m7" - a chord's symbol in Song Markdown), and its "intervals", the
 * semitones of the chord's notes above its root. They're the song model's "ChordQuality" enumeration's values.
 */
export const chordQualities = {
    'major': {'symbol': '', 'intervals': [0, 4, 7]},
    'minor': {'symbol': 'm', 'intervals': [0, 3, 7]},
    'dominant7': {'symbol': '7', 'intervals': [0, 4, 7, 10]},
    'major7': {'symbol': 'maj7', 'intervals': [0, 4, 7, 11]},
    'minor7': {'symbol': 'm7', 'intervals': [0, 3, 7, 10]},
    'halfDiminished7': {'symbol': 'm7b5', 'intervals': [0, 3, 6, 10]},
    'diminished': {'symbol': 'dim', 'intervals': [0, 3, 6]},
    'diminished7': {'symbol': 'dim7', 'intervals': [0, 3, 6, 9]},
    'augmented': {'symbol': 'aug', 'intervals': [0, 4, 8]},
    'sus2': {'symbol': 'sus2', 'intervals': [0, 2, 7]},
    'sus4': {'symbol': 'sus4', 'intervals': [0, 5, 7]},
    'power': {'symbol': '5', 'intervals': [0, 7]},
    'major6': {'symbol': '6', 'intervals': [0, 4, 7, 9]},
    'minor6': {'symbol': 'm6', 'intervals': [0, 3, 7, 9]},
    'dominant9': {'symbol': '9', 'intervals': [0, 4, 7, 10, 2]},
    'major9': {'symbol': 'maj9', 'intervals': [0, 4, 7, 11, 2]},
    'minor9': {'symbol': 'm9', 'intervals': [0, 3, 7, 10, 2]},
    'add9': {'symbol': 'add9', 'intervals': [0, 4, 7, 2]}
};


/** The levels - how loud a section of each level is played */
export const levels = {'soft': 0.6, 'medium': 0.8, 'loud': 1};
