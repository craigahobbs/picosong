// Licensed under the MIT License
// https://github.com/craigahobbs/plunk/blob/main/LICENSE

/** @module lib/instruments/index */

import {hitSecondsMax} from './util.js';


/**
 * An instrument - what synthesizes a note's samples. Every instrument's module (lib/instruments/) exports one, however
 * its notes are made: from measurements of a real instrument's notes - a plucked or a struck string's (see
 * [pluckedInstrument]{@link module:lib/instruments/plucked.pluckedInstrument}), a held note's (see
 * [heldInstrument]{@link module:lib/instruments/held.heldInstrument}), or a mallet's or a drum's hit (see
 * [struckInstrument]{@link module:lib/instruments/hits.struckInstrument} and
 * [drumKit]{@link module:lib/instruments/hits.drumKit}) - or computed, in code (the organ, the electric piano).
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
 * @property {function} samples - Synthesize a note: "samples(note, dynamic, sampleRate, options)" returns its samples (a
 *     Float32Array). The note is a MIDI note number (a drum kit's is a drum's name), and its options' "seconds" are the
 *     most of it that are synthesized - by default, all of it (eight seconds of a held note). A note that's released
 *     sooner needs only its start.
 */


// The instruments' modules - an instrument's module is tens of kilobytes (its measurements), and a song plays a few
// instruments, so a module is imported when its instrument is first loaded (see instrumentsLoad), and never before
const instrumentModules = {
    'accordion': () => import('./accordion.js'),
    'banjo': () => import('./banjo.js'),
    'bass': () => import('./bass.js'),
    'bassoon': () => import('./bassoon.js'),
    'bell': () => import('./bell.js'),
    'brass': () => import('./brass.js'),
    'cello': () => import('./cello.js'),
    'choir': () => import('./choir.js'),
    'clarinet': () => import('./clarinet.js'),
    'drums': () => import('./drums.js'),
    'electricBass': () => import('./electricBass.js'),
    'electricGuitar': () => import('./electricGuitar.js'),
    'electricPiano': () => import('./electricPiano.js'),
    'flute': () => import('./flute.js'),
    'frenchHorn': () => import('./frenchHorn.js'),
    'glockenspiel': () => import('./glockenspiel.js'),
    'guitar': () => import('./guitar.js'),
    'harmonica': () => import('./harmonica.js'),
    'harp': () => import('./harp.js'),
    'harpsichord': () => import('./harpsichord.js'),
    'kalimba': () => import('./kalimba.js'),
    'marimba': () => import('./marimba.js'),
    'musicBox': () => import('./musicBox.js'),
    'mutedTrumpet': () => import('./mutedTrumpet.js'),
    'oboe': () => import('./oboe.js'),
    'organ': () => import('./organ.js'),
    'piano': () => import('./piano.js'),
    'pipeOrgan': () => import('./pipeOrgan.js'),
    'pizzicato': () => import('./pizzicato.js'),
    'saxophone': () => import('./saxophone.js'),
    'sitar': () => import('./sitar.js'),
    'steelDrum': () => import('./steelDrum.js'),
    'strings': () => import('./strings.js'),
    'timpani': () => import('./timpani.js'),
    'trombone': () => import('./trombone.js'),
    'trumpet': () => import('./trumpet.js'),
    'tuba': () => import('./tuba.js'),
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
        instrumentPromises[name] ??= (async () => {
            instrumentsLoaded[name] = (await instrumentModules[name]())[name];
        })();
        return instrumentPromises[name];
    }));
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
