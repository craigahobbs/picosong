// A string's displacement after it strikes an obstacle, described the same way for a measurement and for the model:
// its fundamental over time (its glide - YIN's cumulative mean normalized difference, de Cheveigne & Kawahara, JASA 111
// (2002), in windows of two periods, its minimum's lag refined by a parabola), and its third-octave bands' levels over a
// span.
//
// glide(u, sampleRate, guess, times) -> each time's fundamental, relative to the signal's own late fundamental
// bands(u, sampleRate, from, to, centres) -> each band's level (dB)
// readWav16(path) -> a 16-bit PCM WAV's samples (counts) and its rate

import {readFileSync} from 'node:fs';
import {spectrum} from '../dsp.mjs';

export function readWav16(path) {
    const data = readFileSync(path);
    let offset = 12, rate = 0;
    while (data.toString('latin1', offset, offset + 4) !== 'data') {
        if (data.toString('latin1', offset, offset + 4) === 'fmt ') { rate = data.readUInt32LE(offset + 12); }
        offset += 8 + data.readUInt32LE(offset + 4);
    }
    const length = data.readUInt32LE(offset + 4) / 2;
    const samples = new Float64Array(length);
    for (let ix = 0; ix < length; ix++) { samples[ix] = data.readInt16LE(offset + 8 + 2 * ix); }
    return {samples, rate};
}

// The fundamental in a window centred at a time, its lag searched between the given frequencies
function fundamentalAt(u, sampleRate, centre, window, fLow, fHigh) {
    const size = Math.round(window * sampleRate);
    const start = Math.max(0, Math.round(centre * sampleRate - size / 2));
    const lagLow = Math.floor(sampleRate / fHigh), lagHigh = Math.ceil(sampleRate / fLow);
    const diff = new Float64Array(lagHigh + 2);
    for (let lag = 1; lag <= lagHigh + 1; lag++) {
        let sum = 0;
        for (let ix = start; ix < start + size; ix++) { const d = u[ix] - u[ix + lag]; sum += d * d; }
        diff[lag] = sum;
    }
    // The cumulative mean normalized difference
    const norm = new Float64Array(lagHigh + 2);
    let running = 0;
    for (let lag = 1; lag <= lagHigh + 1; lag++) { running += diff[lag]; norm[lag] = diff[lag] * lag / running; }
    let best = lagLow;
    for (let lag = lagLow; lag <= lagHigh; lag++) { if (norm[lag] < norm[best]) { best = lag; } }
    const [a, b, c] = [norm[best - 1], norm[best], norm[best + 1]];
    const shift = a - 2 * b + c > 0 ? 0.5 * (a - c) / (a - 2 * b + c) : 0;
    return sampleRate / (best + shift);
}

export function glide(u, sampleRate, guess, times) {
    const reference = fundamentalAt(u, sampleRate, 0.75, 0.3, 0.9 * guess, 1.1 * guess);
    return {reference, 'relative': times.map((time) => fundamentalAt(u, sampleRate, time, 2 / guess, 0.9 * reference, 1.5 * reference) / reference - 1)};
}

export function bands(u, sampleRate, from, to, centres) {
    let size = 1;
    while (size < (to - from) * sampleRate) { size *= 2; }
    const span = u.slice(Math.round(from * sampleRate), Math.round(to * sampleRate));
    const mag = spectrum(span, 0, size), binHz = sampleRate / size;
    return centres.map((centre) => {
        let energy = 0;
        for (let k = Math.ceil(centre * 2 ** (-1 / 6) / binHz); k <= Math.floor(centre * 2 ** (1 / 6) / binHz); k++) { energy += mag[k] ** 2; }
        return 10 * Math.log10(energy + 1e-300);
    });
}
