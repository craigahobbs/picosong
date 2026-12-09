// Licensed under the MIT License
// https://github.com/craigahobbs/picosong/blob/main/LICENSE

/** @module lib/instruments/plucked */

import {
    bandResonator, dynamicBetween, fadeEnd, frequencyMax, noteDynamic, noteEndFade, noteEndLevel, noteFrequency, noteSecondsMax
} from './util.js';


// The knock (a piano's hammer's, a guitar's pluck's) - its longest time (seconds), its attack (seconds), and its
// third-octave bands' centers (Hz)
const knockSeconds = 0.4;
const knockAttack = 0.001;
const knockBands = Array.from({'length': 25}, (unused, ix) => 50 * 2 ** (ix / 3));

// The knock's bands' offsets - each band's level, measured as an instrument's knock is, of the band's noise whose RMS is
// 1 (dB). They're the synthesizer's noise's, not an instrument's - a knock's level is its measurement less its band's.
const knockOffsets = [
    -3.6, -3.3, 0.4, -1.3, 1, 0.7, 0.7, 1.3, 1.4, 0.1, 1.2, 1.3, 1.8, 2.1, 1.3, 1.8, 1.7, 1.7, 1.7, 1.7, 1.7, 1.7, 1.7, 1.8, 1.9
];


// The frequency above which a note's tilt brightens (or darkens) its partials (Hz)
const tiltFrequency = 1000;



// A flat array's entries ("width" values each), by their first value - a partial's number
function byNumber(flat, width) {
    const map = new Map();
    for (let ix = 0; ix < flat.length; ix += width) {
        map.set(flat[ix], flat.slice(ix, ix + width));
    }
    return map;
}


// A note's partials at a dynamic - for each partial, [its number, its level (dB), its first fade (dB per second), its knee
// (seconds), its second fade], between the note's tables of the two dynamics around it (in dB, by partial number). A
// partial that one of the two hasn't is 20 dB quieter in it.
function notePartials(noteData, dynamic) {
    const [, , mf, ff, ppLevels] = noteData;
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



// A model's note at one dynamic - its inharmonicity and its partials, each [its number, its level (dB), its first fade,
// its knee, its second fade] - between the recorded notes around it (in dB, by partial number). A partial that one of
// the two hasn't fades toward it - it's 15 dB quieter in it. A note beyond the recorded notes is the nearest's.
function modelNote(recordedNotes, noteNumber) {
    let below = null;
    let above = null;
    for (const recordedNote of recordedNotes) {
        if (recordedNote[0] <= noteNumber) {
            below = recordedNote;
        }
        if (recordedNote[0] >= noteNumber && above === null) {
            above = recordedNote;
        }
    }
    below ??= above;
    above ??= below;
    const span = above[0] - below[0];
    const fraction = span ? (noteNumber - below[0]) / span : 0;
    const between = (belowValue, aboveValue) => belowValue + (aboveValue - belowValue) * fraction;
    const belowMap = byNumber(below[2], 5);
    const aboveMap = byNumber(above[2], 5);
    const missing = (partial) => [partial[0], partial[1] - 15, partial[2], partial[3], partial[4]];
    const partials = new Map();
    for (const partialNumber of [...new Set([...belowMap.keys(), ...aboveMap.keys()])].sort((n1, n2) => n1 - n2)) {
        const belowOnly = belowMap.get(partialNumber) ?? null;
        const aboveOnly = aboveMap.get(partialNumber) ?? null;
        const belowPartial = belowOnly ?? missing(aboveOnly);
        const abovePartial = aboveOnly ?? missing(belowOnly);
        partials.set(partialNumber, [
            partialNumber, between(belowPartial[1], abovePartial[1]), between(belowPartial[2], abovePartial[2]),
            between(belowPartial[3], abovePartial[3]), between(belowPartial[4], abovePartial[4])
        ]);
    }
    return {'B': Math.exp(between(Math.log(below[1]), Math.log(above[1]))), partials};
}


// A model's note's partials between two dynamics' - a partial that the lower dynamic hasn't is 20 dB quieter in it, and
// one that the higher hasn't is 3 dB quieter in it - those within the model's floor of the strongest
function modelPartials(lowPartials, highPartials, fraction, floor) {
    const partials = [];
    for (const partialNumber of [...new Set([...lowPartials.keys(), ...highPartials.keys()])].sort((n1, n2) => n1 - n2)) {
        const highOnly = highPartials.get(partialNumber) ?? null;
        const low = lowPartials.get(partialNumber) ?? [partialNumber, highOnly[1] - 20, highOnly[2], highOnly[3], highOnly[4]];
        const high = highOnly ?? [partialNumber, low[1] - 3, low[2], low[3], low[4]];
        partials.push(low.map((value, ix) => (ix === 0 ? partialNumber : value + (high[ix] - value) * fraction)));
    }
    const top = Math.max(...partials.map(([, level]) => level));
    return partials.filter(([, level]) => level >= top - floor);
}


/**
 * A plucked instrument's data, from its model - what's recorded of it, and what's decided. An instrument that's recorded
 * every few notes has a model, and not its every note's measurements: a note between the recorded notes is between
 * them, and it's computed here, when the instrument is loaded, and not kept in its module.
 *
 * @param {Object} model - The instrument's model:
 *     - "low", "high" - its lowest and highest notes' numbers
 *     - "recorded" - its recorded notes at pp, at mf, and at ff - each note's number, its string's inharmonicity, and its
 *       partials (for each, its number, its level, its first fade, its knee, and its second fade), in order
 *     - "floor" - a note's partials are those within it of the note's strongest (dB)
 *     - "shifts" - each note's level's change, from the lowest (dB) - the notes' loudness, evened out
 *     - "knocks", "reference" - as the data's
 * @returns {Object} The instrument's data (see pluckedInstrument)
 */
export function pluckedData(model) {
    const {low, high, recorded, floor, shifts} = model;
    const decimals = (value, scale) => Math.round(value * scale) / scale;
    const notes = [];
    for (let noteNumber = low; noteNumber <= high; noteNumber++) {
        // The note's partials at pp, at mf, and at ff
        const [ppNote, mfNote, ffNote] = recorded.map((recordedNotes) => modelNote(recordedNotes, noteNumber));
        const pp = modelPartials(ppNote.partials, mfNote.partials, 0, floor);
        const mf = modelPartials(mfNote.partials, ffNote.partials, 0, floor);
        const ff = modelPartials(mfNote.partials, ffNote.partials, 1, floor);

        // The note's data - its levels moved by its shift. Its pp partials are those that have a fade - mf's or ff's.
        const shift = shifts[noteNumber - low];
        const full = (partials) => partials.flatMap(([partialNumber, level, fade, knee, fadeSlow]) => (
            [partialNumber, Math.round(level) + shift, decimals(fade, 10), decimals(knee, 100), decimals(fadeSlow, 10)]
        ));
        const faded = new Set([...mf, ...ff].map(([partialNumber]) => partialNumber));
        const ppLevels = pp.filter(([partialNumber]) => faded.has(partialNumber)).flatMap(
            ([partialNumber, level]) => [partialNumber, Math.round(level) + shift]
        );
        notes.push([0, Number(mfNote.B.toPrecision(3)), full(mf), full(ff), ppLevels]);
    }
    return {low, 'reference': model.reference, 'knocks': model.knocks, notes};
}


/**
 * Create a plucked instrument - an instrument whose notes are struck or plucked strings', which ring until they fade
 * away (a note that's released is damped by its envelope). A note is synthesized from measurements of a real
 * instrument's notes (its data):
 *
 * - its partials - each at its frequency, which is stretched by the string's stiffness (its inharmonicity), and each the
 *   sum of two fading sinusoids, the string's prompt sound and its aftersound (a piano's or a guitar's note fades fast,
 *   and then slowly), which are a little detuned, as a piano note's strings are, so that they beat
 * - its knock - noise in third-octave bands: a piano's hammer's, which the soundboard rings with briefly, or a guitar's
 *   pluck's
 *
 * A louder dynamic is brighter, and its knock is harder - but a note's samples are as loud at any dynamic (the note's
 * volume is its envelope's), so its volume is the song's mix.
 *
 * An instrument that's another's strings, played or built otherwise, is the other's data with its own settings - a
 * mandolin is a guitar's strings, shorter (they fade faster), brighter, and in pairs (detuned):
 * "pluckedInstrument({...guitar.settings, 'tilt': 7, 'decay': 2.5, 'detune': 4, 'detuneRange': 0}, guitar.data)".
 *
 * @param {Object} settings - The instrument's settings:
 *     - "knockLow" - the note below which its knock is no quieter
 *     - "detune", "detuneRange" - how far a note's two sounds are detuned from each other: at least "detune" cents, and
 *       up to "detuneRange" more (each note's is its own)
 *     - "tilt" - how much brighter its partials are above 1 kHz than its data's (dB per octave - a steel string's)
 *     - "decay" - how much faster its partials fade than its data's (a shorter string's, or a muted one's)
 * @param {Object} data - The instrument's data - its lowest note's number ("low"), its notes' measurements from it
 *     ("notes": each note's tuning, its inharmonicity, and its partials at mf, at ff, and at pp), its knocks at pp, mf,
 *     and ff ("knocks"), and its "reference" level
 * @returns {module:lib/instruments/index~Instrument}
 */
export function pluckedInstrument(settings, data) {
    return {
        settings,
        data,
        'held': false,
        'dynamic': noteDynamic,
        'samples': (noteNumber, dynamic, sampleRate, {seconds = null} = {}) => (
            pluckedSamples(settings, data, noteNumber, dynamic, sampleRate, seconds)
        )
    };
}


// Synthesize a plucked instrument's note (see pluckedInstrument)
function pluckedSamples(settings, data, noteNumber, dynamic, sampleRate, seconds) {
    const {decay, tilt} = settings;
    const {low} = data;
    const dataNote = Math.min(Math.max(noteNumber, low), low + data.notes.length - 1);
    const noteData = data.notes[dataNote - low];
    const [cents, inharmonicity] = noteData;
    const frequency = noteFrequency(noteNumber, cents);
    const partialFrequency = (partialNumber) => partialNumber * frequency * Math.sqrt(1 + inharmonicity * partialNumber * partialNumber);
    // A partial that grows after its knee is a measurement's error (its recording's noise, or a string that rang in
    // sympathy) - it fades at its first fade throughout, so that it doesn't ring on, a buzz, after the note fades
    const tilted = (partials) => partials.map(([partialNumber, level, fadeFirst, knee, fadeSecond]) => [
        partialNumber, level + tilt * Math.max(0, Math.log2(partialFrequency(partialNumber) / tiltFrequency)),
        decay * fadeFirst, knee / decay, decay * (fadeSecond > 0 ? fadeFirst : fadeSecond)
    ]);
    const partials = tilted(notePartials(noteData, dynamic));

    // The note is as loud as its mf note - its partials and its knock are scaled together
    const mfPartials = tilted(notePartials(noteData, 1));
    const scale = Math.sqrt(partialsPower(mfPartials) / partialsPower(partials)) * 10 ** (-data.reference / 20);

    // The note's length - until its slowest partial fades to its end level, or its longest
    let peakLevel = -Infinity;
    for (const [, level] of partials) {
        peakLevel = Math.max(peakLevel, level);
    }
    let noteSeconds = knockSeconds;
    for (const [, level, , knee, fade] of partials) {
        const toEnd = level - (peakLevel + noteEndLevel);
        if (toEnd > 0) {
            noteSeconds = Math.max(noteSeconds, knee + toEnd / Math.max(-fade, 0.5));
        }
    }
    noteSeconds = Math.min(noteSeconds, noteSecondsMax, seconds ?? noteSecondsMax);
    const length = Math.ceil(noteSeconds * sampleRate);
    const samples = new Float32Array(length);

    // The partials
    const nyquist = frequencyMax * sampleRate;
    const stringsCents = settings.detune + settings.detuneRange * ((noteNumber * 0.618034) % 1);
    const endLevel = 10 ** ((peakLevel + noteEndLevel) / 20);
    const components = [];
    for (const [partialNumber, level, fadeFirst, knee, fadeSecond] of partials) {
        if (partialFrequency(partialNumber) >= nyquist) {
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
            const turn = 2 * Math.PI * partialFrequency(partialNumber) * 2 ** (sign * stringsCents / 2400) / sampleRate;
            const shrink = Math.exp(-rate / sampleRate);
            const end = Math.min(length, Math.ceil(Math.log(componentAmplitude / endLevel) / rate * sampleRate));
            components.push([Math.cos(turn) * shrink, Math.sin(turn) * shrink, end, componentAmplitude * scale]);
        }
    }
    addComponents(samples, components);

    // The knock
    addKnock(samples, settings, data, dataNote, dynamic, sampleRate, scale);

    // The note's end fades
    fadeEnd(samples, Math.min(length, Math.ceil(noteEndFade * sampleRate)));
    return samples;
}


// Add decaying sinusoids to a note's samples - each component is its turn's real and imaginary parts (a complex number
// that it's turned, and shrunk, by each sample), its end (its last sample's index, exclusive), and its amplitude. Each
// sample is the sum of the components in order, rounded as a Float32Array rounds each sum - so that a note's samples are
// the same however they're computed. Four components are computed together (their recurrences are independent, so they're
// computed together, and quickly) until one of them ends, and then the others, together, until the next ends.
function addComponents(samples, components) {
    for (let ixGroup = 0; ixGroup < components.length; ixGroup += 4) {
        // The group's components' states - each its turn, its end, and its value (its real and imaginary parts)
        let group = components.slice(ixGroup, ixGroup + 4).map(([turnRe, turnIm, end, amplitude]) => [turnRe, turnIm, end, 0, amplitude]);
        let start = 0;
        while (group.length) {
            const end = Math.min(...group.map(([, , componentEnd]) => componentEnd));
            if (group.length === 4) {
                addComponents4(samples, start, end, group);
            } else if (group.length === 3) {
                addComponents3(samples, start, end, group);
            } else if (group.length === 2) {
                addComponents2(samples, start, end, group);
            } else {
                addComponents1(samples, start, end, group);
            }
            start = end;
            group = group.filter(([, , componentEnd]) => componentEnd > end);
        }
    }
}


// Add four components' samples, from a sample to an end, and update their values (see addComponents)
function addComponents4(samples, start, end, group) {
    const [[turnRe0, turnIm0], [turnRe1, turnIm1], [turnRe2, turnIm2], [turnRe3, turnIm3]] = group;
    let [[, , , re0, im0], [, , , re1, im1], [, , , re2, im2], [, , , re3, im3]] = group;
    for (let ix = start; ix < end; ix++) {
        samples[ix] = Math.fround(Math.fround(Math.fround(samples[ix] + im0) + im1) + im2) + im3;
        const nextRe0 = re0 * turnRe0 - im0 * turnIm0;
        const nextRe1 = re1 * turnRe1 - im1 * turnIm1;
        const nextRe2 = re2 * turnRe2 - im2 * turnIm2;
        const nextRe3 = re3 * turnRe3 - im3 * turnIm3;
        im0 = re0 * turnIm0 + im0 * turnRe0;
        im1 = re1 * turnIm1 + im1 * turnRe1;
        im2 = re2 * turnIm2 + im2 * turnRe2;
        im3 = re3 * turnIm3 + im3 * turnRe3;
        re0 = nextRe0;
        re1 = nextRe1;
        re2 = nextRe2;
        re3 = nextRe3;
    }
    [group[0][3], group[0][4], group[1][3], group[1][4]] = [re0, im0, re1, im1];
    [group[2][3], group[2][4], group[3][3], group[3][4]] = [re2, im2, re3, im3];
}


// Add three components' samples (see addComponents4)
function addComponents3(samples, start, end, group) {
    const [[turnRe0, turnIm0], [turnRe1, turnIm1], [turnRe2, turnIm2]] = group;
    let [[, , , re0, im0], [, , , re1, im1], [, , , re2, im2]] = group;
    for (let ix = start; ix < end; ix++) {
        samples[ix] = Math.fround(Math.fround(samples[ix] + im0) + im1) + im2;
        const nextRe0 = re0 * turnRe0 - im0 * turnIm0;
        const nextRe1 = re1 * turnRe1 - im1 * turnIm1;
        const nextRe2 = re2 * turnRe2 - im2 * turnIm2;
        im0 = re0 * turnIm0 + im0 * turnRe0;
        im1 = re1 * turnIm1 + im1 * turnRe1;
        im2 = re2 * turnIm2 + im2 * turnRe2;
        re0 = nextRe0;
        re1 = nextRe1;
        re2 = nextRe2;
    }
    [group[0][3], group[0][4], group[1][3], group[1][4], group[2][3], group[2][4]] = [re0, im0, re1, im1, re2, im2];
}


// Add two components' samples (see addComponents4)
function addComponents2(samples, start, end, group) {
    const [[turnRe0, turnIm0], [turnRe1, turnIm1]] = group;
    let [[, , , re0, im0], [, , , re1, im1]] = group;
    for (let ix = start; ix < end; ix++) {
        samples[ix] = Math.fround(samples[ix] + im0) + im1;
        const nextRe0 = re0 * turnRe0 - im0 * turnIm0;
        const nextRe1 = re1 * turnRe1 - im1 * turnIm1;
        im0 = re0 * turnIm0 + im0 * turnRe0;
        im1 = re1 * turnIm1 + im1 * turnRe1;
        re0 = nextRe0;
        re1 = nextRe1;
    }
    [group[0][3], group[0][4], group[1][3], group[1][4]] = [re0, im0, re1, im1];
}


// Add one component's samples (see addComponents4)
function addComponents1(samples, start, end, group) {
    const [[turnRe, turnIm, , reStart, imStart]] = group;
    let re = reStart;
    let im = imStart;
    for (let ix = start; ix < end; ix++) {
        samples[ix] += im;
        const nextRe = re * turnRe - im * turnIm;
        im = re * turnIm + im * turnRe;
        re = nextRe;
    }
    [group[0][3], group[0][4]] = [re, im];
}


// Add a note's knock to its samples - noise in each third-octave band (a two-pole resonator's, normalized), at the band's
// level, fading. The noise is the note's own, the same each time (a xorshift generator, seeded by the note).
function addKnock(samples, settings, data, noteNumber, dynamic, sampleRate, scale) {
    let state = 0x9e3779b9 ^ (noteNumber * 0x85ebca6b);
    const {knocks} = data;
    const [ixLow, fraction] = dynamicBetween(dynamic);
    const [low, high] = [knocks[ixLow], knocks[ixLow + 1]];
    const knockLevel = (knock) => knock.level[0] + knock.level[1] * (Math.max(noteNumber, settings.knockLow) - 60);
    const levelLow = knockLevel(low);
    const levelHigh = knockLevel(high);
    const fade = low.decay + (high.decay - low.decay) * fraction;
    const rate = -fade * Math.LN10 / 20;
    const length = Math.min(samples.length, Math.ceil(knockSeconds * sampleRate));
    const attack = knockAttack * sampleRate;

    // The knock's envelope - a short attack, and its fade
    const envelope = new Float32Array(length);
    const shrink = Math.exp(-rate / sampleRate);
    let fadeGain = 1;
    const attackEnd = Math.min(length, Math.ceil(attack));
    for (let ixSample = 0; ixSample < attackEnd; ixSample++) {
        envelope[ixSample] = fadeGain * Math.min(1, ixSample / attack);
        fadeGain *= shrink;
    }
    for (let ixSample = attackEnd; ixSample < length; ixSample++) {
        envelope[ixSample] = fadeGain;
        fadeGain *= shrink;
    }
    // The bands below the highest frequency - each band's noise is the generator's next numbers, so each band's
    // generator starts where the band before it ended (see knockJump)
    const bands = knockBands.flatMap((center, ix) => (center < frequencyMax * sampleRate ? [ix] : []));
    const count = bands.length;
    const jump = knockJump(length);
    const starts = new Int32Array(count);
    for (let ixBand = 0; ixBand < count; ixBand++) {
        starts[ixBand] = state;
        state = xorshiftApply(jump, state);
    }

    // Each band's noise (a two-pole resonator's), and its power - four bands together (their generators and their
    // resonators are independent, so they're computed together, and quickly), and then the rest, one at a time. A band's
    // samples are rounded as a Float32Array's are.
    const bandSamples = new Float32Array(count * length);
    const powers = new Float64Array(count);
    let ixBand = 0;
    for (; ixBand + 4 <= count; ixBand += 4) {
        const {'a1': a10, 'a2': a20} = bandResonator(knockBands[bands[ixBand]], sampleRate);
        const {'a1': a11, 'a2': a21} = bandResonator(knockBands[bands[ixBand + 1]], sampleRate);
        const {'a1': a12, 'a2': a22} = bandResonator(knockBands[bands[ixBand + 2]], sampleRate);
        const {'a1': a13, 'a2': a23} = bandResonator(knockBands[bands[ixBand + 3]], sampleRate);
        const start0 = ixBand * length;
        const start1 = start0 + length;
        const start2 = start1 + length;
        const start3 = start2 + length;
        let state0 = starts[ixBand];
        let state1 = starts[ixBand + 1];
        let state2 = starts[ixBand + 2];
        let state3 = starts[ixBand + 3];
        let y10 = 0;
        let y11 = 0;
        let y12 = 0;
        let y13 = 0;
        let y20 = 0;
        let y21 = 0;
        let y22 = 0;
        let y23 = 0;
        let power0 = 0;
        let power1 = 0;
        let power2 = 0;
        let power3 = 0;
        for (let ixSample = 0; ixSample < length; ixSample++) {
            state0 ^= state0 << 13;
            state1 ^= state1 << 13;
            state2 ^= state2 << 13;
            state3 ^= state3 << 13;
            state0 ^= state0 >>> 17;
            state1 ^= state1 >>> 17;
            state2 ^= state2 >>> 17;
            state3 ^= state3 >>> 17;
            state0 ^= state0 << 5;
            state1 ^= state1 << 5;
            state2 ^= state2 << 5;
            state3 ^= state3 << 5;
            const value0 = state0 / 0x80000000 + a10 * y10 + a20 * y20;
            const value1 = state1 / 0x80000000 + a11 * y11 + a21 * y21;
            const value2 = state2 / 0x80000000 + a12 * y12 + a22 * y22;
            const value3 = state3 / 0x80000000 + a13 * y13 + a23 * y23;
            y20 = y10;
            y21 = y11;
            y22 = y12;
            y23 = y13;
            y10 = value0;
            y11 = value1;
            y12 = value2;
            y13 = value3;
            bandSamples[start0 + ixSample] = value0;
            bandSamples[start1 + ixSample] = value1;
            bandSamples[start2 + ixSample] = value2;
            bandSamples[start3 + ixSample] = value3;
            power0 += value0 * value0;
            power1 += value1 * value1;
            power2 += value2 * value2;
            power3 += value3 * value3;
        }
        powers[ixBand] = power0;
        powers[ixBand + 1] = power1;
        powers[ixBand + 2] = power2;
        powers[ixBand + 3] = power3;
    }
    for (; ixBand < count; ixBand++) {
        const {a1, a2} = bandResonator(knockBands[bands[ixBand]], sampleRate);
        const start = ixBand * length;
        let bandState = starts[ixBand];
        let y1 = 0;
        let y2 = 0;
        let power = 0;
        for (let ixSample = 0; ixSample < length; ixSample++) {
            bandState ^= bandState << 13;
            bandState ^= bandState >>> 17;
            bandState ^= bandState << 5;
            const value = bandState / 0x80000000 + a1 * y1 + a2 * y2;
            y2 = y1;
            y1 = value;
            bandSamples[start + ixSample] = value;
            power += value * value;
        }
        powers[ixBand] = power;
    }

    // Each band's gain - its level, of its noise whose RMS is 1
    const gains = new Float64Array(count);
    bands.forEach((ixKnockBand, ix) => {
        const level = levelLow + low.shape[ixKnockBand] +
            (levelHigh + high.shape[ixKnockBand] - levelLow - low.shape[ixKnockBand]) * fraction;
        gains[ix] = scale * 10 ** ((level - knockOffsets[ixKnockBand]) / 20) / Math.sqrt(powers[ix] / length);
    });

    // The bands, added to the samples in turn - four at a time, each sample's sum rounded as a Float32Array rounds each
    let ix = 0;
    for (; ix + 4 <= count; ix += 4) {
        const [gain0, gain1, gain2, gain3] = gains.subarray(ix, ix + 4);
        const start0 = ix * length;
        const start1 = start0 + length;
        const start2 = start1 + length;
        const start3 = start2 + length;
        for (let ixSample = 0; ixSample < length; ixSample++) {
            const gain = envelope[ixSample];
            samples[ixSample] = Math.fround(Math.fround(Math.fround(samples[ixSample] + gain0 * bandSamples[start0 + ixSample] * gain) +
                gain1 * bandSamples[start1 + ixSample] * gain) + gain2 * bandSamples[start2 + ixSample] * gain) +
                gain3 * bandSamples[start3 + ixSample] * gain;
        }
    }
    for (; ix < count; ix++) {
        const gain = gains[ix];
        const start = ix * length;
        for (let ixSample = 0; ixSample < length; ixSample++) {
            samples[ixSample] += gain * bandSamples[start + ixSample] * envelope[ixSample];
        }
    }
}


// The knock's noise generator's jumps - the generator (a xorshift) is linear over its state's bits, so a number of its
// steps is a matrix, of bits: its columns, each the state that a step of a state of one bit is. A jump is that many steps
// at once.
const knockJumps = new Map();
function knockJump(steps) {
    let jump = knockJumps.get(steps) ?? null;
    if (jump === null) {
        const step = Array.from({'length': 32}, (unused, ix) => {
            let state = 1 << ix;
            state ^= state << 13;
            state ^= state >>> 17;
            state ^= state << 5;
            return state;
        });
        jump = Array.from({'length': 32}, (unused, ix) => 1 << ix);
        for (let power = step, remaining = steps; remaining > 0; remaining = Math.floor(remaining / 2)) {
            if (remaining % 2 === 1) {
                jump = xorshiftMultiply(power, jump);
            }
            power = xorshiftMultiply(power, power);
        }
        knockJumps.set(steps, jump);
    }
    return jump;
}


// A state after a matrix's steps (see knockJump)
function xorshiftApply(matrix, state) {
    let result = 0;
    for (let ix = 0; ix < 32; ix++) {
        if ((state >>> ix) & 1) {
            result ^= matrix[ix];
        }
    }
    return result;
}


// Two matrices' steps - the second's, and then the first's
function xorshiftMultiply(first, second) {
    return second.map((column) => xorshiftApply(first, column));
}
