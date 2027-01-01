// A small ear model for comparing a synthesized note with a real one: ERB-band auditory spectra at moments through the
// note (the attack, the start, the sustain, the fade), each as levels (dB) relative to the note's loudest moment.

import {SR, aWeight, hannWindow, mean, median, powerSpectrum} from './dsp.js';

const erbRate = (frequency) => 21.4 * Math.log10(4.37 * frequency / 1000 + 1);
const erbFrequency = (rate) => (10 ** (rate / 21.4) - 1) * 1000 / 4.37;
export const BANDS = [];
for (let rate = 2; rate < 38; rate++) { BANDS.push([erbFrequency(rate), erbFrequency(rate + 1)]); }

export const bandOf = (frequency) => Math.floor(erbRate(frequency)) - 2;

// A frame's bands' powers, A-weighted, each bin's as a share of the frame
export function auditorySpectrum(samples, start, size) {
    const hann = hannWindow(size);
    const powers = powerSpectrum(size, (ix) => (start + ix < samples.length ? samples[start + ix] * hann[ix] : 0));
    const bands = new Float64Array(BANDS.length);
    for (let ix = 1; ix < powers.length; ix++) {
        const frequency = ix * SR / size;
        const band = bandOf(frequency);
        if (band >= 0 && band < BANDS.length) { bands[band] += powers[ix] * aWeight(frequency) ** 2 / size; }
    }
    return bands;
}

// A recording's background - each band's noise (as auditorySpectrum's) between its note's tones ("frequencies"), when its knock is
// gone: from 0.7 to 1.5 seconds in (or its last 0.4 seconds, if it's shorter - a recording's very end may be faded out). A band's noise is
// its bins' median power's (a noise's mean's, times ln 2), and a band that the tones fill has the nearest band's.
const BACKGROUND_SIZE = 8192;
const BACKGROUND_SECONDS = [0.7, 1.5];
const BINS_LEAST = 6;
export function background(samples, frequencies) {
    const size = BACKGROUND_SIZE, hz = SR / size, hann = hannWindow(size);
    const isTone = new Uint8Array(size / 2);
    for (const frequency of frequencies) {
        const last = Math.min(Math.ceil(frequency / hz + 3), size / 2 - 1);
        for (let bin = Math.max(0, Math.floor(frequency / hz - 3)); bin <= last; bin++) { isTone[bin] = 1; }
    }
    const latest = samples.length - size;
    const first = Math.max(0, Math.min(Math.round(BACKGROUND_SECONDS[0] * SR), latest - Math.round(0.4 * SR)));
    const levels = BANDS.map(() => []);
    for (let start = first; start <= Math.min(latest, Math.round(BACKGROUND_SECONDS[1] * SR)); start += size / 4) {
        const powers = powerSpectrum(size, (ix) => samples[start + ix] * hann[ix]);
        const noise = BANDS.map(() => []), counts = BANDS.map(() => 0);
        for (let bin = 1; bin < powers.length; bin++) {
            const band = bandOf(bin * hz);
            if (band < 0 || band >= BANDS.length) { continue; }
            counts[band] += 1;
            if (!isTone[bin]) { noise[band].push(powers[bin] * aWeight(bin * hz) ** 2); }
        }
        noise.forEach((values, band) => {
            if (values.length >= BINS_LEAST) { levels[band].push(median(values) / Math.LN2 * counts[band] / size); }
        });
    }
    const measured = levels.flatMap((values, band) => (values.length ? [band] : []));
    return levels.map((unused, band) => {
        const nearest = measured.reduce((best, other) => (Math.abs(other - band) < Math.abs(best - band) ? other : best), measured[0]);
        return measured.length ? mean(levels[nearest]) : 0;
    });
}

// The moments of a note - [start seconds, frame size] - and those of them that a recording has
export const MOMENTS = [[0, 1024], [0.01, 2048], [0.05, 4096], [0.2, 8192], [0.6, 8192], [1.5, 8192], [3, 8192]];
export const momentsOf = (samples) => MOMENTS.filter(([start, size]) => Math.round(start * SR) + size <= samples.length);

// A note's spectra - each moment's bands' powers - and the loudest band's
export const spectraOf = (samples, moments = MOMENTS) => (
    moments.map(([start, size]) => auditorySpectrum(samples, Math.round(start * SR), size))
);
export const loudestOf = (spectra) => spectra.reduce((peak, bands) => bands.reduce((loudest, level) => Math.max(loudest, level), peak), 0);

// A note's profile - each moment's band levels (dB re the loudest band of the whole note), floored at -60
export function profile(spectra) {
    const peak = loudestOf(spectra);
    return spectra.map((bands) => Array.from(bands, (value) => Math.max(-60, 10 * Math.log10(Math.max(value / peak, 1e-12)))));
}

// The distance between two profiles - per moment, the loudness-weighted mean absolute band difference (dB)
export function distance(profile1, profile2) {
    const perMoment = profile1.map((bandsA, ixMoment) => {
        let sum = 0, weights = 0;
        bandsA.forEach((levelA, ix) => {
            const levelB = profile2[ixMoment][ix];
            const weight = Math.max(0, Math.max(levelA, levelB) + 60) / 60;
            sum += weight * Math.abs(levelA - levelB);
            weights += weight;
        });
        return weights ? sum / weights : 0;
    });
    return {'total': perMoment.reduce((sum, value) => sum + value, 0) / perMoment.length, perMoment};
}
