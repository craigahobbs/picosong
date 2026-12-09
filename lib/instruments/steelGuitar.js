// Licensed under the MIT License
// https://github.com/craigahobbs/picosong/blob/main/LICENSE

/**
 * @module lib/instruments/steelGuitar
 * @ignore
 */

import {electricGuitar} from './electricGuitar.js';
import {pluckedInstrument} from './plucked.js';


/**
 * The steel guitar - the electric guitar's strings under a bar (no free steel guitar is recorded): its notes fade half as
 * fast, and they're darker - a steel guitar's tone is round. Its slide into a note, and its vibrato, are the synthesizer's.
 *
 * @type {module:lib/instruments/index~Instrument}
 */
export const steelGuitar = pluckedInstrument({...electricGuitar.settings, 'tilt': -3, 'decay': 0.5}, electricGuitar.data);
