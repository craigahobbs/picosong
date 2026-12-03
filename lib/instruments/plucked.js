// Licensed under the MIT License
// https://github.com/craigahobbs/plunk/blob/main/LICENSE

/** @module lib/instruments/plucked */

import {noteDynamic, noteEndFade, noteEndLevel, noteSecondsMax} from './util.js';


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
    const byNumber = (flat) => {
        const map = new Map();
        for (let ix = 0; ix < flat.length; ix += 5) {
            map.set(flat[ix], flat.slice(ix, ix + 5));
        }
        return map;
    };
    const belowMap = byNumber(below[2]);
    const aboveMap = byNumber(above[2]);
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
    const frequency = 440 * 2 ** ((noteNumber - 69) / 12 + cents / 1200);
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
    const nyquist = 0.45 * sampleRate;
    const stringsCents = settings.detune + settings.detuneRange * ((noteNumber * 0.618034) % 1);
    const endLevel = 10 ** ((peakLevel + noteEndLevel) / 20);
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

    // The knock
    addKnock(samples, settings, data, dataNote, dynamic, sampleRate, scale);

    // The note's end fades
    const fadeLength = Math.min(length, Math.ceil(noteEndFade * sampleRate));
    for (let ix = 0; ix < fadeLength; ix++) {
        samples[length - 1 - ix] *= ix / fadeLength;
    }
    return samples;
}


// Add a note's knock to its samples - noise in each third-octave band (a two-pole resonator's, normalized), at the band's
// level, fading. The noise is the note's own, the same each time (a xorshift generator, seeded by the note).
function addKnock(samples, settings, data, noteNumber, dynamic, sampleRate, scale) {
    let state = 0x9e3779b9 ^ (noteNumber * 0x85ebca6b);
    const {knocks} = data;
    const ixLow = Math.min(Math.floor(dynamic), 1);
    const fraction = dynamic - ixLow;
    const [low, high] = [knocks[ixLow], knocks[ixLow + 1]];
    const knockLevel = (knock) => knock.level[0] + knock.level[1] * (Math.max(noteNumber, settings.knockLow) - 60);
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
