// Licensed under the MIT License
// https://github.com/craigahobbs/picosong/blob/main/LICENSE

/**
 * @module lib/instruments/brass
 * @ignore
 */

import {heldInstrument} from './held.js';
import {trombone} from './trombone.js';
import {trumpet} from './trumpet.js';


// The brass section's data - its trombones' notes below Bb3, and its trumpets' from Bb3 to Eb6
const brassTrumpets = 58;
const brassHigh = 87;
function brassData(trombones, trumpets) {
    return {
        'low': trombones.low,
        'notes': Array.from({'length': brassHigh - trombones.low + 1}, (unused, ix) => {
            const noteNumber = trombones.low + ix;
            const data = noteNumber < brassTrumpets ? trombones : trumpets;
            return data.notes[noteNumber - data.low];
        })
    };
}


/**
 * The brass section - three players of each note: the trombones' below Bb3, and the trumpets' from Bb3
 *
 * @type {module:lib/instruments/index~Instrument}
 */
export const brass = heldInstrument({
    'attacks': [0.07, 0.04, 0.025], 'ratio': 1,
    'vibrato': {'rate': 5, 'depth': 4, 'delay': 0.4, 'fade': 0.5, 'pulse': [0.3, 0.5], 'resonance': 1},
    'section': {
        'singers': [
            {'detune': -5, 'delay': 0, 'rate': 0.96, 'phase': 0},
            {'detune': 4, 'delay': 0.015, 'rate': 1.05, 'phase': 0.4},
            {'detune': 8, 'delay': 0.008, 'rate': 1, 'phase': 0.75}
        ],
        'color': 1.5
    }
}, brassData(trombone.data, trumpet.data));
