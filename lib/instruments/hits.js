// Licensed under the MIT License
// https://github.com/craigahobbs/plunk/blob/main/LICENSE

/** @module lib/instruments/hits */

import {hitDynamic, hitSecondsMax, noteDynamic, noteEndFade, noteSecondsMax} from './util.js';


// A hit - the level below its loudest that it ends at (dB), the longest time that a drum hit's end fades over (seconds),
// and its noise bands' lowest center (Hz)
const hitEndLevel = -60;
const hitEndFade = 1;
const hitBandLow = 25;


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
 * Create a drum kit - an instrument whose notes are its drums' hits: a note is a drum's name (e.g. "kick"), and its
 * dynamic is 0 (soft), 1 (medium), or 2 (hard). A hit is synthesized from measurements of a real drum's hit (its data),
 * until it fades away (two seconds at most):
 *
 * - its tones - the drum's or the cymbal's resonances, each a sinusoid (starting at zero) that fades fast, and then
 *   slowly
 * - its noise - the stick's crack, the snare's wires, the cymbal's wash: noise in third-octave bands (each a two-pole
 *   resonator's, normalized), each rising to its peak and fading fast, and then slowly
 *
 * A drum's hits are as loud as each other (a hit's volume is its gain's), but a hard hit is brighter than a soft one.
 *
 * @param {Object} data - The kit's data - each drum's hits, by its name: its soft, its medium, and its hard hit, each its
 *     tones and its noise bands
 * @returns {module:lib/instruments/index~Instrument}
 */
export function drumKit(data) {
    const drumNames = Object.keys(data);
    return {
        'settings': null,
        data,
        'held': false,
        'dynamic': hitDynamic,
        'samples': (drumName, dynamic, sampleRate) => {
            const [tones, bands] = data[drumName][dynamic];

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

            const seed = (drumNames.indexOf(drumName) * 3 + dynamic + 1) * 0x85ebca6b;
            return hitComponentsSamples(components, seed, sampleRate, hitSecondsMax, hitEndFade);
        }
    };
}


/**
 * Create a struck instrument - an instrument whose notes are struck bars', tubes', tines', or drumheads' (a mallet's),
 * which ring until they fade away (eight seconds at most). A note is the hit of its nearest recorded note (its data),
 * at the nearest of the dynamics that it was recorded at, transposed: its tones, and its noise.
 *
 * @param {Object} settings - The instrument's settings: its notes' noise's "seed" (each instrument's is its own)
 * @param {Array[]} data - The instrument's data - its recorded notes: for each, its note's number, its dynamic (0, soft -
 *     1, medium - 2, hard), its tones (each's ratio to the note's frequency), and its noise bands
 * @returns {module:lib/instruments/index~Instrument}
 */
export function struckInstrument(settings, data) {
    return {
        settings,
        data,
        'held': false,
        'dynamic': noteDynamic,
        'samples': (noteNumber, dynamic, sampleRate, {seconds = null} = {}) => (
            struckSamples(settings, data, noteNumber, dynamic, sampleRate, seconds ?? noteSecondsMax)
        )
    };
}


// Synthesize a struck instrument's note - the hit of its nearest recorded note at its dynamic (the nearest of those that
// it was recorded at), its tones transposed (each is its ratio to the note's frequency) and its noise bands moved with
// it, a band (a third of an octave) for each four semitones. A note's hits are as loud as each other (a note's volume is
// its envelope's).
function struckSamples(settings, data, noteNumber, dynamic, sampleRate, seconds) {
    const recordedHits = data;
    const nearestDynamic = recordedHits.reduce(
        (nearest, [, recordedDynamic]) => (Math.abs(recordedDynamic - dynamic) < Math.abs(nearest - dynamic) ? recordedDynamic : nearest),
        recordedHits[0][1]
    );
    const hits = recordedHits.filter(([, recordedDynamic]) => recordedDynamic === nearestDynamic);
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

    const seed = ((settings.seed * 128 + noteNumber) * 3 + nearestDynamic + 1) * 0x9e3779b1;
    return hitComponentsSamples(components, seed, sampleRate, Math.min(seconds, noteSecondsMax), noteEndFade);
}
