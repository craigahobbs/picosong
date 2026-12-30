// Licensed under the MIT License
// https://github.com/craigahobbs/picosong/blob/main/LICENSE

/** @module lib/instruments/plucked */

import {
    bandResonator, dynamicBetween, evenGain, fadeEnd, frequencyMax, noteDynamic, noteEndFade, noteEndLevel, noteFrequency, noteSecondsMax,
    startPower
} from './util.js';


// The knock (a piano's hammer's, a guitar's pluck's) - its longest time, its attack, and its end's fade (seconds), the cycles of
// a band's noise before it starts, and its third-octave bands' centers (Hz)
const knockSeconds = 1.5;
const knockAttack = 0.001;
const knockEndFade = 0.05;
const knockLead = 4;
const knockBands = Array.from({'length': 25}, (unused, ix) => 50 * 2 ** (ix / 3));


// The time from a note's start that it's as loud over at any dynamic (seconds)
const startSeconds = 0.05;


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


// A note's knock at a dynamic - its bands below a highest frequency, each its center (Hz), its level (dB - its noise's RMS,
// as the note starts), and its fade (dB per second) - between the knocks of the two dynamics around it. A note beyond the
// notes that a knock is measured from has the nearest's. Noise that fades slowly is the strings', ringing, so it fades as
// much faster as an instrument's partials do ("decay") - but no faster than a pluck's own noise does.
const knockFade = -200;
function noteKnock(knocks, noteNumber, dynamic, highest, decay) {
    const [ixLow, fraction] = dynamicBetween(dynamic);
    const [low, high] = [knocks[ixLow], knocks[ixLow + 1]];
    const between = (lowValue, highValue) => lowValue + (highValue - lowValue) * fraction;
    const levelOf = ({'notes': [first, last], levels, slopes}, ix) => (
        levels[ix] + slopes[ix] * (Math.min(Math.max(noteNumber, first), last) - 60)
    );
    return knockBands.filter((center) => center < highest).map((center, ix) => {
        const fade = between(low.fades[ix], high.fades[ix]);
        const level = between(levelOf(low, ix), levelOf(high, ix));
        return {center, level, 'fade': Math.min(fade, Math.max(decay * fade, knockFade))};
    });
}


// A partial's two sounds, from its level, its first fade, its knee, and its second fade - its prompt sound's amplitude and fade, and
// its aftersound's (the second fade's line at the note's start)
function partialSounds(level, fadeFirst, knee, fadeSecond) {
    const first = Math.min(fadeFirst, -0.5);
    const second = Math.min(fadeSecond, -0.3);
    const amplitude = 10 ** (level / 20);
    const after = knee > 0 && second > first ? Math.min(amplitude, 10 ** ((level + (first - second) * knee) / 20)) : 0;
    return [[amplitude - after, first], [after, second]];
}


// The power of a note's start, as it's heard (its partials' sounds', and its knock's) - its mean over a time
function notePower({partials, partialFrequency, knock}, seconds) {
    let power = 0;
    for (const [partialNumber, level, ...fades] of partials) {
        power += startPower(partialFrequency(partialNumber), partialSounds(level, ...fades), seconds) / 2;
    }
    for (const {center, level, fade} of knock) {
        power += startPower(center, [[10 ** (level / 20), fade]], seconds);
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
 *     - "detune", "detuneRange" - how far a note's two sounds are detuned from each other: at least "detune" cents, and
 *       up to "detuneRange" more (each note's is its own)
 *     - "tilt" - how much brighter its partials are above 1 kHz than its data's (dB per octave - a steel string's)
 *     - "decay" - how much faster its notes fade than its data's (a shorter string's, or a muted one's)
 * @param {Object} data - The instrument's data - its lowest note's number ("low"), its notes' measurements from it
 *     ("notes": each note's tuning, its inharmonicity, and its partials at mf, at ff, and at pp), its knocks at pp, mf,
 *     and ff ("knocks": each the "notes" that it's measured from - the lowest and the highest - and its third-octave
 *     bands', from 50 Hz, "levels" at middle C, dB, their "slopes", dB per semitone higher, and their "fades", dB per
 *     second), and its "reference" level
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


// A plucked instrument's note's partials (as notePartials gets them, with the instrument's tilt and decay) and its knock, at a
// dynamic, below a highest frequency
function pluckedSounds({decay, tilt}, data, noteNumber, dynamic, highest) {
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
    return {
        dataNote,
        partialFrequency,
        'partials': tilted(notePartials(noteData, dynamic)).filter(([partialNumber]) => partialFrequency(partialNumber) < highest),
        'knock': noteKnock(data.knocks, dataNote, dynamic, highest, decay)
    };
}


// Synthesize a plucked instrument's note (see pluckedInstrument)
function pluckedSamples(settings, data, noteNumber, dynamic, sampleRate, seconds) {
    const soundsAt = (note, noteDynamicValue) => pluckedSounds(settings, data, note, noteDynamicValue, frequencyMax * sampleRate);
    const sounds = soundsAt(noteNumber, dynamic);
    const {dataNote, partials, partialFrequency, knock} = sounds;

    // The note is as loud as its mf note as it starts, and its mf note as the notes around it - its partials and its knock are
    // scaled together
    const mfPower = (note, noteSeconds) => notePower(soundsAt(note, 1), noteSeconds);
    const scale = 10 ** (-data.reference / 20) * evenGain(noteNumber, mfPower) *
        Math.sqrt(mfPower(noteNumber, startSeconds) / notePower(sounds, startSeconds));

    // The partials - each one's sounds fade until they're at the note's end level
    let peakLevel = -Infinity;
    for (const [, level] of partials) {
        peakLevel = Math.max(peakLevel, level);
    }
    const stringsCents = settings.detune + settings.detuneRange * ((noteNumber * 0.618034) % 1);
    const endLevel = 10 ** ((peakLevel + noteEndLevel) / 20);
    const knockEnds = knock.map(({fade}) => Math.ceil(Math.min(knockSeconds, noteEndLevel / fade) * sampleRate));
    const components = [];
    let lastEnd = Math.max(...knockEnds);
    for (const [partialNumber, level, ...fades] of partials) {
        for (const [ixSound, [componentAmplitude, fade]] of partialSounds(level, ...fades).entries()) {
            if (componentAmplitude <= endLevel) {
                continue;
            }

            // A decaying sinusoid - a complex number turned, and shrunk, each sample
            const rate = -fade * Math.LN10 / 20;
            const turn = 2 * Math.PI * partialFrequency(partialNumber) * 2 ** ((2 * ixSound - 1) * stringsCents / 2400) / sampleRate;
            const shrink = Math.exp(-rate / sampleRate);
            const end = Math.ceil(Math.log(componentAmplitude / endLevel) / rate * sampleRate);
            components.push([Math.cos(turn) * shrink, Math.sin(turn) * shrink, end, componentAmplitude * scale]);
            lastEnd = Math.max(lastEnd, end);
        }
    }

    // The note's length - until the last of its partials' sounds, and its knock, has faded, or its longest
    const length = Math.min(lastEnd, Math.ceil(Math.min(noteSecondsMax, seconds ?? noteSecondsMax) * sampleRate));
    const samples = new Float32Array(length);
    for (const component of components) {
        component[2] = Math.min(component[2], length);
    }
    addComponents(samples, components);

    // The knock
    addKnock(samples, knock, knockEnds, dataNote, sampleRate, scale);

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


// Add a note's knock to its samples - each band's noise (a two-pole resonator's), at its level, fading until its end. The noise
// is the note's own, the same each time (a xorshift generator, seeded by the note).
function addKnock(samples, knock, ends, noteNumber, sampleRate, scale) {
    // The bands, the longest first - each its end, its resonator, its noise's generator's state (each band's starts where the
    // band before it might have ended - see knockJump), its gain, and what it fades by each sample
    const jump = knockJump(2 * Math.ceil(knockSeconds * sampleRate));
    let state = 0x9e3779b9 ^ (noteNumber * 0x85ebca6b);
    const bands = knock.map(({center, level, fade}, ix) => {
        const {a1, a2, variance} = bandResonator(center, sampleRate);
        const band = {
            'end': ends[ix], a1, a2, state, 'y1': 0, 'y2': 0,
            'gain': scale * 10 ** (level / 20) / Math.sqrt(variance), 'shrink': 10 ** (fade / 20 / sampleRate)
        };
        state = xorshiftApply(jump, state);

        // (its resonator is steady when the note starts)
        for (let ixLead = Math.ceil(knockLead * sampleRate / center); ixLead > 0; ixLead--) {
            band.state ^= band.state << 13;
            band.state ^= band.state >>> 17;
            band.state ^= band.state << 5;
            const value = band.state / 0x80000000 + a1 * band.y1 + a2 * band.y2;
            band.y2 = band.y1;
            band.y1 = value;
        }
        return band;
    }).sort((band1, band2) => band2.end - band1.end);

    // Their noise - four at a time, until the first of them ends, and then each of the others
    const noise = new Float32Array(Math.min(samples.length, bands[0].end));
    for (let ix = 0; ix < bands.length; ix += 4) {
        const group = bands.slice(ix, ix + 4);
        const together = group.length === 4 ? Math.min(noise.length, group[3].end) : 0;
        if (together) {
            addBands4(noise, together, group);
        }
        for (const band of group) {
            addBand(noise, together, Math.min(noise.length, band.end), band);
        }
    }

    // It starts with a short attack, and it's silent at its longest
    const attack = knockAttack * sampleRate;
    const longest = knockSeconds * sampleRate;
    const endFade = knockEndFade * sampleRate;
    for (let ix = 0; ix < noise.length; ix++) {
        samples[ix] += noise[ix] * Math.min(1, ix / attack, (longest - ix) / endFade);
    }
}


// Add a knock's band's noise, from a sample to an end (see addKnock)
function addBand(noise, start, end, {a1, a2, 'state': bandState, 'y1': start1, 'y2': start2, 'gain': bandGain, shrink}) {
    let [state, y1, y2, gain] = [bandState, start1, start2, bandGain];
    for (let ix = start; ix < end; ix++) {
        state ^= state << 13;
        state ^= state >>> 17;
        state ^= state << 5;
        const value = state / 0x80000000 + a1 * y1 + a2 * y2;
        y2 = y1;
        y1 = value;
        noise[ix] += gain * value;
        gain *= shrink;
    }
}


// Add four bands' noise, from its start to an end, and update their values (see addKnock)
function addBands4(noise, end, bands) {
    const [{'a1': a10, 'a2': a20, 'shrink': shrink0}, {'a1': a11, 'a2': a21, 'shrink': shrink1}] = bands;
    const [, , {'a1': a12, 'a2': a22, 'shrink': shrink2}, {'a1': a13, 'a2': a23, 'shrink': shrink3}] = bands;
    let [state0, state1, state2, state3] = bands.map(({state}) => state);
    let [y10, y11, y12, y13] = bands.map(({y1}) => y1);
    let [y20, y21, y22, y23] = bands.map(({y2}) => y2);
    let [gain0, gain1, gain2, gain3] = bands.map(({gain}) => gain);
    for (let ix = 0; ix < end; ix++) {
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
        noise[ix] += gain0 * value0 + gain1 * value1 + gain2 * value2 + gain3 * value3;
        gain0 *= shrink0;
        gain1 *= shrink1;
        gain2 *= shrink2;
        gain3 *= shrink3;
    }
    [state0, state1, state2, state3].forEach((state, ix) => {
        bands[ix].state = state;
    });
    [[y10, y20, gain0], [y11, y21, gain1], [y12, y22, gain2], [y13, y23, gain3]].forEach(([y1, y2, gain], ix) => {
        Object.assign(bands[ix], {y1, y2, gain});
    });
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
