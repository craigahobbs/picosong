// Licensed under the MIT License
// https://github.com/craigahobbs/plunk/blob/main/LICENSE

/** @module lib/measured */

import {electricPianoSamples} from './electricPiano.js';
import {organSamples} from './organ.js';


// The data modules - an instrument's measurements are tens of kilobytes, and a song plays a few instruments, so a module
// is imported when an instrument of its is first loaded (see measuredLoad), and never before
const dataModules = {
    'banjo': async () => (await import('./banjoData.js')).banjoData,
    'bass': async () => (await import('./bassData.js')).bassData,
    'bassoon': async () => (await import('./bassoonData.js')).bassoonData,
    'bell': async () => (await import('./bellData.js')).bellData,
    'cello': async () => (await import('./celloData.js')).celloData,
    'choir': async () => (await import('./choirData.js')).choirData,
    'clarinet': async () => (await import('./clarinetData.js')).clarinetData,
    'drum': async () => (await import('./drumData.js')).drumData,
    'electricBass': async () => (await import('./electricBassData.js')).electricBassData,
    'electricGuitar': async () => (await import('./electricGuitarData.js')).electricGuitarData,
    'flute': async () => (await import('./fluteData.js')).fluteData,
    'frenchHorn': async () => (await import('./frenchHornData.js')).frenchHornData,
    'glockenspiel': async () => (await import('./glockenspielData.js')).glockenspielData,
    'guitar': async () => (await import('./guitarData.js')).guitarData,
    'harmonica': async () => (await import('./harmonicaData.js')).harmonicaData,
    'harp': async () => (await import('./harpData.js')).harpData,
    'harpsichord': async () => (await import('./harpsichordData.js')).harpsichordData,
    'kalimba': async () => (await import('./kalimbaData.js')).kalimbaData,
    'marimba': async () => (await import('./marimbaData.js')).marimbaData,
    'musicBox': async () => (await import('./musicBoxData.js')).musicBoxData,
    'mutedTrumpet': async () => (await import('./mutedTrumpetData.js')).mutedTrumpetData,
    'oboe': async () => (await import('./oboeData.js')).oboeData,
    'piano': async () => (await import('./pianoData.js')).pianoData,
    'pipeOrgan': async () => (await import('./pipeOrganData.js')).pipeOrganData,
    'pizzicato': async () => (await import('./pizzicatoData.js')).pizzicatoData,
    'saxophone': async () => (await import('./saxophoneData.js')).saxophoneData,
    'sitar': async () => (await import('./sitarData.js')).sitarData,
    'steelDrum': async () => (await import('./steelDrumData.js')).steelDrumData,
    'timpani': async () => (await import('./timpaniData.js')).timpaniData,
    'trombone': async () => (await import('./tromboneData.js')).tromboneData,
    'trumpet': async () => (await import('./trumpetData.js')).trumpetData,
    'tuba': async () => (await import('./tubaData.js')).tubaData,
    'vibraphone': async () => (await import('./vibraphoneData.js')).vibraphoneData,
    'viola': async () => (await import('./violaData.js')).violaData,
    'violin': async () => (await import('./violinData.js')).violinData,
    'whistle': async () => (await import('./whistleData.js')).whistleData,
    'xylophone': async () => (await import('./xylophoneData.js')).xylophoneData
};


// The data modules' data, as they're imported - each module's promise
const dataPromises = {};


/**
 * The measured instruments - each is synthesized from measurements of a real instrument's notes (its "data" - see
 * lib/pianoData.js, lib/guitarData.js, lib/bassData.js, lib/electricBassData.js, lib/electricGuitarData.js,
 * lib/banjoData.js, lib/harpsichordData.js, lib/harpData.js, lib/pizzicatoData.js, and lib/sitarData.js - one note, which
 * is each note's, transposed): its lowest note's number ("low"
 * - its data has a note for each note from it), the note below which its knock (a piano's hammer's, a string's pluck's)
 * is no quieter ("knockLow"), and how far its note's two sounds (its prompt sound and its aftersound) are detuned from
 * each other - at least "detune" cents, and up to "detuneRange" more (each note's is its own). An instrument's data is
 * null until it's loaded (see [measuredLoad]{@link module:lib/measured.measuredLoad}).
 *
 * @type {Object}
 */
export const measuredInstruments = {
    'piano': {'data': null, 'low': 21, 'knockLow': 48, 'detune': 0.4, 'detuneRange': 0.8},
    'guitar': {'data': null, 'low': 38, 'knockLow': 38, 'detune': 0.1, 'detuneRange': 0.3},
    'bass': {'data': null, 'low': 24, 'knockLow': 24, 'detune': 0.1, 'detuneRange': 0.3},
    'electricBass': {'data': null, 'low': 23, 'knockLow': 23, 'detune': 0.1, 'detuneRange': 0.3},
    'electricGuitar': {'data': null, 'low': 38, 'knockLow': 38, 'detune': 0.1, 'detuneRange': 0.3},
    'banjo': {'data': null, 'low': 48, 'knockLow': 48, 'detune': 0.1, 'detuneRange': 0.3},
    'harpsichord': {'data': null, 'low': 29, 'knockLow': 29, 'detune': 0.1, 'detuneRange': 0.3},
    'harp': {'data': null, 'low': 24, 'knockLow': 24, 'detune': 0.1, 'detuneRange': 0.3},
    'pizzicato': {'data': null, 'low': 36, 'knockLow': 36, 'detune': 0.1, 'detuneRange': 0.3},
    'sitar': {'data': null, 'low': 53, 'knockLow': 53, 'detune': 0.1, 'detuneRange': 0.3}
};


// The dynamics - a note's volume chooses its dynamic (its tone - a louder note is brighter, and it's struck or plucked
// harder): pp (0), mf (1), or ff (2), or between them. A song's volumes are its mix, so the typical volume of an
// instrument's notes ("volumeMf") plays mf, and each doubling of the volume is a dynamic louder.
const volumeMf = 0.4;
const dynamicMin = 0.3;
const dynamicSteps = 4;


// A note's longest time (seconds), the level below its peak that it ends at (dB), and the time that its end fades over
// (seconds)
const noteSecondsMax = 8;
const noteEndLevel = -60;
const noteEndFade = 0.2;


// The knock (a piano's hammer's, a guitar's pluck's) - its longest time (seconds), its attack (seconds), and its
// third-octave bands' centers (Hz)
const knockSeconds = 0.4;
const knockAttack = 0.001;
const knockBands = Array.from({'length': 25}, (unused, ix) => 50 * 2 ** (ix / 3));


// The frequency above which a note's tilt brightens (or darkens) its partials (Hz)
const tiltFrequency = 1000;


/**
 * Get a note's dynamic for its volume - from 0 (pp) through 1 (mf) to 2 (ff), in steps (so that a song has few
 * different dynamics of a note to synthesize)
 *
 * @param {number} volume - The note's volume, from 0 to 1
 * @returns {number} The dynamic
 */
export function measuredDynamic(volume) {
    const position = 1 + Math.log2(Math.max(volume, 1e-3) / volumeMf);
    const clamped = Math.min(Math.max(position, dynamicMin), 2);
    return Math.round(clamped * dynamicSteps) / dynamicSteps;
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
 * Is a measured instrument held - are its notes held for as long as they're played, rather than fading?
 *
 * @param {string} instrumentName - The measured instrument's name (see
 *     [measuredSamples]{@link module:lib/measured.measuredSamples})
 * @returns {boolean} True if the instrument is held
 */
export function measuredIsHeld(instrumentName) {
    return instrumentName === 'organ' || Object.hasOwn(measuredHeldInstruments, instrumentName);
}


// The instruments whose data isn't its own module's - each one's modules' names, and its data of theirs: the drums'
// ("drums"), an accordion's (the harmonica's), a section's (its instruments'), and the computed instruments' - none
const measuredSources = {
    'accordion': [['harmonica'], (harmonicaData) => harmonicaData],
    'brass': [['trombone', 'trumpet'], brassData],
    'drums': [['drum'], (drumData) => drumData],
    'electricPiano': [[], () => null],
    'organ': [[], () => null],
    'strings': [['cello', 'viola', 'violin'], stringsData]
};


// The loaded data of the drums ("drums") and of the struck instruments, by name - a plucked or a held instrument's is its
// instrument's "data"
const loadedOthers = {};


// The instruments' data, as they're loaded - each instrument's promise
const loadedPromises = {};


/**
 * Load measured instruments' data - an instrument's notes are synthesized from its data, which is imported when it's
 * first loaded (a module of tens of kilobytes - a song plays only a few instruments). A note of an instrument that isn't
 * loaded can't be synthesized.
 *
 * @async
 * @param {?string[]} [names = null] - The names - measured instruments' (see
 *     [measuredSamples]{@link module:lib/measured.measuredSamples}), and "drums" for the measured drums' - or null, for
 *     all of them (see [measuredNames]{@link module:lib/measured.measuredNames})
 */
export async function measuredLoad(names = null) {
    await Promise.all((names ?? measuredNames).map((name) => {
        loadedPromises[name] ??= (async () => {
            const [moduleNames, dataOf] = measuredSources[name] ?? [[name], (data) => data];
            const data = dataOf(...await Promise.all(moduleNames.map((moduleName) => {
                dataPromises[moduleName] ??= dataModules[moduleName]();
                return dataPromises[moduleName];
            })));
            const instrument = measuredInstruments[name] ?? measuredHeldInstruments[name] ?? null;
            if (instrument !== null) {
                instrument.data = data;
            } else {
                loadedOthers[name] = data;
            }
        })();
        return loadedPromises[name];
    }));
}


// Get an instrument's (or the drums') loaded data
function loadedData(name) {
    const data = (measuredInstruments[name] ?? measuredHeldInstruments[name] ?? null)?.data ?? loadedOthers[name] ?? null;
    if (data === null) {
        throw new Error(`The "${name}" data isn't loaded - see measuredLoad`);
    }
    return data;
}


/**
 * Synthesize a measured instrument's note - the samples of the note, struck or plucked, that ring until it fades away (a
 * note that's released is damped by its envelope). The note is synthesized from measurements of a real instrument's
 * notes (see [measuredInstruments]{@link module:lib/measured.measuredInstruments}):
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
 * A held instrument's note (see [measuredHeldInstruments]{@link module:lib/measured.measuredHeldInstruments}) is held for
 * as long as it's synthesized: its harmonics, which rise at their attacks, waver, and move with its vibrato (as a body's
 * resonances move them), and its bow's noise, which is louder at its attack. The organ's note ("organ") is a tonewheel
 * organ's (see [organSamples]{@link module:lib/organ.organSamples}) - held, too, and the same at any dynamic. The electric
 * piano's note ("electricPiano") is a Rhodes's tine's (see
 * [electricPianoSamples]{@link module:lib/electricPiano.electricPianoSamples}). A struck
 * instrument's note (see [measuredStruckInstruments]{@link module:lib/measured.measuredStruckInstruments}) is the hit of
 * its nearest recorded note, at the nearest of its three dynamics, transposed.
 *
 * @param {string} instrumentName - The measured instrument's name - one of
 *     [measuredInstruments]{@link module:lib/measured.measuredInstruments} or
 *     [measuredHeldInstruments]{@link module:lib/measured.measuredHeldInstruments} or
 *     [measuredStruckInstruments]{@link module:lib/measured.measuredStruckInstruments}, or "organ" or "electricPiano"
 * @param {number} noteNumber - The MIDI note number (a note outside the instrument's data is the nearest's, transposed)
 * @param {number} dynamic - The note's dynamic, from 0 (pp) through 1 (mf) to 2 (ff) - see
 *     [measuredDynamic]{@link module:lib/measured.measuredDynamic}
 * @param {number} sampleRate - The sample rate (Hz)
 * @param {Object} [options = {}] - The options
 * @param {number} [options.decay = 1] - How much faster the note's partials fade than the measured instrument's (a
 *     shorter string's - a mandolin's, say)
 * @param {?number} [options.detune = null] - The detune of the note's two sounds from each other (cents) - null for a
 *     tuned instrument's (each note's own)
 * @param {?number} [options.seconds = null] - The most seconds of the note that are synthesized - null for all of it,
 *     until it fades away (eight seconds of a held note). A note that's released sooner needs only its start.
 * @param {number} [options.tilt = 0] - How much brighter the note's partials are above 1 kHz (dB per octave) - a
 *     brighter instrument than the measured one's (a steel-string guitar's, say)
 * @returns {Float32Array} The samples - as many as the note's, or as the seconds', whichever is fewer
 */
export function measuredSamples(
    instrumentName, noteNumber, dynamic, sampleRate, {decay = 1, detune = null, seconds = null, tilt = 0} = {}
) {
    if (instrumentName === 'organ') {
        return organSamples(noteNumber, sampleRate, seconds ?? noteSecondsMax);
    }
    if (instrumentName === 'electricPiano') {
        return electricPianoSamples(noteNumber, dynamic, sampleRate, seconds ?? noteSecondsMax);
    }
    if (Object.hasOwn(measuredHeldInstruments, instrumentName)) {
        const data = loadedData(instrumentName);
        return heldSamples(measuredHeldInstruments[instrumentName], data, noteNumber, dynamic, sampleRate, seconds ?? noteSecondsMax);
    }
    if (measuredStruckInstruments.includes(instrumentName)) {
        return struckSamples(instrumentName, noteNumber, dynamic, sampleRate, seconds ?? noteSecondsMax);
    }
    const instrument = measuredInstruments[instrumentName];
    const data = loadedData(instrumentName);
    const {low} = instrument;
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
    const stringsCents = detune ?? instrument.detune + instrument.detuneRange * ((noteNumber * 0.618034) % 1);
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
    addKnock(samples, instrument, dataNote, dynamic, sampleRate, scale);

    // The note's end fades
    const fadeLength = Math.min(length, Math.ceil(noteEndFade * sampleRate));
    for (let ix = 0; ix < fadeLength; ix++) {
        samples[length - 1 - ix] *= ix / fadeLength;
    }
    return samples;
}


// Add a note's knock to its samples - noise in each third-octave band (a two-pole resonator's, normalized), at the band's
// level, fading. The noise is the note's own, the same each time (a xorshift generator, seeded by the note).
function addKnock(samples, instrument, noteNumber, dynamic, sampleRate, scale) {
    let state = 0x9e3779b9 ^ (noteNumber * 0x85ebca6b);
    const {knocks, knockOffsets} = instrument.data;
    const ixLow = Math.min(Math.floor(dynamic), 1);
    const fraction = dynamic - ixLow;
    const [low, high] = [knocks[ixLow], knocks[ixLow + 1]];
    const knockLevel = (knock) => knock.level[0] + knock.level[1] * (Math.max(noteNumber, instrument.knockLow) - 60);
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


// The string section's data - each note is its section's: the cellos' below G3, the violas' below G4, and the violins'
// from G4 (to C7)
const stringsViolas = 55;
const stringsViolins = 67;
const stringsHigh = 96;
function stringsData(celloData, violaData, violinData) {
    return {
        'low': celloData.low,
        'notes': Array.from({'length': stringsHigh - celloData.low + 1}, (unused, ix) => {
            const noteNumber = celloData.low + ix;
            const data = noteNumber < stringsViolas ? celloData : (noteNumber < stringsViolins ? violaData : violinData);
            return data.notes[noteNumber - data.low];
        })
    };
}


// The brass section's data - its trombones' notes below Bb3, and its trumpets' from Bb3 to Eb6
const brassTrumpets = 58;
const brassHigh = 87;
function brassData(tromboneData, trumpetData) {
    return {
        'low': tromboneData.low,
        'notes': Array.from({'length': brassHigh - tromboneData.low + 1}, (unused, ix) => {
            const noteNumber = tromboneData.low + ix;
            const data = noteNumber < brassTrumpets ? tromboneData : trumpetData;
            return data.notes[noteNumber - data.low];
        })
    };
}


/**
 * The measured held instruments - each is synthesized from measurements of a real instrument's held (bowed, blown, or
 * piped) notes (its "data" - see lib/celloData.js, lib/violinData.js, lib/harmonicaData.js, lib/saxophoneData.js,
 * lib/fluteData.js, lib/trumpetData.js, lib/tromboneData.js, lib/clarinetData.js, lib/tubaData.js,
 * lib/frenchHornData.js, lib/oboeData.js, lib/bassoonData.js, and lib/pipeOrganData.js): its notes' attacks at pp, mf,
 * and ff (seconds - each harmonic's attack is measured relative to its note's, and a note's is shorter than its
 * recording's, whose player swelled into it), its harmonics' "ratio" (to the note's frequency - 1, but a pipe organ's,
 * whose 16' pipes sound an octave below its notes: its harmonics are of half the note's frequency), and its vibrato -
 * its "rate" (Hz), its pitch's "depth" (cents), the "delay" (seconds) before it starts, the time that it fades in over
 * ("fade", seconds), its "pulse" (how much louder and brighter it makes the note, together - the fundamental's and the
 * other harmonics' levels, dB, as a harmonica player's throat does), and its "resonance" (how much it moves the
 * harmonics' levels each its own way, at 2 kHz and above - dB RMS, as a string instrument's body's resonances do). A
 * bowed instrument's recordings have no vibrato, so its vibrato is its own; a harmonica's is measured, and a
 * saxophone's - its recordings have none - is a player's jaw's, a flute's is its player's breath's (louder and
 * brighter, with a little pitch), a trumpet's, a trombone's, and a tuba's are slight and late, a clarinet, a French
 * horn, and a pipe organ have none, and an oboe's and a bassoon's are a player's breath's. A pipe organ's pp is its
 * quiet registration (a stopped flute), and its mf and ff its loud (a principal chorus). An accordion is the
 * harmonica's reeds, three to a note, musette-tuned (a section, whose reeds beat). A section (a choir) is several
 * players of the same notes (its "singers"), each detuned (cents), starting late (its "delay", seconds), with its own
 * vibrato's rate (a fraction of the instrument's) and phase (turns), and its own "color" (its harmonics' levels vary
 * from the note's, dB RMS) - an instrument that's one player has no section (null). The choir's data isn't measured,
 * but computed (see lib/choirData.js). The string section's data is its cellos' (below G3), its violas' (see
 * lib/violaData.js - below G4), and its violins'; the brass section's is its trombones' (below Bb3) and its trumpets'.
 * An instrument's data is null until it's loaded (see [measuredLoad]{@link module:lib/measured.measuredLoad}).
 *
 * @type {Object}
 */
export const measuredHeldInstruments = {
    'accordion': {
        'data': null, 'attacks': [0.06, 0.04, 0.025], 'ratio': 1,
        'vibrato': {'rate': 5, 'depth': 0, 'delay': 0, 'fade': 0.4, 'pulse': [0, 0], 'resonance': 0},
        'section': {
            'singers': [
                {'detune': 0, 'delay': 0, 'rate': 1, 'phase': 0},
                {'detune': 14, 'delay': 0.004, 'rate': 1, 'phase': 0},
                {'detune': -12, 'delay': 0.007, 'rate': 1, 'phase': 0}
            ],
            'color': 1
        }
    },
    'bassoon': {
        'data': null, 'attacks': [0.07, 0.045, 0.03], 'ratio': 1,
        'vibrato': {'rate': 5, 'depth': 6, 'delay': 0.35, 'fade': 0.4, 'pulse': [0.3, 0.5], 'resonance': 1},
        'section': null
    },
    'brass': {
        'data': null, 'attacks': [0.07, 0.04, 0.025], 'ratio': 1,
        'vibrato': {'rate': 5, 'depth': 4, 'delay': 0.4, 'fade': 0.5, 'pulse': [0.3, 0.5], 'resonance': 1},
        'section': {
            'singers': [
                {'detune': -5, 'delay': 0, 'rate': 0.96, 'phase': 0},
                {'detune': 4, 'delay': 0.015, 'rate': 1.05, 'phase': 0.4},
                {'detune': 8, 'delay': 0.008, 'rate': 1, 'phase': 0.75}
            ],
            'color': 1.5
        }
    },
    'cello': {
        'data': null, 'attacks': [0.12, 0.08, 0.05], 'ratio': 1,
        'vibrato': {'rate': 5.3, 'depth': 14, 'delay': 0.2, 'fade': 0.4, 'pulse': [0, 0], 'resonance': 5},
        'section': null
    },
    'choir': {
        'data': null, 'attacks': [0.2, 0.12, 0.07], 'ratio': 1,
        'vibrato': {'rate': 5.5, 'depth': 20, 'delay': 0.25, 'fade': 0.5, 'pulse': [0, 0], 'resonance': 3},
        'section': {
            'singers': [
                {'detune': -7, 'delay': 0, 'rate': 0.94, 'phase': 0},
                {'detune': 5, 'delay': 0.025, 'rate': 1.07, 'phase': 0.3},
                {'detune': -2, 'delay': 0.045, 'rate': 1.01, 'phase': 0.6},
                {'detune': 9, 'delay': 0.015, 'rate': 0.97, 'phase': 0.85}
            ],
            'color': 2
        }
    },
    'clarinet': {
        'data': null, 'attacks': [0.07, 0.045, 0.03], 'ratio': 1,
        'vibrato': {'rate': 5, 'depth': 0, 'delay': 0, 'fade': 0.4, 'pulse': [0, 0], 'resonance': 0},
        'section': null
    },
    'flute': {
        'data': null, 'attacks': [0.09, 0.06, 0.04], 'ratio': 1,
        'vibrato': {'rate': 5, 'depth': 6, 'delay': 0.25, 'fade': 0.4, 'pulse': [1.5, 2], 'resonance': 0},
        'section': null
    },
    'frenchHorn': {
        'data': null, 'attacks': [0.1, 0.06, 0.04], 'ratio': 1,
        'vibrato': {'rate': 5, 'depth': 0, 'delay': 0, 'fade': 0.4, 'pulse': [0, 0], 'resonance': 0},
        'section': null
    },
    'harmonica': {
        'data': null, 'attacks': [0.08, 0.05, 0.03], 'ratio': 1,
        'vibrato': {'rate': 5, 'depth': 2, 'delay': 0.3, 'fade': 0.4, 'pulse': [1.2, 2.5], 'resonance': 0},
        'section': null
    },
    'mutedTrumpet': {
        'data': null, 'attacks': [0.06, 0.035, 0.02], 'ratio': 1,
        'vibrato': {'rate': 5.5, 'depth': 4, 'delay': 0.5, 'fade': 0.5, 'pulse': [0.3, 0.5], 'resonance': 1},
        'section': null
    },
    'oboe': {
        'data': null, 'attacks': [0.06, 0.04, 0.025], 'ratio': 1,
        'vibrato': {'rate': 5.5, 'depth': 10, 'delay': 0.3, 'fade': 0.4, 'pulse': [0.5, 1], 'resonance': 1},
        'section': null
    },
    'pipeOrgan': {
        'data': null, 'attacks': [0.1, 0.12, 0.12], 'ratio': 0.5,
        'vibrato': {'rate': 5, 'depth': 0, 'delay': 0, 'fade': 0.4, 'pulse': [0, 0], 'resonance': 0},
        'section': null
    },
    'saxophone': {
        'data': null, 'attacks': [0.1, 0.06, 0.035], 'ratio': 1,
        'vibrato': {'rate': 5.2, 'depth': 14, 'delay': 0.3, 'fade': 0.4, 'pulse': [0.5, 1], 'resonance': 2},
        'section': null
    },
    'strings': {
        'data': null, 'attacks': [0.16, 0.1, 0.06], 'ratio': 1,
        'vibrato': {'rate': 5.5, 'depth': 12, 'delay': 0.2, 'fade': 0.4, 'pulse': [0, 0], 'resonance': 5},
        'section': {
            'singers': [
                {'detune': -6, 'delay': 0, 'rate': 0.95, 'phase': 0},
                {'detune': 4, 'delay': 0.02, 'rate': 1.06, 'phase': 0.35},
                {'detune': -2, 'delay': 0.035, 'rate': 1, 'phase': 0.65},
                {'detune': 8, 'delay': 0.012, 'rate': 0.97, 'phase': 0.9}
            ],
            'color': 2
        }
    },
    'trombone': {
        'data': null, 'attacks': [0.08, 0.05, 0.03], 'ratio': 1,
        'vibrato': {'rate': 5, 'depth': 6, 'delay': 0.4, 'fade': 0.5, 'pulse': [0.3, 0.5], 'resonance': 1},
        'section': null
    },
    'trumpet': {
        'data': null, 'attacks': [0.06, 0.035, 0.02], 'ratio': 1,
        'vibrato': {'rate': 5.5, 'depth': 8, 'delay': 0.4, 'fade': 0.5, 'pulse': [0.3, 0.5], 'resonance': 1},
        'section': null
    },
    'tuba': {
        'data': null, 'attacks': [0.1, 0.07, 0.05], 'ratio': 1,
        'vibrato': {'rate': 4.5, 'depth': 3, 'delay': 0.5, 'fade': 0.5, 'pulse': [0.2, 0.3], 'resonance': 0},
        'section': null
    },
    'violin': {
        'data': null, 'attacks': [0.1, 0.07, 0.04], 'ratio': 1,
        'vibrato': {'rate': 5.8, 'depth': 16, 'delay': 0.15, 'fade': 0.35, 'pulse': [0, 0], 'resonance': 5},
        'section': null
    },
    'whistle': {
        'data': null, 'attacks': [0.05, 0.035, 0.025], 'ratio': 1,
        'vibrato': {'rate': 5, 'depth': 4, 'delay': 0.3, 'fade': 0.4, 'pulse': [1, 1.5], 'resonance': 0},
        'section': null
    }
};


// A held note's harmonics are computed in blocks of samples - each harmonic's level is ramped across a block
const heldBlock = 32;


// The natural logarithm of an amplitude's ratio, per decibel
const heldDecibelScale = Math.LN10 / 20;


// A held note's harmonics' fluctuation - its time constant (seconds) and its scale (of the measured fluctuation)
const heldFluctuationTime = 0.05;
const heldFluctuationScale = 0.4;

// A held note's pitch wander - its RMS (cents) and its time constant (seconds)
const heldWander = 1.5;
const heldWanderTime = 0.25;

// The frequency (Hz) at and above which a held note's vibrato moves its harmonics' levels by its resonance (less, below)
const heldVibratoFrequency = 2000;

// The lowest noise band's center (Hz), and the time constant of a held note's attack noise (of its attack)
const heldBandLow = 50;
const heldAttackNoiseTime = 0.4;

// The levels below which a held note's harmonics (at its top) and its noise bands are left out (dB, of the note's)
const heldHarmonicFloor = -60;
const heldNoiseFloor = -70;

// The time that a held note's noise rises over (seconds)
const heldNoiseRise = 0.01;

// A held note's end's fade (seconds), and its scale (its harmonics' total amplitude)
const heldEndFade = 0.02;
const heldScale = 0.25;


// A held note's measurements at a dynamic - between its measurements at the two dynamics around it (in dB). The noise
// bands are the bands from the lowest band of either.
function heldMeasurements(noteData, dynamic) {
    const ixLow = Math.min(Math.floor(dynamic), 1);
    const fraction = dynamic - ixLow;
    const [low, high] = [noteData[ixLow], noteData[ixLow + 1]];
    const between = (lowValues, highValues) => lowValues.map((value, ix) => value + (highValues[ix] - value) * fraction);
    const bandFirst = Math.min(low[3], high[3]);
    const bands = (entry, ixValues) => {
        const values = new Array(entry[3] - bandFirst).fill(-99);
        return [...values, ...entry[ixValues]];
    };
    const noiseLow = bands(low, 4);
    const noiseHigh = bands(high, 4);
    const count = Math.min(noiseLow.length, noiseHigh.length);
    return {
        'levels': between(low[0], high[0]),
        'attacks': between(low[1], high[1]),
        'fluctuations': between(low[2], high[2]),
        bandFirst,
        'noise': between(noiseLow.slice(0, count), noiseHigh.slice(0, count)),
        'attackNoise': between(bands(low, 5).slice(0, count), bands(high, 5).slice(0, count))
    };
}


// A held note's random numbers - a xorshift generator, seeded by the note, so that a note is the same each time
function heldRandom(seed) {
    let state = (0x9e3779b9 ^ (seed * 0x85ebca6b)) >>> 0;
    const next = () => {
        state ^= state << 13;
        state ^= state >>> 17;
        state ^= state << 5;
        return state;
    };
    const uniform = () => (next() >>> 0) / 0x100000000;
    // Approximately normal - the sum of four uniforms, of variance 1
    const normal = () => (uniform() + uniform() + uniform() + uniform() - 2) * Math.sqrt(3);
    return {next, uniform, normal};
}


// Add a player's harmonics of a held note to its samples - they rise at their attacks, waver, and move with the
// vibrato. They're summed by the recurrence sin((n + 1)x) = 2cos(x)sin(nx) - sin((n - 1)x), so that their pitch moves
// freely. A player of a section is detuned, starts late (its "delay", seconds), has its own vibrato's rate (a fraction of
// the instrument's) and phase (turns), and its own color - its harmonics' levels vary from the note's (dB RMS).
function heldHarmonics(samples, instrument, measurements, noteNumber, attack, sampleRate, random, singer, gain, color) {
    const {ratio, vibrato} = instrument;
    const frequency = ratio * 440 * 2 ** ((noteNumber - 69) / 12 + singer.detune / 1200);
    const offset = Math.min(samples.length, Math.round(singer.delay * sampleRate));
    const length = samples.length - offset;

    // The harmonics below the Nyquist frequency, at the vibrato's highest
    const highest = frequency * 2 ** ((vibrato.depth + 3 * heldWander) / 1200);
    const audible = measurements.levels.findLastIndex((level) => level >= heldHarmonicFloor) + 1;
    const count = Math.min(audible, Math.floor(0.45 * sampleRate / highest));
    const amplitudes = measurements.levels.slice(0, count).map((level) => (
        gain * heldScale * 10 ** ((level + (color === 0 ? 0 : color * random.normal())) / 20)
    ));
    const rises = measurements.attacks.slice(0, count).map((tenths) => Math.max(0.01, 0.2 * tenths * attack));
    const sigmas = measurements.fluctuations.slice(0, count).map((fluctuation) => heldFluctuationScale * fluctuation);
    const slopes = amplitudes.map((unused, ix) => (
        random.normal() * vibrato.resonance * Math.min(1, (ix + 1) * frequency / heldVibratoFrequency) +
            vibrato.pulse[Math.min(ix, 1)]
    ));

    // The harmonics, a block at a time
    const fluctuationRho = Math.exp(-heldBlock / (heldFluctuationTime * sampleRate));
    const fluctuationKick = Math.sqrt(1 - fluctuationRho * fluctuationRho);
    const fluctuations = amplitudes.map(() => random.normal());
    const wanderRho = Math.exp(-heldBlock / (heldWanderTime * sampleRate));
    const wanderKick = Math.sqrt(1 - wanderRho * wanderRho);
    let wander = random.normal();
    const current = new Float64Array(count);
    const steps = new Float64Array(count);
    let phase = 0;
    let vibratoPhase = 2 * Math.PI * singer.phase;
    const vibratoTurn = 2 * Math.PI * vibrato.rate * singer.rate / sampleRate;
    for (let blockStart = 0; blockStart < length; blockStart += heldBlock) {
        const blockEnd = Math.min(blockStart + heldBlock, length);
        const time = blockEnd / sampleRate;
        const vibratoAmount = Math.min(1, Math.max(0, (time - vibrato.delay) / vibrato.fade));
        const vibratoLevel = vibratoAmount * Math.sin(vibratoPhase + vibratoTurn * (blockEnd - blockStart));
        for (let ix = 0; ix < count; ix++) {
            fluctuations[ix] = fluctuations[ix] * fluctuationRho + fluctuationKick * random.normal();
            const rise = time >= rises[ix] ? 1 : Math.sin(0.5 * Math.PI * time / rises[ix]) ** 2;
            const level = sigmas[ix] * fluctuations[ix] + slopes[ix] * vibratoLevel;
            steps[ix] = (amplitudes[ix] * rise * Math.exp(heldDecibelScale * level) - current[ix]) / (blockEnd - blockStart);
        }
        wander = wander * wanderRho + wanderKick * random.normal();

        // The block's pitch - the vibrato's and the wander's at its middle - turns the phase by a rotation each sample
        // (its sine and its cosine, set exactly at the block's start)
        const blockLength = blockEnd - blockStart;
        const cents = vibrato.depth * vibratoAmount * Math.sin(vibratoPhase + vibratoTurn * 0.5 * blockLength) + heldWander * wander;
        const turn = 2 * Math.PI * frequency * 2 ** (cents / 1200) / sampleRate;
        const [cosTurn, sinTurn] = [Math.cos(turn), Math.sin(turn)];
        vibratoPhase += vibratoTurn * blockLength;
        let sine = Math.sin(phase + turn);
        let cosine = Math.cos(phase + turn);
        phase = (phase + turn * blockLength) % (2 * Math.PI);

        // Four samples at a time - their recurrences are independent, so they're computed together, and quickly
        let ixSample = blockStart;
        for (; ixSample + 4 <= blockEnd; ixSample += 4) {
            const sine1 = sine * cosTurn + cosine * sinTurn;
            const cosine1 = cosine * cosTurn - sine * sinTurn;
            const sine2 = sine1 * cosTurn + cosine1 * sinTurn;
            const cosine2 = cosine1 * cosTurn - sine1 * sinTurn;
            const sine3 = sine2 * cosTurn + cosine2 * sinTurn;
            const cosine3 = cosine2 * cosTurn - sine2 * sinTurn;
            const twice0 = 2 * cosine;
            const twice1 = 2 * cosine1;
            const twice2 = 2 * cosine2;
            const twice3 = 2 * cosine3;
            let previous0 = 0;
            let previous1 = 0;
            let previous2 = 0;
            let previous3 = 0;
            let current0 = sine;
            let current1 = sine1;
            let current2 = sine2;
            let current3 = sine3;
            let sum0 = 0;
            let sum1 = 0;
            let sum2 = 0;
            let sum3 = 0;
            for (let ix = 0; ix < count; ix++) {
                const step = steps[ix];
                const amplitude = current[ix];
                sum0 += (amplitude + step) * current0;
                sum1 += (amplitude + 2 * step) * current1;
                sum2 += (amplitude + 3 * step) * current2;
                sum3 += (amplitude + 4 * step) * current3;
                current[ix] = amplitude + 4 * step;
                const next0 = twice0 * current0 - previous0;
                const next1 = twice1 * current1 - previous1;
                const next2 = twice2 * current2 - previous2;
                const next3 = twice3 * current3 - previous3;
                previous0 = current0;
                previous1 = current1;
                previous2 = current2;
                previous3 = current3;
                current0 = next0;
                current1 = next1;
                current2 = next2;
                current3 = next3;
            }
            samples[offset + ixSample] += sum0;
            samples[offset + ixSample + 1] += sum1;
            samples[offset + ixSample + 2] += sum2;
            samples[offset + ixSample + 3] += sum3;
            sine = sine3 * cosTurn + cosine3 * sinTurn;
            cosine = cosine3 * cosTurn - sine3 * sinTurn;
        }

        // The block's last samples, one at a time
        for (; ixSample < blockEnd; ixSample++) {
            const twiceCos = 2 * cosine;
            let sinPrevious = 0;
            let sinCurrent = sine;
            let sum = 0;
            for (let ix = 0; ix < count; ix++) {
                current[ix] += steps[ix];
                sum += current[ix] * sinCurrent;
                const sinNext = twiceCos * sinCurrent - sinPrevious;
                sinPrevious = sinCurrent;
                sinCurrent = sinNext;
            }
            samples[offset + ixSample] += sum;
            const sineNext = sine * cosTurn + cosine * sinTurn;
            cosine = cosine * cosTurn - sine * sinTurn;
            sine = sineNext;
        }
    }
}


// The singer of a held instrument that has no section - its one player
const heldSoloist = {'detune': 0, 'delay': 0, 'rate': 1, 'phase': 0};


// Synthesize a held instrument's note - its harmonics, which rise at their attacks, waver, and move with the vibrato, and
// its bow's (or breath's) noise, which is louder at its attack. A section's note is each of its players' harmonics,
// summed, and its noise.
function heldSamples(instrument, data, noteNumber, dynamic, sampleRate, seconds) {
    const {attacks, section} = instrument;
    const dataNote = Math.min(Math.max(noteNumber, data.low), data.low + data.notes.length - 1);
    const measurements = heldMeasurements(data.notes[dataNote - data.low], dynamic);
    const random = heldRandom(noteNumber * 16 + Math.round(dynamic * 4));
    const length = Math.ceil(seconds * sampleRate);
    const samples = new Float32Array(length);

    // The note's attack - between the attacks of the dynamics around it
    const ixAttack = Math.min(Math.floor(dynamic), 1);
    const attack = attacks[ixAttack] + (attacks[ixAttack + 1] - attacks[ixAttack]) * (dynamic - ixAttack);

    // The players' harmonics - the first's random numbers are the note's, and each other's its own
    if (section === null) {
        heldHarmonics(samples, instrument, measurements, noteNumber, attack, sampleRate, random, heldSoloist, 1, 0);
    } else {
        const gain = 1 / Math.sqrt(section.singers.length);
        section.singers.forEach((singer, ixSinger) => {
            const singerRandom = ixSinger === 0 ? random : heldRandom(noteNumber * 16 + Math.round(dynamic * 4) + 7919 * ixSinger);
            heldHarmonics(samples, instrument, measurements, noteNumber, attack, sampleRate, singerRandom, singer, gain, section.color);
        });
    }

    // The bow's noise - each third-octave band's (a two-pole resonator's, normalized to an RMS of 1, for uniform noise of
    // variance 1/3), from its attack level to its level while the bow is drawn. The bands filter one white noise.
    const white = new Float32Array(length);
    for (let ixSample = 0; ixSample < length; ixSample++) {
        white[ixSample] = (random.next() | 0) / 0x80000000;
    }
    const attackNoiseTime = heldAttackNoiseTime * attack;
    const attackShrink = Math.exp(-1 / (attackNoiseTime * sampleRate));
    const attackLength = Math.min(length, Math.ceil(8 * attackNoiseTime * sampleRate));
    const riseLength = Math.min(attackLength, Math.ceil(heldNoiseRise * sampleRate));
    measurements.noise.forEach((level, ixBand) => {
        const center = heldBandLow * 2 ** ((measurements.bandFirst + ixBand) / 3);
        if (center >= 0.45 * sampleRate || Math.max(level, measurements.attackNoise[ixBand]) < heldNoiseFloor) {
            return;
        }
        const width = center * (2 ** (1 / 6) - 2 ** (-1 / 6));
        const radius = Math.exp(-Math.PI * width / sampleRate);
        const a1 = 2 * radius * Math.cos(2 * Math.PI * center / sampleRate);
        const a2 = -radius * radius;
        const norm = 1 / Math.sqrt((1 - a2) / ((1 + a2) * ((1 - a2) ** 2 - a1 * a1)) / 3);
        const amplitude = norm * heldScale * 10 ** (level / 20);
        let excess = Math.max(0, norm * heldScale * 10 ** (measurements.attackNoise[ixBand] / 20) - amplitude);
        let y1 = 0;
        let y2 = 0;

        // The attack - the noise rises, and its excess fades - and then the noise while the bow is drawn
        for (let ixSample = 0; ixSample < attackLength; ixSample++) {
            const value = white[ixSample] + a1 * y1 + a2 * y2;
            y2 = y1;
            y1 = value;
            samples[ixSample] += value * (amplitude + excess) * Math.min(1, ixSample / riseLength);
            excess *= attackShrink;
        }
        for (let ixSample = attackLength; ixSample < length; ixSample++) {
            const value = white[ixSample] + a1 * y1 + a2 * y2;
            y2 = y1;
            y1 = value;
            samples[ixSample] += value * amplitude;
        }
    });

    // The note's end fades
    const fadeLength = Math.min(length, Math.ceil(heldEndFade * sampleRate));
    for (let ix = 0; ix < fadeLength; ix++) {
        samples[length - 1 - ix] *= ix / fadeLength;
    }
    return samples;
}


// The measured drum hits - their longest time (seconds), the level below their loudest that they end at (dB), the
// longest time that their end fades over (seconds), and their noise bands' lowest center (Hz)
const hitSecondsMax = 2;
const hitEndLevel = -60;
const hitEndFade = 1;
const hitBandLow = 25;


/**
 * The measured drum sounds' names (e.g. "kick") - see lib/drumData.js
 *
 * @type {string[]}
 */
export const measuredDrums = [
    'kick', 'snare', 'rim', 'brushSnare', 'hihat', 'openHihat', 'lowTom', 'midTom', 'highTom', 'crash', 'ride', 'rideBell', 'shaker',
    'tambourine', 'triangle', 'clap', 'cowbell', 'claves', 'woodblock', 'highConga', 'lowConga', 'highBongo', 'lowBongo', 'guiro',
    'timbale'
];


/**
 * The longest time of a measured drum hit, in seconds
 *
 * @type {number}
 */
export const measuredHitSeconds = hitSecondsMax;


/**
 * Get a drum hit's dynamic for its volume - 0 (soft), 1 (medium), or 2 (hard). A drum's hits are its recordings' - a
 * louder hit is another hit, as a sampled drum kit's is.
 *
 * @param {number} volume - The hit's volume, from 0 to 1
 * @returns {number} The dynamic
 */
export function measuredHitDynamic(volume) {
    return Math.round(measuredDynamic(volume));
}


/**
 * Synthesize a measured drum hit - the samples of the hit, until it fades away. The hit is synthesized from
 * measurements of a real drum kit's hits (see lib/drumData.js):
 *
 * - its tones - the drum's or the cymbal's resonances, each a sinusoid (starting at zero) that fades fast, and then
 *   slowly
 * - its noise - the stick's crack, the snare's wires, the cymbal's wash: noise in third-octave bands (each a two-pole
 *   resonator's, normalized), each rising to its peak and fading fast, and then slowly
 *
 * A drum's hits are as loud as each other (a hit's volume is its gain's), but a hard hit is brighter than a soft one.
 *
 * @param {string} drumName - The drum sound's name - one of
 *     [measuredDrums]{@link module:lib/measured.measuredDrums}
 * @param {number} dynamic - The hit's dynamic - 0 (soft), 1 (medium), or 2 (hard) - see
 *     [measuredHitDynamic]{@link module:lib/measured.measuredHitDynamic}
 * @param {number} sampleRate - The sample rate (Hz)
 * @returns {Float32Array} The samples
 */
export function measuredHitSamples(drumName, dynamic, sampleRate) {
    const [tones, bands] = loadedData('drums')[drumName][dynamic];

    // The hit's components - [kind, frequency, level, rise (seconds), first fade, knee, second fade]
    const components = [];
    for (let ix = 0; ix < tones.length; ix += 5) {
        const [frequency, level, fadeFirst, knee, fadeSecond] = tones.slice(ix, ix + 5);
        components.push(['tone', frequency, level, 0, fadeFirst, knee, fadeSecond]);
    }
    for (let ix = 0; ix < bands.length; ix += 6) {
        const [band, level, rise, fadeFirst, knee, fadeSecond] = bands.slice(ix, ix + 6);
        components.push(['noise', hitBandLow * 2 ** (band / 3), level, rise, fadeFirst, knee, fadeSecond]);
    }

    const seed = (measuredDrums.indexOf(drumName) * 3 + dynamic + 1) * 0x85ebca6b;
    return hitComponentsSamples(components, seed, sampleRate, hitSecondsMax, hitEndFade);
}


// Synthesize a hit's components - each [kind ("tone" or "noise"), frequency (Hz), level (dB), rise (seconds), first fade
// (dB per second), knee (seconds), second fade] - until they fade away, or for at most "secondsMax" seconds, the last
// "endFade" seconds fading. The noise is the hit's own, the same each time (a xorshift generator, seeded).
function hitComponentsSamples(components, seed, sampleRate, secondsMax, endFade) {
    // The hit's length - until its slowest component fades to its end level, or its longest
    const nyquist = 0.45 * sampleRate;
    const audible = components.filter(([, frequency]) => frequency < nyquist);
    const endLevel = Math.max(...audible.map(([, , level]) => level)) + hitEndLevel;
    let hitSeconds = 0;
    for (const [, , level, rise, fadeFirst, knee, fadeSecond] of audible) {
        const toEnd = level - endLevel;
        const firstSeconds = toEnd / -fadeFirst;
        const seconds = firstSeconds <= knee ? firstSeconds : knee + (toEnd + fadeFirst * knee) / -fadeSecond;
        hitSeconds = Math.max(hitSeconds, rise + seconds);
    }
    const length = Math.ceil(Math.min(hitSeconds, secondsMax) * sampleRate);
    const samples = new Float32Array(length);

    // Each component - its sinusoid or its band's noise, through its envelope
    let state = 0x9e3779b9 ^ seed;
    for (const [kind, frequency, level, rise, fadeFirst, knee, fadeSecond] of audible) {
        const riseLength = Math.max(1, Math.round(rise * sampleRate));
        const kneeLength = riseLength + Math.round(knee * sampleRate);
        const shrinkFirst = 10 ** (fadeFirst / 20 / sampleRate);
        const shrinkSecond = 10 ** (fadeSecond / 20 / sampleRate);
        const amplitude = 10 ** (level / 20);
        if (kind === 'tone') {
            // A decaying sinusoid - a complex number turned each sample
            const turn = 2 * Math.PI * frequency / sampleRate;
            const turnRe = Math.cos(turn);
            const turnIm = Math.sin(turn);
            let re = 1;
            let im = 0;
            let gain = amplitude;
            for (let ixSample = 0; ixSample < length; ixSample++) {
                samples[ixSample] += gain * im;
                const nextRe = re * turnRe - im * turnIm;
                im = re * turnIm + im * turnRe;
                re = nextRe;
                gain *= ixSample < kneeLength ? shrinkFirst : shrinkSecond;
            }
        } else {
            // The band's noise - a two-pole resonator's, normalized to an RMS of 1 (its variance, for uniform noise of
            // variance 1/3)
            const width = frequency * (2 ** (1 / 6) - 2 ** (-1 / 6));
            const radius = Math.exp(-Math.PI * width / sampleRate);
            const a1 = 2 * radius * Math.cos(2 * Math.PI * frequency / sampleRate);
            const a2 = -radius * radius;
            const variance = (1 - a2) / ((1 + a2) * ((1 - a2) ** 2 - a1 * a1)) / 3;
            let gain = amplitude / Math.sqrt(variance);
            let y1 = 0;
            let y2 = 0;
            for (let ixSample = 0; ixSample < length; ixSample++) {
                state ^= state << 13;
                state ^= state >>> 17;
                state ^= state << 5;
                const value = state / 0x80000000 + a1 * y1 + a2 * y2;
                y2 = y1;
                y1 = value;
                samples[ixSample] += gain * value * Math.min(1, (ixSample + 1) / riseLength);
                if (ixSample >= riseLength) {
                    gain *= ixSample < kneeLength ? shrinkFirst : shrinkSecond;
                }
            }
        }
    }

    // The hit's end fades
    const fadeLength = Math.min(Math.ceil(endFade * sampleRate), Math.ceil(length / 2));
    for (let ix = 0; ix < fadeLength; ix++) {
        samples[length - 1 - ix] *= ix / fadeLength;
    }
    return samples;
}


/**
 * The measured struck instruments' names - the mallets (e.g. "marimba"), whose notes are struck bars, tubes, tines, or
 * drumheads - see lib/marimbaData.js, and so on, a module for each - and the steel drum, whose notes are computed (see
 * lib/steelDrumData.js)
 *
 * @type {string[]}
 */
export const measuredStruckInstruments = [
    'marimba', 'xylophone', 'vibraphone', 'glockenspiel', 'bell', 'kalimba', 'timpani', 'musicBox', 'steelDrum'
];


// Synthesize a struck instrument's note - the hit of its nearest recorded note at its dynamic (the nearest of those that
// it was recorded at), its tones transposed (each is its ratio to the note's frequency) and its noise bands moved with
// it, a band (a third of an octave) for each four semitones. A note's hits are as loud as each other (a note's volume is
// its envelope's).
function struckSamples(instrumentName, noteNumber, dynamic, sampleRate, seconds) {
    const recordedHits = loadedData(instrumentName);
    const hitDynamic = recordedHits.reduce(
        (nearest, [, recordedDynamic]) => (Math.abs(recordedDynamic - dynamic) < Math.abs(nearest - dynamic) ? recordedDynamic : nearest),
        recordedHits[0][1]
    );
    const hits = recordedHits.filter(([, recordedDynamic]) => recordedDynamic === hitDynamic);
    const [recorded, , tones, bands] = hits.reduce(
        (nearest, hit) => (Math.abs(hit[0] - noteNumber) < Math.abs(nearest[0] - noteNumber) ? hit : nearest)
    );
    const frequency = 440 * 2 ** ((noteNumber - 69) / 12);
    const bandShift = Math.round((noteNumber - recorded) / 4);

    // The note's components - [kind, frequency, level, rise (seconds), first fade, knee, second fade]
    const components = [];
    for (let ix = 0; ix < tones.length; ix += 5) {
        const [ratio, level, fadeFirst, knee, fadeSecond] = tones.slice(ix, ix + 5);
        components.push(['tone', ratio * frequency, level, 0, fadeFirst, knee, fadeSecond]);
    }
    for (let ix = 0; ix < bands.length; ix += 6) {
        const [band, level, rise, fadeFirst, knee, fadeSecond] = bands.slice(ix, ix + 6);
        components.push(['noise', hitBandLow * 2 ** ((band + bandShift) / 3), level, rise, fadeFirst, knee, fadeSecond]);
    }

    const seed = ((measuredStruckInstruments.indexOf(instrumentName) * 128 + noteNumber) * 3 + hitDynamic + 1) * 0x9e3779b1;
    return hitComponentsSamples(components, seed, sampleRate, Math.min(seconds, noteSecondsMax), noteEndFade);
}


/**
 * The names of all that's loaded - the measured instruments (see
 * [measuredSamples]{@link module:lib/measured.measuredSamples}), and "drums", the measured drums
 *
 * @type {string[]}
 */
export const measuredNames = [
    ...Object.keys(measuredInstruments), ...Object.keys(measuredHeldInstruments), ...measuredStruckInstruments,
    ...Object.keys(measuredSources).filter((name) => !Object.hasOwn(measuredHeldInstruments, name))
];
