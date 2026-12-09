// Licensed under the MIT License
// https://github.com/craigahobbs/picosong/blob/main/LICENSE

/**
 * @module lib/instruments/mandolin
 * @ignore
 */

import {guitar} from './guitar.js';
import {pluckedInstrument} from './plucked.js';


/**
 * The mandolin - the guitar's strings, shorter (they fade faster), brighter, and in pairs - each note's two sounds are
 * detuned from each other
 *
 * @type {module:lib/instruments/index~Instrument}
 */
export const mandolin = pluckedInstrument({...guitar.settings, 'detune': 4, 'detuneRange': 0, 'tilt': 7, 'decay': 2.5}, guitar.data);
