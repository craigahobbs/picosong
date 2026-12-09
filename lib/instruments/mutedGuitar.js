// Licensed under the MIT License
// https://github.com/craigahobbs/picosong/blob/main/LICENSE

/**
 * @module lib/instruments/mutedGuitar
 * @ignore
 */

import {electricGuitar} from './electricGuitar.js';
import {pluckedInstrument} from './plucked.js';


/**
 * The muted guitar - the electric guitar, palm-muted: its notes fade fifteen times as fast, and they're darker
 *
 * @type {module:lib/instruments/index~Instrument}
 */
export const mutedGuitar = pluckedInstrument({...electricGuitar.settings, 'tilt': -4, 'decay': 15}, electricGuitar.data);
