// Shared DSP helpers for the measuring scripts

import {readFileSync, writeFileSync} from 'node:fs';

export const SR = 44100;
export const noteFrequency = (note) => 440 * 2 ** ((note - 69) / 12);
export const dB = (amplitude) => 20 * Math.log10(Math.max(amplitude, 1e-9));
const NAMES = ['C', 'Db', 'D', 'Eb', 'E', 'F', 'Gb', 'G', 'Ab', 'A', 'Bb', 'B'];
export const noteName = (note) => `${NAMES[note % 12]}${Math.floor(note / 12) - 1}`;

export function fft(re, im) {
    const n = re.length;
    for (let i = 1, j = 0; i < n; i++) {
        let bit = n >> 1;
        for (; j & bit; bit >>= 1) { j ^= bit; }
        j ^= bit;
        if (i < j) { let t = re[i]; re[i] = re[j]; re[j] = t; t = im[i]; im[i] = im[j]; im[j] = t; }
    }
    for (let len = 2; len <= n; len <<= 1) {
        const ang = -2 * Math.PI / len;
        const wRe = Math.cos(ang), wIm = Math.sin(ang);
        const half = len >> 1;
        for (let i = 0; i < n; i += len) {
            let curRe = 1, curIm = 0;
            for (let k = 0; k < half; k++) {
                const a = i + k, b = a + half;
                const tRe = re[b] * curRe - im[b] * curIm, tIm = re[b] * curIm + im[b] * curRe;
                re[b] = re[a] - tRe; im[b] = im[a] - tIm; re[a] += tRe; im[a] += tIm;
                const nRe = curRe * wRe - curIm * wIm;
                curIm = curRe * wIm + curIm * wRe; curRe = nRe;
            }
        }
    }
}

// Magnitude spectrum of a Hann-windowed frame (zero-padded by "pad"), scaled so a sinusoid of amplitude A peaks at A
export function spectrum(samples, start, size, pad = 1) {
    const n = size * pad;
    const re = new Float64Array(n), im = new Float64Array(n);
    for (let ix = 0; ix < size; ix++) {
        const at = start + ix;
        const value = at >= 0 && at < samples.length ? samples[at] : 0;
        re[ix] = value * (0.5 - 0.5 * Math.cos(2 * Math.PI * ix / size));
    }
    fft(re, im);
    const mag = new Float64Array(n / 2);
    for (let ix = 0; ix < n / 2; ix++) { mag[ix] = Math.hypot(re[ix], im[ix]) * 4 / size; }
    return mag;
}

// The peak near a frequency - its interpolated frequency and its amplitude, searching +-width Hz
export function peakNear(mag, binHz, frequency, width) {
    const lo = Math.max(1, Math.floor((frequency - width) / binHz));
    const hi = Math.min(mag.length - 2, Math.ceil((frequency + width) / binHz));
    let best = -1;
    for (let ix = lo; ix <= hi; ix++) { if (best < 0 || mag[ix] > mag[best]) { best = ix; } }
    if (best < 0) { return null; }
    const a = Math.log(mag[best - 1] + 1e-12), b = Math.log(mag[best] + 1e-12), c = Math.log(mag[best + 1] + 1e-12);
    const denom = a - 2 * b + c;
    const delta = denom >= 0 ? 0 : Math.max(-0.5, Math.min(0.5, 0.5 * (a - c) / denom));
    return {'frequency': (best + delta) * binHz, 'amplitude': Math.exp(b - 0.25 * (a - c) * delta), 'bin': best};
}

export function readWav(path) {
    const data = readFileSync(path);
    let offset = 12;
    while (data.toString('latin1', offset, offset + 4) !== 'data') { offset += 8 + data.readUInt32LE(offset + 4); }
    const length = data.readUInt32LE(offset + 4) / 4;
    const samples = new Float32Array(length);
    for (let ix = 0; ix < length; ix++) { samples[ix] = data.readFloatLE(offset + 8 + 4 * ix); }
    return samples;
}

export function writeWav(path, samples, rate = SR) {
    const data = Buffer.alloc(44 + samples.length * 2);
    data.write('RIFF', 0); data.writeUInt32LE(36 + samples.length * 2, 4); data.write('WAVE', 8);
    data.write('fmt ', 12); data.writeUInt32LE(16, 16); data.writeUInt16LE(1, 20); data.writeUInt16LE(1, 22);
    data.writeUInt32LE(rate, 24); data.writeUInt32LE(rate * 2, 28); data.writeUInt16LE(2, 32); data.writeUInt16LE(16, 34);
    data.write('data', 36); data.writeUInt32LE(samples.length * 2, 40);
    for (let ix = 0; ix < samples.length; ix++) {
        data.writeInt16LE(Math.round(32767 * Math.max(-1, Math.min(1, samples[ix]))), 44 + 2 * ix);
    }
    writeFileSync(path, data);
}

// The onset - where the level first rises well above the recording's noise (measured at its start), before its peak
export function findOnset(samples) {
    const win = 64;
    const rms = (start) => {
        let sum = 0;
        for (let ix = start; ix < start + win && ix < samples.length; ix++) { sum += samples[ix] * samples[ix]; }
        return Math.sqrt(sum / win);
    };
    let peak = 0, ixPeak = 0;
    for (let ix = 0; ix < samples.length; ix++) { if (Math.abs(samples[ix]) > peak) { peak = Math.abs(samples[ix]); ixPeak = ix; } }
    let noise = 0;
    for (let start = 0; start < Math.min(ixPeak, 0.05 * SR) - win; start += win) { noise = Math.max(noise, rms(start)); }
    const threshold = Math.max(6 * noise, 0.03 * peak);
    for (let start = 0; start < ixPeak; start += win / 2) {
        if (rms(start) > threshold) { return Math.max(0, start - win); }
    }
    return Math.max(0, ixPeak - win);
}

// Least-squares line fit - [intercept, slope, rms residual]
export function lineFit(xs, ys) {
    const n = xs.length;
    let sx = 0, sy = 0, sxx = 0, sxy = 0;
    for (let i = 0; i < n; i++) { sx += xs[i]; sy += ys[i]; sxx += xs[i] * xs[i]; sxy += xs[i] * ys[i]; }
    const slope = (n * sxy - sx * sy) / (n * sxx - sx * sx || 1);
    const intercept = (sy - slope * sx) / n;
    let res = 0;
    for (let i = 0; i < n; i++) { res += (ys[i] - intercept - slope * xs[i]) ** 2; }
    return [intercept, slope, Math.sqrt(res / Math.max(n, 1))];
}
