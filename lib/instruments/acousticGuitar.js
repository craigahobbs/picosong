// Licensed under the MIT License
// https://github.com/craigahobbs/picosong/blob/main/LICENSE

/**
 * @module lib/instruments/acousticGuitar
 * @ignore
 */

import {guitar} from './guitar.js';
import {pluckedInstrument} from './plucked.js';


/**
 * The acoustic (steel-string) guitar - the guitar's notes, brighter
 *
 * @type {module:lib/instruments/index~Instrument}
 */
export const acousticGuitar = pluckedInstrument({...guitar.settings, 'tilt': 4}, guitar.data);
