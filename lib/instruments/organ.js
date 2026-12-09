// Licensed under the MIT License
// https://github.com/craigahobbs/picosong/blob/main/LICENSE

/**
 * @module lib/instruments/organ
 * @ignore
 */

import {noteSecondsMax} from './util.js';


// The tonewheels' gears - each note of the scale's (C to B) ratio: a tonewheel turns at the motor's 20 revolutions per
// second times its ratio, and has 2 teeth in its lowest octave (C1's), twice as many in each octave higher. So a
// tonewheel organ is nearly, but not quite, in equal temperament.
const organGears = [85 / 104, 71 / 82, 67 / 73, 105 / 108, 103 / 100, 84 / 77, 74 / 64, 98 / 80, 96 / 74, 88 / 64, 67 / 46, 108 / 70];
const organMotor = 20;


// The tonewheels' notes - from C1 to F#8 (91 tonewheels). A drawbar's note that's above them is played an octave lower
// (it "folds back"), and below them an octave higher.
const organWheelLow = 24;
const organWheelHigh = 114;


// The drawbars - each one's interval from the key's note (semitones: 16', 5 1/3', 8', 4', 2 2/3', 2', 1 3/5', 1 1/3',
// and 1') - and the registration (each drawbar's setting, from 0, off, to 8, its loudest - each step is 3 dB). A
// harmonic drawbar plays the tonewheel of its tempered note, not its key's harmonic - the 5 1/3' and the 2 2/3' are a
// tempered fifth, and the 1 3/5' a tempered third, beating against the key's harmonics.
const organDrawbars = [-12, 7, 0, 12, 19, 24, 28, 31, 36];
const organRegistration = [8, 8, 8, 8, 0, 0, 0, 0, 0];
const organDrawbarStep = 3;


// A tonewheel's tone isn't quite a sine - its second and third harmonics' levels (dB)
const organWheelHarmonics = [-32, -40];


// The key click - a key's contacts (one for each drawbar) close at their own times, after the key is pressed (the most
// seconds), and bounce (from one to "organBounces" times, each open and then closed for at most "organBounceSeconds") -
// each drawbar's tonewheel is heard from wherever it is in its turn. The contacts' noise is a burst of the highest
// frequencies, its level relative to the drawbars' (dB), fading with its time constant (seconds).
const organContactSeconds = 0.002;
const organBounces = 3;
const organBounceSeconds = 0.0003;
const organClickLevel = -14;
const organClickTime = 0.001;


// A tonewheel's samples are computed in stretches of this many, each from its exact phase
const organStretch = 4096;


// A note's random numbers - a xorshift generator, seeded by the note, so that a note is the same each time
function organRandom(seed) {
    let state = ((seed * 2654435761) | 1) >>> 0;
    return () => {
        state ^= state << 13;
        state >>>= 0;
        state ^= state >>> 17;
        state ^= state << 5;
        state >>>= 0;
        return state / 0x100000000;
    };
}


/**
 * The frequency of the tonewheel of a note
 *
 * @param {number} noteNumber - The note's MIDI number - folded into the tonewheels' notes (C1 to F#8)
 * @returns {number} The tonewheel's frequency (Hz)
 */
export function organWheelFrequency(noteNumber) {
    let wheel = noteNumber;
    while (wheel > organWheelHigh) {
        wheel -= 12;
    }
    while (wheel < organWheelLow) {
        wheel += 12;
    }
    const octave = Math.floor(wheel / 12) - 2;
    return organMotor * organGears[wheel % 12] * 2 * 2 ** octave;
}


/**
 * Synthesize a tonewheel organ's note - its drawbars' tonewheels, and its key click. The note is held for as long as
 * it's played - its samples are as many as the seconds' - and its loudest is about 1. The rotating speaker isn't the
 * note's - it's the synthesizer's (see Synth.rotary in lib/synth.js), whose rotors all of the organ's notes share.
 *
 * @param {number} noteNumber - The note's MIDI number
 * @param {number} sampleRate - The sample rate (Hz)
 * @param {number} seconds - The note's length (seconds)
 * @returns {Float32Array} The samples
 */
export function organSamples(noteNumber, sampleRate, seconds) {
    const samples = new Float32Array(Math.ceil(seconds * sampleRate));
    const random = organRandom(noteNumber);
    const drawbars = organDrawbars
        .map((interval, ix) => [interval, organRegistration[ix]])
        .filter(([, setting]) => setting > 0);
    const amplitudes = drawbars.map(([, setting]) => 10 ** (-organDrawbarStep * (8 - setting) / 20));
    const total = amplitudes.reduce((sum, amplitude) => sum + amplitude, 0) *
        organWheelHarmonics.reduce((sum, level) => sum + 10 ** (level / 20), 1);

    // Each drawbar's tonewheel, from its contact's closing
    let firstContact = samples.length;
    drawbars.forEach(([interval], ixDrawbar) => {
        const frequency = organWheelFrequency(noteNumber + interval);
        const amplitude = amplitudes[ixDrawbar] / total;
        const phase = 2 * Math.PI * random();

        // The contact's closings and openings (sample indexes - closed from each even one, open from each odd one)
        const contact = [Math.floor(organContactSeconds * random() * sampleRate)];
        const bounces = 1 + Math.floor(organBounces * random());
        for (let ixBounce = 0; ixBounce < 2 * bounces; ixBounce++) {
            contact.push(contact.at(-1) + 1 + Math.floor(organBounceSeconds * random() * sampleRate));
        }
        firstContact = Math.min(firstContact, contact[0]);

        // The tonewheel turns by a rotation each sample (its sine and its cosine, set exactly at each stretch's start), and
        // its second and third harmonics are its sine's: sin(2x) = 2sin(x)cos(x), and sin(3x) = sin(x)(3 - 4sin(x)^2)
        const omega = 2 * Math.PI * frequency / sampleRate;
        const [cosTurn, sinTurn] = [Math.cos(omega), Math.sin(omega)];
        const [second, third] = organWheelHarmonics.map((level) => 10 ** (level / 20));
        const [closed] = contact;
        let ixContact = 0;
        for (let stretchStart = closed; stretchStart < samples.length; stretchStart += organStretch) {
            const stretchEnd = Math.min(stretchStart + organStretch, samples.length);
            let sine = Math.sin(phase + omega * stretchStart);
            let cosine = Math.cos(phase + omega * stretchStart);
            for (let ixSample = stretchStart; ixSample < stretchEnd; ixSample++) {
                while (ixContact < contact.length && ixSample >= contact[ixContact]) {
                    ixContact += 1;
                }
                if (ixContact % 2 === 1) {
                    const value = sine * (1 + 2 * second * cosine + third * (3 - 4 * sine * sine));
                    samples[ixSample] += amplitude * value;
                }
                const sineNext = sine * cosTurn + cosine * sinTurn;
                cosine = cosine * cosTurn - sine * sinTurn;
                sine = sineNext;
            }
        }
    });

    // The contacts' noise - its highest frequencies (white noise's differences), fading from the first contact
    const clickAmplitude = 10 ** (organClickLevel / 20);
    const fade = Math.exp(-1 / (organClickTime * sampleRate));
    const clickEnd = Math.min(samples.length, firstContact + Math.ceil(10 * organClickTime * sampleRate));
    let level = clickAmplitude;
    let previous = 0;
    for (let ixSample = firstContact; ixSample < clickEnd; ixSample++) {
        const white = 2 * random() - 1;
        samples[ixSample] += 0.5 * level * (white - previous);
        previous = white;
        level *= fade;
    }

    return samples;
}


/**
 * The organ - a tonewheel organ's notes, computed (see [organSamples]{@link module:lib/instruments/organ.organSamples}):
 * held, and the same at any dynamic (a tonewheel's note is as bright however its key is pressed - its dynamic is mf)
 *
 * @type {module:lib/instruments/index~Instrument}
 */
export const organ = {
    'settings': null,
    'data': null,
    'held': true,
    'dynamic': () => 1,
    'samples': (noteNumber, dynamic, sampleRate, {seconds = null} = {}) => organSamples(noteNumber, sampleRate, seconds ?? noteSecondsMax)
};
