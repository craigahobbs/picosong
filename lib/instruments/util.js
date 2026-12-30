// Licensed under the MIT License
// https://github.com/craigahobbs/picosong/blob/main/LICENSE

/** @module lib/instruments/util */


// The dynamics - a note's volume chooses its dynamic (its tone - a louder note is brighter, and it's struck or plucked
// harder): pp (0), mf (1), or ff (2), or between them. A song's volumes are its mix, so the typical volume of an
// instrument's notes ("volumeMf") plays mf, and each doubling of the volume is a dynamic louder.
const volumeMf = 0.4;
const dynamicMin = 0.3;
const dynamicSteps = 4;


/**
 * The highest frequency that's synthesized - a partial's, a tone's, or a noise band's center - as a fraction of the
 * sample rate (below the Nyquist frequency, with room)
 *
 * @type {number}
 */
export const frequencyMax = 0.45;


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


/**
 * Get a note's frequency - equal-tempered, A4 (69) is 440 Hz
 *
 * @param {number} noteNumber - The note's MIDI number
 * @param {number} [cents = 0] - The note's tuning, in cents
 * @returns {number} The frequency (Hz)
 */
export function noteFrequency(noteNumber, cents = 0) {
    return 440 * 2 ** ((noteNumber - 69) / 12 + cents / 1200);
}


/**
 * Get the two measured dynamics around a dynamic, and how far it is between them
 *
 * @param {number} dynamic - The dynamic, from 0 (pp) through 1 (mf) to 2 (ff)
 * @returns {number[]} The lower dynamic's index (0 or 1 - the higher is the next), and the fraction from it to the higher
 */
export function dynamicBetween(dynamic) {
    const ixLow = Math.min(Math.floor(dynamic), 1);
    return [ixLow, dynamic - ixLow];
}


/**
 * Get the level of sounds together - the sum of their powers
 *
 * @param {number[]} levels - The sounds' levels (dB)
 * @returns {number}
 */
export function levelTotal(levels) {
    return 10 * Math.log10(levels.reduce((sum, level) => sum + 10 ** (level / 10), 0));
}


/**
 * Get the A-weighting of a frequency - how loud it's heard, as a gain of its amplitude (1 kHz's is 1)
 *
 * @param {number} frequency - The frequency (Hz)
 * @returns {number}
 */
export function aWeight(frequency) {
    const square = frequency * frequency;
    return 1.2589 * 12194 ** 2 * square * square /
        ((square + 20.6 ** 2) * Math.sqrt((square + 107.7 ** 2) * (square + 737.9 ** 2)) * (square + 12194 ** 2));
}


/**
 * Get a third-octave noise band's two-pole resonator - "y = x + a1 * y1 + a2 * y2" - and its output's variance for
 * uniform noise of variance 1/3 (its input's from -1 to 1)
 *
 * @param {number} center - The band's center (Hz)
 * @param {number} sampleRate - The sample rate (Hz)
 * @returns {Object} The resonator's "a1" and "a2", and its "variance"
 */
export function bandResonator(center, sampleRate) {
    const width = center * (2 ** (1 / 6) - 2 ** (-1 / 6));
    const radius = Math.exp(-Math.PI * width / sampleRate);
    const a1 = 2 * radius * Math.cos(2 * Math.PI * center / sampleRate);
    const a2 = -radius * radius;
    return {a1, a2, 'variance': (1 - a2) / ((1 + a2) * ((1 - a2) ** 2 - a1 * a1)) / 3};
}


/**
 * Fade a note's end - its last samples, linearly, to silence
 *
 * @param {Float32Array} samples - The note's samples
 * @param {number} fadeLength - The number of samples that fade
 */
export function fadeEnd(samples, fadeLength) {
    const {length} = samples;
    for (let ix = 0; ix < fadeLength; ix++) {
        samples[length - 1 - ix] *= ix / fadeLength;
    }
}
