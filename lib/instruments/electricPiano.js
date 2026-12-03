// Licensed under the MIT License
// https://github.com/craigahobbs/plunk/blob/main/LICENSE

/** @module lib/instruments/electricPiano */

import {noteDynamic, noteSecondsMax} from './util.js';


// The tine's fundamental fades by 60 dB in this many seconds at E2 (note 40), half as long each "epianoFadeOctave"
// semitones higher - a bass tine rings for many seconds, a treble tine for a second or two
const epianoFadeSeconds = 16;
const epianoFadeNote = 40;
const epianoFadeOctave = 16;


// The tine's second mode - a cantilever's, inharmonic (its ratio to the fundamental) - is the attack's bell. It fades in
// its time constant (seconds), and its amplitude is the fundamental's times its level, which is greater in the treble
// (doubled each "epianoBellOctave" semitones above C4) and for a harder strike.
const epianoBellRatio = 6.27;
const epianoBellTime = 0.06;
const epianoBellLevel = 0.025;
const epianoBellOctave = 24;


// The tine swings past its pickup, whose magnetic flux is a Lorentzian of the tine's distance from the pickup's pole (in
// the pole's widths), and the tine rests "epianoVoicing" widths off the pole - the pickup's output is the flux's change.
// So a tine that swings farther (a harder strike) is louder in its harmonics - the bark - and its even harmonics are the
// voicing's. The swing at mf (pole widths) is doubled for each dynamic step's "epianoSwingStep" octaves, and is larger
// in the bass (doubled each "epianoSwingOctave" semitones below C4, a longer tine's).
const epianoVoicing = 0.5;
const epianoSwingMf = 0.4;
const epianoSwingStep = 1.4;
const epianoSwingOctave = 30;
const epianoSwingMax = 1;


// The amplifier's speaker rolls off the highest harmonics - a two-pole low-pass filter (Hz)
const epianoSpeaker = 6000;


// The note is computed at this many times the sample rate, so that the pickup's harmonics don't alias
const epianoOversample = 2;


// A note's level - the root mean square of its first tenth of a second - is the same at any pitch and dynamic (its
// volume is its envelope's)
const epianoLevelSeconds = 0.1;
const epianoLevel = 0.25;


// The tine's fade, and the note's fade at its end (seconds)
const epianoEndLevel = -60;
const epianoEndFade = 0.2;


/**
 * Synthesize an electric piano's note - a Rhodes's tine, struck by its hammer, swinging past its pickup. The tine's
 * fundamental rings for seconds, and its second mode (the bell) for a moment at the attack; the pickup's magnetic field
 * isn't even, so the harmonics of its output are the tine's swing's - a harder strike is brighter, and barks. The note's
 * samples are as loud at any dynamic (the note's volume is its envelope's).
 *
 * @param {number} noteNumber - The note's MIDI number
 * @param {number} dynamic - The note's dynamic, from 0 (pp) through 1 (mf) to 2 (ff)
 * @param {number} sampleRate - The sample rate (Hz)
 * @param {number} seconds - The most seconds of the note that are synthesized
 * @returns {Float32Array} The samples - until the tine fades away, or as many as the seconds', whichever is fewer
 */
export function electricPianoSamples(noteNumber, dynamic, sampleRate, seconds) {
    const frequency = 440 * 2 ** ((noteNumber - 69) / 12);
    const fadeSeconds = epianoFadeSeconds * 2 ** ((epianoFadeNote - noteNumber) / epianoFadeOctave);
    const noteSeconds = Math.min(seconds, fadeSeconds);
    const length = Math.ceil(noteSeconds * sampleRate);
    const samples = new Float32Array(length);

    // The tine's swing, and its bell's
    const swing = Math.min(
        epianoSwingMf * 2 ** ((dynamic - 1) * epianoSwingStep + (60 - noteNumber) / epianoSwingOctave),
        epianoSwingMax
    );
    const bell = swing * epianoBellLevel * 2 ** ((noteNumber - 60) / epianoBellOctave + (dynamic - 1));

    // Each mode is a decaying sinusoid - a complex number turned, and shrunk, each sample, from its amplitude (the hammer
    // strikes the tine at rest). Its displacement is the number's imaginary part, and its velocity (divided by the
    // fundamental's angular frequency) is the imaginary part of the number times its rate, (-decay + i*omega).
    const rate = sampleRate * epianoOversample;
    const modes = [[1, swing, -epianoEndLevel * Math.LN10 / 20 / fadeSeconds], [epianoBellRatio, bell, 1 / epianoBellTime]]
        .filter(([ratio]) => ratio * frequency < 0.45 * rate)
        .map(([ratio, amplitude, decay]) => {
            const omega = 2 * Math.PI * ratio * frequency;
            const shrink = Math.exp(-decay / rate);
            return {
                'turnRe': Math.cos(omega / rate) * shrink, 'turnIm': Math.sin(omega / rate) * shrink,
                'reVelocity': ratio, 'imVelocity': -decay / (2 * Math.PI * frequency),
                're': amplitude, 'im': 0
            };
        });

    // The speaker's low-pass filter (a biquad, at the computed rate)
    const omega = 2 * Math.PI * epianoSpeaker / rate;
    const alpha = Math.sin(omega) / Math.SQRT2;
    const cosine = Math.cos(omega);
    const a0 = 1 + alpha;
    const [b0, b1, a1, a2] = [(1 - cosine) / 2 / a0, (1 - cosine) / a0, -2 * cosine / a0, (1 - alpha) / a0];
    let [x1, x2, y1, y2] = [0, 0, 0, 0];

    // The pickup's output - the flux's derivative by the tine's position, times the tine's velocity - filtered, and taken
    // at every "epianoOversample" computed sample
    for (let ix = 0; ix < length * epianoOversample; ix++) {
        let position = -epianoVoicing;
        let velocity = 0;
        for (const mode of modes) {
            position += mode.im;
            velocity += mode.reVelocity * mode.re + mode.imVelocity * mode.im;
            const re = mode.re * mode.turnRe - mode.im * mode.turnIm;
            mode.im = mode.re * mode.turnIm + mode.im * mode.turnRe;
            mode.re = re;
        }
        const denominator = 1 + position * position;
        const input = -2 * position / (denominator * denominator) * velocity;
        const output = b0 * input + b1 * x1 + b0 * x2 - a1 * y1 - a2 * y2;
        [x2, x1, y2, y1] = [x1, input, y1, output];
        if (ix % epianoOversample === 0) {
            samples[ix / epianoOversample] = output;
        }
    }

    // The note's level, and its end's fade
    const levelLength = Math.min(length, Math.ceil(epianoLevelSeconds * sampleRate));
    let power = 0;
    for (let ix = 0; ix < levelLength; ix++) {
        power += samples[ix] * samples[ix];
    }
    const scale = epianoLevel / Math.sqrt(power / levelLength);
    const fadeLength = Math.min(length, Math.ceil(epianoEndFade * sampleRate));
    for (let ix = 0; ix < length; ix++) {
        samples[ix] *= scale * Math.min(1, (length - ix) / fadeLength);
    }
    return samples;
}


/**
 * The electric piano - a Rhodes's notes, computed (see
 * [electricPianoSamples]{@link module:lib/instruments/electricPiano.electricPianoSamples})
 *
 * @type {module:lib/instruments/index~Instrument}
 */
export const electricPiano = {
    'settings': null,
    'data': null,
    'held': false,
    'dynamic': noteDynamic,
    'samples': (noteNumber, dynamic, sampleRate, {seconds = null} = {}) => (
        electricPianoSamples(noteNumber, dynamic, sampleRate, seconds ?? noteSecondsMax)
    )
};
