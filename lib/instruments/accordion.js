// Licensed under the MIT License
// https://github.com/craigahobbs/picosong/blob/main/LICENSE

/**
 * @module lib/instruments/accordion
 * @ignore
 */

import {harmonica} from './harmonica.js';
import {heldInstrument} from './held.js';


/**
 * The accordion - a section of the harmonica's reeds: three to a note, musette-tuned (one in tune, one sharp, one
 * flat), so they beat
 *
 * @type {module:lib/instruments/index~Instrument}
 */
export const accordion = heldInstrument({
    'attacks': [0.06, 0.04, 0.025], 'ratio': 1,
    'vibrato': {'rate': 5, 'depth': 0, 'delay': 0, 'fade': 0.4, 'pulse': [0, 0], 'resonance': 0},
    'section': {
        'singers': [
            {'detune': 0, 'delay': 0, 'rate': 1, 'phase': 0},
            {'detune': 14, 'delay': 0.004, 'rate': 1, 'phase': 0},
            {'detune': -12, 'delay': 0.007, 'rate': 1, 'phase': 0}
        ],
        'color': 1
    }
}, harmonica.data);
