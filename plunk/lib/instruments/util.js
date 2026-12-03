// Licensed under the MIT License
// https://github.com/craigahobbs/plunk/blob/main/LICENSE

/** @module lib/instruments/util */


// The dynamics - a note's volume chooses its dynamic (its tone - a louder note is brighter, and it's struck or plucked
// harder): pp (0), mf (1), or ff (2), or between them. A song's volumes are its mix, so the typical volume of an
// instrument's notes ("volumeMf") plays mf, and each doubling of the volume is a dynamic louder.
const volumeMf = 0.4;
const dynamicMin = 0.3;
const dynamicSteps = 4;


/**
 * A note's longest time, in seconds
 *
 * @type {number}
 */
export const noteSecondsMax = 8;


/**
 * The level below its peak that a note that fades ends at (dB)
 *
 * @type {number}
 */
export const noteEndLevel = -60;


/**
 * The time that a note's end fades over, in seconds
 *
 * @type {number}
 */
export const noteEndFade = 0.2;


/**
 * The longest time of a drum's hit, in seconds
 *
 * @type {number}
 */
export const hitSecondsMax = 2;


/**
 * Get a note's dynamic for its volume - from 0 (pp) through 1 (mf) to 2 (ff), in steps (so that a song has few
 * different dynamics of a note to synthesize)
 *
 * @param {number} volume - The note's volume, from 0 to 1
 * @returns {number} The dynamic
 */
export function noteDynamic(volume) {
    const position = 1 + Math.log2(Math.max(volume, 1e-3) / volumeMf);
    const clamped = Math.min(Math.max(position, dynamicMin), 2);
    return Math.round(clamped * dynamicSteps) / dynamicSteps;
}


/**
 * Get a drum hit's dynamic for its volume - 0 (soft), 1 (medium), or 2 (hard). A drum's hits are its recordings' - a
 * louder hit is another hit, as a sampled drum kit's is.
 *
 * @param {number} volume - The hit's volume, from 0 to 1
 * @returns {number} The dynamic
 */
export function hitDynamic(volume) {
    return Math.round(noteDynamic(volume));
}
