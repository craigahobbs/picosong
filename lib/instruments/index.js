// Licensed under the MIT License
// https://github.com/craigahobbs/picosong/blob/main/LICENSE

/** @module lib/instruments/index */

import {hitSecondsMax} from './util.js';


/**
 * An instrument - what synthesizes a note's samples. A song's instrument that isn't oscillators has a module of its name
 * (lib/instruments/<name>.js) that exports its instrument, however its notes are made:
 *
 * - from measurements of a real instrument's notes - a plucked or a struck string's (see
 *   [pluckedInstrument]{@link module:lib/instruments/plucked.pluckedInstrument}), a held note's (see
 *   [heldInstrument]{@link module:lib/instruments/held.heldInstrument}), or a mallet's or a drum's hit (see
 *   [struckInstrument]{@link module:lib/instruments/hits.struckInstrument} and
 *   [drumKit]{@link module:lib/instruments/hits.drumKit})
 * - from another instrument's - its data with its own settings (a mandolin is a guitar's shorter, brighter strings, in
 *   pairs), or its notes (a string section is its cellos', its violas', and its violins')
 * - computed, in code (the organ, the electric piano)
 *
 * What an instrument sounds like is its module's, all of it - a note has no options but how much of it is synthesized,
 * and, for a string instrument, the string it's played on (its voicing's).
 * How it's played (its envelope, its gain, its vibrato, its place) is the synthesizer's, and what a songwriter knows of
 * it (its range, its group) is the song model's (lib/music.js) - each by the instrument's name.
 *
 * @typedef {Object} Instrument
 * @property {?Object} settings - The instrument's settings - what's its own of its kind (null if it has none)
 * @property {?(Object|Array)} data - The data that the instrument's notes are synthesized from - a real instrument's
 *     measurements, mostly (null if it has none)
 * @property {boolean} held - If true, the instrument's notes are held for as long as they're played - otherwise, they
 *     ring until they fade away
 * @property {function} dynamic - Get a note's dynamic for its volume (from 0 to 1) - from 0 (pp) through 1 (mf) to 2
 *     (ff). A note's dynamic is its tone (a louder note is brighter), not its loudness: its samples are as loud at any
 *     dynamic, and its volume is its envelope's.
 * @property {function} samples - Synthesize a note: "samples(note, dynamic, sampleRate, {seconds, string})" returns its
 *     samples (a Float32Array). The note is a MIDI note number (a drum kit's is a drum's name), and "seconds" are the
 *     most of it that are synthesized - by default, all of it (eight seconds of a held note). A note that's released
 *     sooner needs only its start - its start is the longer note's but for its noise, which is the note's own for its
 *     length. "string" is the string that a string instrument's note is played on (its voicing's - null, or absent, for
 *     its own default fingering of the note alone); an instrument without a voicing has none. A note's samples are the
 *     same each time.
 * @property {?function} [voicing] - A string instrument's fingering of the notes that a player starts together (a
 *     chord's - or one note): "voicing(notes, player)" returns each note's string (an index - the instrument's own), in
 *     the notes' order. Which string a note is played on is the player's choice, within what the instrument allows: the
 *     voicing is the instrument's default fingering, and a player definition ("player" - null for none) may supply or
 *     override it (its "strings" - each note's string, or null for the instrument's choice). The synthesizer passes
 *     each note's string to "samples", and a new note on a string stops the string's note before it.
 */


// The instruments' modules - an instrument's module is tens of kilobytes (its measurements), and a song plays a few
// instruments, so a module is imported when its instrument is first loaded (see instrumentsLoad), and never before
const instrumentModules = {
    'accordion': () => import('./accordion.js'),
    'acousticGuitar': () => import('./acousticGuitar.js'),
    'banjo': () => import('./banjo.js'),
    'bass': () => import('./bass.js'),
    'bassoon': () => import('./bassoon.js'),
    'bell': () => import('./bell.js'),
    'brass': () => import('./brass.js'),
    'celesta': () => import('./celesta.js'),
    'celestaModel': () => import('./celestaModel.js'),
    'cello': () => import('./cello.js'),
    'choir': () => import('./choir.js'),
    'clarinet': () => import('./clarinet.js'),
    'drums': () => import('./drums.js'),
    'electricGuitar': () => import('./electricGuitar.js'),
    'electricGuitarModel': () => import('./electricGuitarModel.js'),
    'electricPiano': () => import('./electricPiano.js'),
    'flute': () => import('./flute.js'),
    'frenchHorn': () => import('./frenchHorn.js'),
    'glockenspiel': () => import('./glockenspiel.js'),
    'glockenspielModel': () => import('./glockenspielModel.js'),
    'guitar': () => import('./guitar.js'),
    'harmonica': () => import('./harmonica.js'),
    'harp': () => import('./harp.js'),
    'harpsichord': () => import('./harpsichord.js'),
    'honkyTonkPiano': () => import('./honkyTonkPiano.js'),
    'kalimba': () => import('./kalimba.js'),
    'mandolin': () => import('./mandolin.js'),
    'marimba': () => import('./marimba.js'),
    'musicBox': () => import('./musicBox.js'),
    'mutedGuitar': () => import('./mutedGuitar.js'),
    'mutedTrumpet': () => import('./mutedTrumpet.js'),
    'oboe': () => import('./oboe.js'),
    'organ': () => import('./organ.js'),
    'panFlute': () => import('./panFlute.js'),
    'piano': () => import('./piano.js'),
    'pipeOrgan': () => import('./pipeOrgan.js'),
    'pizzicato': () => import('./pizzicato.js'),
    'saxophone': () => import('./saxophone.js'),
    'sitar': () => import('./sitar.js'),
    'slapBass': () => import('./slapBass.js'),
    'steelDrum': () => import('./steelDrum.js'),
    'steelGuitar': () => import('./steelGuitar.js'),
    'strings': () => import('./strings.js'),
    'timpani': () => import('./timpani.js'),
    'trombone': () => import('./trombone.js'),
    'trumpet': () => import('./trumpet.js'),
    'tuba': () => import('./tuba.js'),
    'ukulele': () => import('./ukulele.js'),
    'uprightBass': () => import('./uprightBass.js'),
    'vibraphone': () => import('./vibraphone.js'),
    'violin': () => import('./violin.js'),
    'whistle': () => import('./whistle.js'),
    'xylophone': () => import('./xylophone.js')
};


/**
 * The instruments' names - each is its module's (lib/instruments/<name>.js), and the drum kit's is "drums"
 *
 * @type {string[]}
 */
export const instrumentNames = Object.keys(instrumentModules);


/**
 * The longest time of a drum's hit, in seconds
 *
 * @type {number}
 */
export const instrumentHitSeconds = hitSecondsMax;


// The instruments that are loaded, by name, and the promises of those that were asked for
const instrumentsLoaded = {};
const instrumentPromises = {};


/**
 * Load instruments - an instrument's module is imported when it's first loaded. A note of an instrument that isn't
 * loaded can't be synthesized.
 *
 * @async
 * @param {?string[]} [names = null] - The instruments' names - null for all of them (see
 *     [instrumentNames]{@link module:lib/instruments/index.instrumentNames})
 */
export async function instrumentsLoad(names = null) {
    await Promise.all((names ?? instrumentNames).map((name) => {
        // A module that couldn't be imported (a network's error) is imported again when its instrument is next loaded
        instrumentPromises[name] ??= (async () => {
            // an instrument that was set as its module was imported is the one that was set
            const module = await instrumentModules[name]();
            instrumentsLoaded[name] ??= module[name];
        })().catch((error) => {
            delete instrumentPromises[name];
            throw error;
        });
        return instrumentPromises[name];
    }));
}


// Set an instrument - it's loaded, in place of its module's. Not the library's API: it's the voicing page's (see
// static/app/voicing.js), which voices an experimental instrument as it's heard. A synthesizer keeps the notes that it
// has synthesized - a new one has the instrument's new notes.
export function instrumentSet(name, instrument) {
    instrumentsLoaded[name] = instrument;
    instrumentPromises[name] = Promise.resolve();
}


/**
 * Get an instrument that's loaded
 *
 * @param {string} name - The instrument's name
 * @returns {module:lib/instruments/index~Instrument}
 * @throws {Error} The instrument isn't loaded
 */
export function instrumentGet(name) {
    const instrument = instrumentsLoaded[name] ?? null;
    if (instrument === null) {
        throw new Error(`The "${name}" instrument isn't loaded - see instrumentsLoad`);
    }
    return instrument;
}
