// Licensed under the MIT License
// https://github.com/craigahobbs/picosong/blob/main/LICENSE

/**
 * @module lib/instruments/choir
 * @ignore
 */

import {heldInstrument} from './held.js';
import {noteFrequency} from './util.js';


// The voices singing "ah" - the bass's, the tenor's, the alto's, and the soprano's formants (each one's frequency and
// bandwidth, Hz - the published values of singers' vowels, as formant synthesis uses them), each voice's at the note in
// the middle of its range
const choirVoices = [
    {'note': 45, 'formants': [[600, 60], [1040, 70], [2250, 110], [2450, 120], [2750, 130]]},
    {'note': 55, 'formants': [[650, 80], [1080, 90], [2650, 120], [2900, 130], [3250, 140]]},
    {'note': 64, 'formants': [[800, 80], [1150, 90], [2800, 120], [3500, 130], [4950, 140]]},
    {'note': 74, 'formants': [[800, 80], [1150, 90], [2900, 120], [3900, 130], [4950, 140]]}
];


// The voices' higher formants, which the published values leave out - without them, a voice's spectrum falls too
// steeply above its fifth formant
const choirHigherFormants = [[6000, 300], [7500, 400]];


// The choir's notes - the lowest's and the highest's numbers (E2 and C6)
const choirLow = 40;
const choirHigh = 84;


// A voice's spectrum at pp, mf, and ff - its harmonics' slope (dB per octave - the voice's source and its radiation from
// the mouth: a louder voice is brighter), its breath's noise below its harmonics (dB), and the breath's slope above the
// harmonics' (dB per octave - the breath's noise is flatter)
const choirSlopes = [-6.5, -3.5, -2];
const choirBreaths = [-18, -24, -30];
const choirBreathSlope = 4;


// A voice's harmonics - those below the frequency (Hz), at most the count - their attacks (tenths of the note's attack),
// a higher harmonic's later, and their fluctuations (dB RMS)
const choirHarmonicHigh = 8000;
const choirHarmonicMax = 48;
const choirAttack = 9;
const choirAttackHigh = 3;
const choirFluctuation = 1.2;


// The breath's noise bands - third octaves from 50 Hz, from the band below the note's fundamental to the last (16 kHz) -
// and how much louder the breath is at the note's attack (dB)
const choirBandLow = 50;
const choirBandLast = 25;
const choirAttackBreath = 6;


// The formants of a voice singing a note - between those of the voices around it. A high note's first formant is
// raised to its fundamental, as a singer opens their mouth to sing it, and the second is raised above the first.
function choirFormants(noteNumber, frequency) {
    const ixAbove = choirVoices.findIndex((voice) => voice.note >= noteNumber);
    const ixHigh = ixAbove === -1 ? choirVoices.length - 1 : Math.max(1, ixAbove);
    const [low, high] = [choirVoices[ixHigh - 1], choirVoices[ixHigh]];
    const fraction = Math.min(1, Math.max(0, (noteNumber - low.note) / (high.note - low.note)));
    const formants = low.formants.map(([lowFrequency, lowWidth], ix) => {
        const [highFrequency, highWidth] = high.formants[ix];
        return [lowFrequency * (highFrequency / lowFrequency) ** fraction, lowWidth + (highWidth - lowWidth) * fraction];
    });
    formants[0][0] = Math.max(formants[0][0], 1.05 * frequency);
    formants[1][0] = Math.max(formants[1][0], formants[0][0] + 250);
    return [...formants, ...choirHigherFormants];
}


// The level (dB) of a cascade of formants at a frequency (Hz) - each a resonance of unit gain at zero frequency
function choirFormantLevel(formants, frequency) {
    let level = 0;
    for (const [center, width] of formants) {
        const half = 0.5 * width;
        const below = (frequency - center) ** 2 + half * half;
        const above = (frequency + center) ** 2 + half * half;
        const gain = (center * center + half * half) / Math.sqrt(below * above);
        level += 20 * Math.log10(gain);
    }
    return level;
}


// A note's measurements at a dynamic, as the measured held instruments' (see lib/instruments/cello.js)
function choirMeasurements(noteNumber, ixDynamic) {
    const frequency = noteFrequency(noteNumber);
    const formants = choirFormants(noteNumber, frequency);

    // The harmonics, of the note's level
    const count = Math.max(1, Math.min(choirHarmonicMax, Math.floor(choirHarmonicHigh / frequency)));
    const harmonics = Array.from({'length': count}, (unused, ix) => (
        choirSlopes[ixDynamic] * Math.log2(ix + 1) + choirFormantLevel(formants, (ix + 1) * frequency)
    ));
    const harmonicsTotal = 10 * Math.log10(harmonics.reduce((total, level) => total + 10 ** (level / 10), 0));
    const levels = harmonics.map((level) => level - harmonicsTotal);
    const attacks = harmonics.map((unused, ix) => choirAttack + choirAttackHigh * Math.min(1, (ix + 1) * frequency / 3000));
    const fluctuations = harmonics.map(() => choirFluctuation);

    // The breath's noise - its bands' levels are their spectral density's (as the harmonics', one per fundamental's
    // width), and its total is below the harmonics'
    const bandFirst = Math.max(0, Math.floor(3 * Math.log2(frequency / choirBandLow)) - 1);
    const bands = [];
    for (let ixBand = bandFirst; ixBand <= choirBandLast; ixBand++) {
        const center = choirBandLow * 2 ** (ixBand / 3);
        const width = center * (2 ** (1 / 6) - 2 ** (-1 / 6));
        bands.push(
            (choirSlopes[ixDynamic] + choirBreathSlope) * Math.log2(center / frequency) + choirFormantLevel(formants, center) +
                10 * Math.log10(width / frequency)
        );
    }
    const bandsTotal = 10 * Math.log10(bands.reduce((total, level) => total + 10 ** (level / 10), 0));
    const noise = bands.map((level) => Math.max(-99, level - bandsTotal + choirBreaths[ixDynamic]));
    const attackNoise = noise.map((level) => level + choirAttackBreath);
    return [levels, attacks, fluctuations, bandFirst, noise, attackNoise];
}


// The choir's data - the measurements of each note (as the measured held instruments' - see lib/instruments/cello.js),
// which aren't a recording's, but are computed from a voice's acoustics: its source's harmonics, brighter as it's louder,
// through the formants of a voice singing "ah" (a bass's for a low note, a tenor's, an alto's, and a soprano's for a high
// note), and its breath's noise, through the same formants - its lowest note's number ("low" - E2), and each note's
// measurements from it ("notes"), at pp, mf, and ff
function choirData() {
    return {
        'low': choirLow,
        'notes': Array.from(
            {'length': choirHigh - choirLow + 1},
            (unused, ix) => [0, 1, 2].map((ixDynamic) => choirMeasurements(choirLow + ix, ixDynamic))
        )
    };
}


/**
 * The choir - four singers of each note, singing "ah". Its data isn't measured, but computed, here - no recording is
 * free enough: a voice's source through a voice's formants (the published values).
 *
 * @type {module:lib/instruments/index~Instrument}
 */
export const choir = heldInstrument({
    'attacks': [0.2, 0.12, 0.07], 'ratio': 1,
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
}, choirData());
