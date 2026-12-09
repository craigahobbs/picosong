// Licensed under the MIT License
// https://github.com/craigahobbs/picosong/blob/main/LICENSE

/**
 * @module lib/instruments/honkyTonkPiano
 * @ignore
 */

import {piano} from './piano.js';
import {pluckedInstrument} from './plucked.js';


/**
 * The honky-tonk piano - the piano, out of tune: each note's strings are detuned from each other, so they beat
 *
 * @type {module:lib/instruments/index~Instrument}
 */
export const honkyTonkPiano = pluckedInstrument({...piano.settings, 'detune': 14, 'detuneRange': 0}, piano.data);
