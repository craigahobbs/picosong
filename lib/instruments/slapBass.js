// Licensed under the MIT License
// https://github.com/craigahobbs/picosong/blob/main/LICENSE

/**
 * @module lib/instruments/slapBass
 * @ignore
 */

import {bass} from './bass.js';
import {pluckedInstrument} from './plucked.js';


/**
 * The slap bass - the electric bass's strings with its tone open, and brighter still, fading faster (no free slapped bass
 * is recorded)
 *
 * @type {module:lib/instruments/index~Instrument}
 */
export const slapBass = pluckedInstrument({...bass.settings, 'tilt': 4, 'decay': 1.5}, bass.data);
