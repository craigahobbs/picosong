// Licensed under the MIT License
// https://github.com/craigahobbs/picosong/blob/main/LICENSE

/**
 * @module lib/instruments/ukulele
 * @ignore
 */

import {guitar} from './guitar.js';
import {pluckedInstrument} from './plucked.js';


/**
 * The ukulele - the guitar's strings, shorter (they fade faster), and a little brighter
 *
 * @type {module:lib/instruments/index~Instrument}
 */
export const ukulele = pluckedInstrument({...guitar.settings, 'tilt': 3, 'decay': 2}, guitar.data);
