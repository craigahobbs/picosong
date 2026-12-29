// A string's displacement after it strikes an obstacle, described the same way for a measurement and for the model:
// its fundamental over time (its glide - YIN's cumulative mean normalized difference, de Cheveigne & Kawahara, JASA 111
// (2002), in windows of two periods, its minimum's lag refined by a parabola), and its third-octave bands' levels over a
// span (their energy - an analyzer's).
//
// glide(u, sampleRate, guess, times) -> each time's fundamental, relative to the signal's own late fundamental
// bands(u, sampleRate, from, to, centres) -> each band's level (dB)
// readWav16(path) -> a 16-bit PCM WAV's samples (counts) and its rate

import {fft} from '../dsp.js';
import {readFileSync} from 'node:fs';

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
function fundamentalAt(samples, sampleRate, centre, window, fLow, fHigh) {
    const size = Math.round(window * sampleRate);
    const start = Math.max(0, Math.round(centre * sampleRate - size / 2));
    const lagLow = Math.floor(sampleRate / fHigh), lagHigh = Math.ceil(sampleRate / fLow);
    const diff = new Float64Array(lagHigh + 2);
    for (let lag = 1; lag <= lagHigh + 1; lag++) {
        let sum = 0;
        for (let ix = start; ix < start + size; ix++) {
            const difference = samples[ix] - samples[ix + lag];
            sum += difference * difference;
        }
        diff[lag] = sum;
    }
    // The cumulative mean normalized difference
    const norm = new Float64Array(lagHigh + 2);
    let running = 0;
    for (let lag = 1; lag <= lagHigh + 1; lag++) { running += diff[lag]; norm[lag] = diff[lag] * lag / running; }
    let best = lagLow;
    for (let lag = lagLow; lag <= lagHigh; lag++) { if (norm[lag] < norm[best]) { best = lag; } }
    const [before, middle, after] = [norm[best - 1], norm[best], norm[best + 1]];
    return sampleRate / (best + 0.5 * (before - after) / (before - 2 * middle + after));
}

export function glide(samples, sampleRate, guess, times) {
    const reference = fundamentalAt(samples, sampleRate, 0.75, 0.3, 0.9 * guess, 1.1 * guess);
    return {
        reference,
        'relative': times.map((time) => (
            fundamentalAt(samples, sampleRate, time, 2 / guess, 0.9 * reference, 1.5 * reference) / reference - 1
        ))
    };
}

export function bands(samples, sampleRate, from, to, centres) {
    // Each band's energy over the span, as an analyzer's third-octave filters give it: the span unwindowed (its start
    // is where the highs are), but for a 10 ms fade at its end, zero-padded to twice its length
    const span = Float64Array.from(samples.slice(Math.round(from * sampleRate), Math.round(to * sampleRate)));
    const fade = Math.min(span.length, Math.round(0.01 * sampleRate));
    for (let ix = 0; ix < fade; ix++) {
        span[span.length - 1 - ix] *= 0.5 - 0.5 * Math.cos(Math.PI * ix / fade);
    }
    let size = 1;
    while (size < 2 * span.length) { size *= 2; }
    const re = new Float64Array(size), im = new Float64Array(size);
    re.set(span);
    fft(re, im);
    const binHz = sampleRate / size;
    return centres.map((centre) => {
        let energy = 0;
        for (let ixBin = Math.ceil(centre * 2 ** (-1 / 6) / binHz); ixBin <= Math.floor(centre * 2 ** (1 / 6) / binHz); ixBin++) {
            energy += re[ixBin] ** 2 + im[ixBin] ** 2;
        }
        return 10 * Math.log10(energy + 1e-300);
    });
}
