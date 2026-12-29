// Shared DSP helpers for the measuring scripts

export const SR = 44100;
export const noteFrequency = (note, cents = 0) => 440 * 2 ** ((note - 69) / 12 + cents / 1200);
export const dB = (amplitude) => 20 * Math.log10(Math.max(amplitude, 1e-9));
const NAMES = ['C', 'Db', 'D', 'Eb', 'E', 'F', 'Gb', 'G', 'Ab', 'A', 'Bb', 'B'];
export const noteName = (note) => `${NAMES[note % 12]}${Math.floor(note / 12) - 1}`;

// A note's fractional number, of its frequency - and a note's number, of its name: "C4" is 60, and "Db4", "C#4", and
// "Cs4" (as the recordings' files are named) are 61, in either case
export const noteNumber = (frequency) => 69 + 12 * Math.log2(frequency / 440);
const LETTERS = {'C': 0, 'D': 2, 'E': 4, 'F': 5, 'G': 7, 'A': 9, 'B': 11};
export function pitchNumber(name) {
    const [, letter, accidental = '', octave] = name.match(/^([A-Ga-g])([b#s])?(-?\d)$/);
    return 12 * (Number(octave) + 1) + LETTERS[letter.toUpperCase()] + {'': 0, 'b': -1, '#': 1, 's': 1}[accidental];
}

// The A-weighting of a frequency - its gain, of an amplitude
export function aWeight(frequency) {
    const f2 = frequency * frequency;
    return (12194 ** 2 * f2 * f2) / ((f2 + 20.6 ** 2) * Math.sqrt((f2 + 107.7 ** 2) * (f2 + 737.9 ** 2)) * (f2 + 12194 ** 2)) * 1.2589;
}

// The middle of the values (the upper of two), and their mean
export const median = (values) => values.toSorted((a, b) => a - b)[Math.floor(values.length / 2)];
export const mean = (values) => values.reduce((a, b) => a + b, 0) / values.length;

// The largest magnitude of samples, and their RMS from a sample to another
export function peakOf(samples) {
    let peak = 0;
    for (const value of samples) { peak = Math.max(peak, Math.abs(value)); }
    return peak;
}
export function rmsOf(samples, start = 0, end = samples.length) {
    let power = 0;
    for (let ix = start; ix < end; ix++) { power += samples[ix] * samples[ix]; }
    return Math.sqrt(power / (end - start));
}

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
                const aRe = re[a], aIm = im[a], bRe = re[b], bIm = im[b];
                const tRe = bRe * curRe - bIm * curIm, tIm = bRe * curIm + bIm * curRe;
                re[b] = aRe - tRe; im[b] = aIm - tIm; re[a] = aRe + tRe; im[a] = aIm + tIm;
                const nRe = curRe * wRe - curIm * wIm;
                curIm = curRe * wIm + curIm * wRe; curRe = nRe;
            }
        }
    }
}

// A Hann window of a size - each is computed once
const hannWindows = new Map();
export function hannWindow(size) {
    if (!hannWindows.has(size)) {
        hannWindows.set(size, Float64Array.from({'length': size}, (unused, ix) => 0.5 - 0.5 * Math.cos(2 * Math.PI * ix / size)));
    }
    return hannWindows.get(size);
}

// Magnitude spectrum of a Hann-windowed frame (zero-padded by "pad"), scaled so a sinusoid of amplitude A peaks at A
export function spectrum(samples, start, size, pad = 1) {
    const n = size * pad;
    const re = new Float64Array(n), im = new Float64Array(n);
    const hann = hannWindow(size);
    for (let ix = 0; ix < size; ix++) {
        const at = start + ix;
        const value = at >= 0 && at < samples.length ? samples[at] : 0;
        re[ix] = value * hann[ix];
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

// The onset - where the level first rises well above the recording's noise (measured at its start), before its peak - to
// "least" of the peak, at least
export function findOnset(samples, least = 0.03) {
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
    const threshold = Math.max(6 * noise, least * peak);
    for (let start = 0; start < ixPeak; start += win / 2) {
        if (rms(start) > threshold) { return Math.max(0, start - win); }
    }
    return Math.max(0, ixPeak - win);
}

// The hit - the first sample above a tenth of the peak, less "before" seconds
export function findHit(samples, from = 0, before = 0) {
    const peak = peakOf(samples);
    let at = from;
    while (at < samples.length && Math.abs(samples[at]) < 0.1 * peak) { at++; }
    return Math.max(0, at - Math.round(before * SR));
}

// Least-squares line fit, of points that each have a weight (1, if they're not given) - [intercept, slope, rms residual]
export function lineFit(xs, ys, ws = xs.map(() => 1)) {
    let sw = 0, sx = 0, sy = 0, sxx = 0, sxy = 0;
    for (let i = 0; i < xs.length; i++) { sw += ws[i]; sx += ws[i] * xs[i]; sy += ws[i] * ys[i]; sxx += ws[i] * xs[i] * xs[i]; sxy += ws[i] * xs[i] * ys[i]; }
    const slope = (sw * sxy - sx * sy) / (sw * sxx - sx * sx || 1);
    const intercept = (sy - slope * sx) / sw;
    let res = 0;
    for (let i = 0; i < xs.length; i++) { res += ws[i] * (ys[i] - intercept - slope * xs[i]) ** 2; }
    return [intercept, slope, Math.sqrt(res / (sw || 1))];
}
