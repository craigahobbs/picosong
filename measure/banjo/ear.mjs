// A small ear model for comparing a synthesized note with a real one: ERB-band auditory spectra at moments through the
// note (the attack, the start, the sustain, the fade), each as levels (dB) relative to the note's loudest moment.

import {SR, fft} from './dsp.mjs';

const erbRate = (frequency) => 21.4 * Math.log10(4.37 * frequency / 1000 + 1);
const erbFrequency = (rate) => (10 ** (rate / 21.4) - 1) * 1000 / 4.37;
export const BANDS = [];
for (let rate = 2; rate < 38; rate++) { BANDS.push([erbFrequency(rate), erbFrequency(rate + 1)]); }

function earWeight(frequency) {
    const f2 = frequency * frequency;
    const ra = (12194 ** 2 * f2 * f2) / ((f2 + 20.6 ** 2) * Math.sqrt((f2 + 107.7 ** 2) * (f2 + 737.9 ** 2)) * (f2 + 12194 ** 2));
    return (ra * 1.2589) ** 2;
}

export function auditorySpectrum(samples, start, size) {
    const re = new Float64Array(size), im = new Float64Array(size);
    for (let ix = 0; ix < size; ix++) {
        const at = start + ix;
        re[ix] = (at >= 0 && at < samples.length ? samples[at] : 0) * (0.5 - 0.5 * Math.cos(2 * Math.PI * ix / size));
    }
    fft(re, im);
    const bands = new Float64Array(BANDS.length);
    for (let ix = 1; ix < size / 2; ix++) {
        const frequency = ix * SR / size;
        const band = Math.floor(erbRate(frequency)) - 2;
        if (band >= 0 && band < BANDS.length) { bands[band] += (re[ix] * re[ix] + im[ix] * im[ix]) * earWeight(frequency); }
    }
    return bands;
}

// The moments - [start seconds, frame size]
export const MOMENTS = [[0, 1024], [0.01, 2048], [0.05, 4096], [0.2, 8192], [0.6, 8192], [1.5, 8192], [3, 8192]];

// A note's profile - each moment's band levels (dB re the loudest band of the whole note), floored at -60
export function profile(samples) {
    const spectra = MOMENTS.map(([start, size]) => auditorySpectrum(samples, Math.round(start * SR), size).map((v, ix) => v / size * (ix >= 0 ? 1 : 1)));
    let peak = 0;
    for (const bands of spectra) { for (const v of bands) { peak = Math.max(peak, v); } }
    return spectra.map((bands) => Array.from(bands, (v) => Math.max(-60, 10 * Math.log10(Math.max(v / peak, 1e-12)))));
}

// The distance between two profiles - per moment, the loudness-weighted mean absolute band difference (dB)
export function distance(a, b) {
    const perMoment = a.map((bandsA, m) => {
        let sum = 0, weights = 0;
        bandsA.forEach((levelA, ix) => {
            const levelB = b[m][ix];
            const weight = Math.max(0, Math.max(levelA, levelB) + 60) / 60;
            sum += weight * Math.abs(levelA - levelB);
            weights += weight;
        });
        return weights ? sum / weights : 0;
    });
    return {'total': perMoment.reduce((x, y) => x + y, 0) / perMoment.length, perMoment};
}
