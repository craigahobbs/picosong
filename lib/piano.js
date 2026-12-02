// Licensed under the MIT License
// https://github.com/craigahobbs/plunk/blob/main/LICENSE

/** @module lib/piano */

import {pianoData} from './pianoData.js';


// The lowest note of the piano's data (A0), and its highest (C8)
const pianoLow = 21;
const pianoHigh = 108;


// The dynamics - a note's volume chooses its dynamic (its tone - a louder note is brighter, and its hammer knocks
// harder): pp (0), mf (1), or ff (2), or between them. A song's volumes are its mix, so the typical volume of a piano's
// notes ("pianoVolumeMf") plays mf, and each doubling of the volume is a dynamic louder.
const pianoVolumeMf = 0.4;
const pianoPositionMin = 0.3;
const pianoPositionSteps = 4;


// A note's longest time (seconds), the level below its peak that it ends at (dB), and the time that its end fades over
// (seconds)
const pianoSecondsMax = 8;
const pianoEndLevel = -60;
const pianoEndFade = 0.2;


// The hammer's knock - its longest time (seconds), its attack (seconds), and its third-octave bands' centers (Hz)
const knockSeconds = 0.4;
const knockAttack = 0.001;
const knockBands = Array.from({'length': 25}, (unused, ix) => 50 * 2 ** (ix / 3));


// The detune of a note's strings (cents) - the least, and the most more than it (each note's is its own)
const stringsDetune = 0.4;
const stringsDetuneRange = 0.8;


// The level of the mf middle C's strongest partial (dB) - a note's samples are relative to it
const pianoReference = pianoData.reference;


/**
 * Get a note's dynamic for its volume - from 0 (pp) through 1 (mf) to 2 (ff), in steps (so that a song has few
 * different dynamics of a note to synthesize)
 *
 * @param {number} volume - The note's volume, from 0 to 1
 * @returns {number} The dynamic
 */
export function pianoDynamic(volume) {
    const position = 1 + Math.log2(Math.max(volume, 1e-3) / pianoVolumeMf);
    const clamped = Math.min(Math.max(position, pianoPositionMin), 2);
    return Math.round(clamped * pianoPositionSteps) / pianoPositionSteps;
}


// A note's partials at a dynamic - for each partial, [its number, its level (dB), its first fade (dB per second), its knee
// (seconds), its second fade], between the note's tables of the two dynamics around it (in dB, by partial number). A
// partial that one of the two hasn't is 20 dB quieter in it.
function notePartials(noteData, dynamic) {
    const [, , mf, ff, ppLevels] = noteData;
    const byNumber = (flat, width) => {
        const map = new Map();
        for (let ix = 0; ix < flat.length; ix += width) {
            map.set(flat[ix], flat.slice(ix, ix + width));
        }
        return map;
    };
    const mfMap = byNumber(mf, 5);
    const ffMap = byNumber(ff, 5);

    // The pp partials fade as the mf partials do - or as the ff partials, if mf has none
    const ppMap = new Map();
    for (const [partialNumber, level] of byNumber(ppLevels, 2).values()) {
        const fades = mfMap.get(partialNumber) ?? ffMap.get(partialNumber);
        ppMap.set(partialNumber, [partialNumber, level, fades[2], fades[3], fades[4]]);
    }

    // The two dynamics around the note's, and how far it is between them
    const [lowMap, highMap] = dynamic < 1 ? [ppMap, mfMap] : [mfMap, ffMap];
    const fraction = dynamic < 1 ? dynamic : dynamic - 1;
    const partials = [];
    for (const partialNumber of new Set([...lowMap.keys(), ...highMap.keys()])) {
        const high = highMap.get(partialNumber) ?? null;
        const low = lowMap.get(partialNumber) ?? [partialNumber, high[1] - 20, high[2], high[3], high[4]];
        const highOrLow = high ?? [partialNumber, low[1] - 20, low[2], low[3], low[4]];
        partials.push(low.map((value, ix) => value + (highOrLow[ix] - value) * fraction));
    }
    return partials;
}


// The total power of a dynamic's partials, at their start
function partialsPower(partials) {
    let power = 0;
    for (const [, level] of partials) {
        power += 10 ** (level / 10);
    }
    return power;
}


/**
 * Synthesize a piano note - the samples of the note, struck, that ring until it fades away (a note that's released is
 * damped by its envelope). The note is synthesized from measurements of a real piano's notes (see lib/pianoData.js):
 *
 * - its partials - each at its frequency, which is stretched by the string's stiffness (its inharmonicity), and each the
 *   sum of two fading sinusoids, the strings' prompt sound and their aftersound (a piano's note fades fast, and then
 *   slowly), which are a little detuned, as a note's strings are, so that they beat
 * - its hammer's knock - noise in third-octave bands, which the soundboard rings with briefly
 *
 * A louder dynamic is brighter, and its hammer knocks harder - but a note's samples are as loud at any dynamic (the
 * note's volume is its envelope's), so its volume is the song's mix.
 *
 * @param {number} noteNumber - The MIDI note number (the piano's notes are 21 to 108 - one outside is the nearest's,
 *     transposed)
 * @param {number} dynamic - The note's dynamic, from 0 (pp) through 1 (mf) to 2 (ff) - see
 *     [pianoDynamic]{@link module:lib/piano.pianoDynamic}
 * @param {number} sampleRate - The sample rate (Hz)
 * @param {Object} [options = {}] - The options
 * @param {?number} [options.detune = null] - The detune of the note's strings from each other (cents) - null for a tuned
 *     piano's (each note's own, a cent or so)
 * @param {?number} [options.seconds = null] - The most seconds of the note that are synthesized - null for all of it,
 *     until it fades away. A note that's released sooner needs only its start.
 * @returns {Float32Array} The samples - as many as the note's, or as the seconds', whichever is fewer
 */
export function pianoSamples(noteNumber, dynamic, sampleRate, {detune = null, seconds = null} = {}) {
    const dataNote = Math.min(Math.max(noteNumber, pianoLow), pianoHigh);
    const noteData = pianoData.notes[dataNote - pianoLow];
    const [cents, inharmonicity] = noteData;
    const partials = notePartials(noteData, dynamic);

    // The note is as loud as its mf note - its partials and its knock are scaled together
    const mfPartials = notePartials(noteData, 1);
    const scale = Math.sqrt(partialsPower(mfPartials) / partialsPower(partials)) * 10 ** (-pianoReference / 20);

    // The note's length - until its slowest partial fades to its end level, or its longest
    const frequency = 440 * 2 ** ((noteNumber - 69) / 12 + cents / 1200);
    let peakLevel = -Infinity;
    for (const [, level] of partials) {
        peakLevel = Math.max(peakLevel, level);
    }
    let noteSeconds = knockSeconds;
    for (const [, level, , knee, fade] of partials) {
        const toEnd = level - (peakLevel + pianoEndLevel);
        if (toEnd > 0) {
            noteSeconds = Math.max(noteSeconds, knee + toEnd / Math.max(-fade, 0.5));
        }
    }
    noteSeconds = Math.min(noteSeconds, pianoSecondsMax, seconds ?? pianoSecondsMax);
    const length = Math.ceil(noteSeconds * sampleRate);
    const samples = new Float32Array(length);

    // The partials
    const nyquist = 0.45 * sampleRate;
    const stringsCents = detune ?? stringsDetune + stringsDetuneRange * ((noteNumber * 0.618034) % 1);
    const endLevel = 10 ** ((peakLevel + pianoEndLevel) / 20);
    for (const [partialNumber, level, fadeFirst, knee, fadeSecond] of partials) {
        const partialFrequency = partialNumber * frequency * Math.sqrt(1 + inharmonicity * partialNumber * partialNumber);
        if (partialFrequency >= nyquist) {
            continue;
        }

        // The prompt sound and the aftersound - the aftersound is the second fade's line at the note's start
        const first = Math.min(fadeFirst, -0.5);
        const second = Math.min(fadeSecond, -0.3);
        const amplitude = 10 ** (level / 20);
        const after = knee > 0 && second > first ? Math.min(amplitude, 10 ** ((level + (first - second) * knee) / 20)) : 0;
        for (const [componentAmplitude, fade, sign] of [[amplitude - after, first, -1], [after, second, 1]]) {
            if (componentAmplitude <= endLevel) {
                continue;
            }

            // A decaying sinusoid - a complex number turned, and shrunk, each sample
            const rate = -fade * Math.LN10 / 20;
            const turn = 2 * Math.PI * partialFrequency * 2 ** (sign * stringsCents / 2400) / sampleRate;
            const shrink = Math.exp(-rate / sampleRate);
            const turnRe = Math.cos(turn) * shrink;
            const turnIm = Math.sin(turn) * shrink;
            const end = Math.min(length, Math.ceil(Math.log(componentAmplitude / endLevel) / rate * sampleRate));
            let re = 0;
            let im = componentAmplitude * scale;
            for (let ix = 0; ix < end; ix++) {
                samples[ix] += im;
                const nextRe = re * turnRe - im * turnIm;
                im = re * turnIm + im * turnRe;
                re = nextRe;
            }
        }
    }

    // The hammer's knock
    addKnock(samples, dataNote, dynamic, sampleRate, scale);

    // The note's end fades
    const fadeLength = Math.min(length, Math.ceil(pianoEndFade * sampleRate));
    for (let ix = 0; ix < fadeLength; ix++) {
        samples[length - 1 - ix] *= ix / fadeLength;
    }
    return samples;
}


// Add a note's hammer's knock to its samples - noise in each third-octave band (a two-pole resonator's, normalized),
// at the band's level, fading. The noise is the note's own, the same each time (a xorshift generator, seeded by the
// note).
function addKnock(samples, noteNumber, dynamic, sampleRate, scale) {
    let state = 0x9e3779b9 ^ (noteNumber * 0x85ebca6b);
    const {knocks, knockOffsets} = pianoData;
    const ixLow = Math.min(Math.floor(dynamic), 1);
    const fraction = dynamic - ixLow;
    const [low, high] = [knocks[ixLow], knocks[ixLow + 1]];
    const knockLevel = (knock) => knock.level[0] + knock.level[1] * (Math.max(noteNumber, 48) - 60);
    const levelLow = knockLevel(low);
    const levelHigh = knockLevel(high);
    const fade = low.decay + (high.decay - low.decay) * fraction;
    const rate = -fade * Math.LN10 / 20;
    const length = Math.min(samples.length, Math.ceil(knockSeconds * sampleRate));
    const attack = knockAttack * sampleRate;
    const band = new Float32Array(length);

    // The knock's envelope - a short attack, and its fade
    const envelope = new Float32Array(length);
    const shrink = Math.exp(-rate / sampleRate);
    let fadeGain = 1;
    for (let ixSample = 0; ixSample < length; ixSample++) {
        envelope[ixSample] = fadeGain * Math.min(1, ixSample / attack);
        fadeGain *= shrink;
    }
    knockBands.forEach((center, ix) => {
        if (center >= 0.45 * sampleRate) {
            return;
        }
        const level = levelLow + low.shape[ix] + (levelHigh + high.shape[ix] - levelLow - low.shape[ix]) * fraction;

        // The band's noise, normalized to an RMS of 1
        const width = center * (2 ** (1 / 6) - 2 ** (-1 / 6));
        const radius = Math.exp(-Math.PI * width / sampleRate);
        const a1 = 2 * radius * Math.cos(2 * Math.PI * center / sampleRate);
        const a2 = -radius * radius;
        let y1 = 0;
        let y2 = 0;
        let power = 0;
        for (let ixSample = 0; ixSample < length; ixSample++) {
            state ^= state << 13;
            state ^= state >>> 17;
            state ^= state << 5;
            const value = state / 0x80000000 + a1 * y1 + a2 * y2;
            y2 = y1;
            y1 = value;
            band[ixSample] = value;
            power += value * value;
        }
        const gain = scale * 10 ** ((level - knockOffsets[ix]) / 20) / Math.sqrt(power / length);
        for (let ixSample = 0; ixSample < length; ixSample++) {
            samples[ixSample] += gain * band[ixSample] * envelope[ixSample];
        }
    });
}
