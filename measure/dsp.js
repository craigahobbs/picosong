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
export {aWeight, levelTotal} from '../lib/instruments/util.js';

// The middle of the values (the upper of two)
// (it's found by partitioning, not by sorting them all - each pass keeps the side that the middle is in)
export function median(values) {
    const sorted = Float64Array.from(values), middle = Math.floor(sorted.length / 2);
    let low = 0, high = sorted.length - 1;
    while (low < high) {
        const pivot = sorted[(low + high) >> 1];
        let ixLow = low, ixHigh = high;
        while (ixLow <= ixHigh) {
            while (sorted[ixLow] < pivot) { ixLow++; }
            while (sorted[ixHigh] > pivot) { ixHigh--; }
            if (ixLow <= ixHigh) {
                const swapped = sorted[ixLow];
                sorted[ixLow++] = sorted[ixHigh];
                sorted[ixHigh--] = swapped;
            }
        }
        if (middle <= ixHigh) { high = ixHigh; } else if (middle >= ixLow) { low = ixLow; } else { break; }
    }
    return sorted[middle];
}

// The values' mean
export const mean = (values) => values.reduce((sum, value) => sum + value, 0) / values.length;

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

// A size's turns - for each pair of the transform's passes, its butterflies' (cosines and sines, in the order they're used)
const fftTurns = new Map();
function turnsOf(size) {
    if (!fftTurns.has(size)) {
        const passes = [];
        let quarter = Math.log2(size) % 2 === 0 ? 1 : 2;
        for (; quarter < size; quarter *= 4) {
            const turns = new Float64Array(6 * quarter);
            for (let step = 0; step < quarter; step++) {
                for (let part = 1; part <= 3; part++) {
                    const angle = -2 * Math.PI * part * step / (4 * quarter);
                    turns[6 * step + 2 * part - 2] = Math.cos(angle);
                    turns[6 * step + 2 * part - 1] = Math.sin(angle);
                }
            }
            passes.push({quarter, turns});
        }
        fftTurns.set(size, passes);
    }
    return fftTurns.get(size);
}

// The Fourier transform, in place - its size is a power of two. Two of its passes are done together (radix 4).
export function fft(re, im) {
    const size = re.length;
    for (let ix = 1, reversed = 0; ix < size; ix++) {
        let bit = size >> 1;
        for (; reversed & bit; bit >>= 1) { reversed ^= bit; }
        reversed ^= bit;
        if (ix < reversed) {
            let swapped = re[ix];
            re[ix] = re[reversed];
            re[reversed] = swapped;
            swapped = im[ix];
            im[ix] = im[reversed];
            im[reversed] = swapped;
        }
    }
    if (Math.log2(size) % 2 === 1) {
        for (let ix = 0; ix < size; ix += 2) {
            const bRe = re[ix + 1], bIm = im[ix + 1];
            re[ix + 1] = re[ix] - bRe; im[ix + 1] = im[ix] - bIm; re[ix] += bRe; im[ix] += bIm;
        }
    }
    for (const {quarter, turns} of turnsOf(size)) {
        for (let start = 0; start < size; start += 4 * quarter) {
            for (let step = 0, ixTurn = 0; step < quarter; step++, ixTurn += 6) {
                const ixA = start + step, ixB = ixA + quarter, ixC = ixB + quarter, ixD = ixC + quarter;
                // (the bits are reversed, so the second quarter is the third's turn)
                const bRe = re[ixB] * turns[ixTurn + 2] - im[ixB] * turns[ixTurn + 3];
                const bIm = re[ixB] * turns[ixTurn + 3] + im[ixB] * turns[ixTurn + 2];
                const cRe = re[ixC] * turns[ixTurn] - im[ixC] * turns[ixTurn + 1];
                const cIm = re[ixC] * turns[ixTurn + 1] + im[ixC] * turns[ixTurn];
                const dRe = re[ixD] * turns[ixTurn + 4] - im[ixD] * turns[ixTurn + 5];
                const dIm = re[ixD] * turns[ixTurn + 5] + im[ixD] * turns[ixTurn + 4];
                const sRe = re[ixA] + bRe, sIm = im[ixA] + bIm, tRe = re[ixA] - bRe, tIm = im[ixA] - bIm;
                const uRe = cRe + dRe, uIm = cIm + dIm, vRe = cRe - dRe, vIm = cIm - dIm;
                re[ixA] = sRe + uRe; im[ixA] = sIm + uIm; re[ixC] = sRe - uRe; im[ixC] = sIm - uIm;
                re[ixB] = tRe + vIm; im[ixB] = tIm - vRe; re[ixD] = tRe - vIm; im[ixD] = tIm + vRe;
            }
        }
    }
}

// The power of each of a real signal's frequencies, below half its rate - its "size" samples (a power of two) are given by index. It's
// a transform of half the size: the even samples are its real parts, and the odd its imaginary.
export function powerSpectrum(size, valueAt) {
    const half = size / 2;
    const re = new Float64Array(half), im = new Float64Array(half), power = new Float64Array(half);
    for (let ix = 0; ix < half; ix++) { re[ix] = valueAt(2 * ix); im[ix] = valueAt(2 * ix + 1); }
    fft(re, im);
    power[0] = (re[0] + im[0]) ** 2;
    const step = Math.PI / half, turnRe = Math.cos(step), turnIm = -Math.sin(step);
    let wRe = 1, wIm = 0;
    for (let ix = 1; ix < half; ix++) {
        const next = wRe * turnRe - wIm * turnIm;
        wIm = wRe * turnIm + wIm * turnRe; wRe = next;
        const other = half - ix;
        const evenRe = (re[ix] + re[other]) / 2, evenIm = (im[ix] - im[other]) / 2;
        const oddRe = (im[ix] + im[other]) / 2, oddIm = (re[other] - re[ix]) / 2;
        const xRe = evenRe + oddRe * wRe - oddIm * wIm, xIm = evenIm + oddRe * wIm + oddIm * wRe;
        power[ix] = xRe * xRe + xIm * xIm;
    }
    return power;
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
    const hann = hannWindow(size);
    const first = Math.max(0, -start), last = Math.min(size, samples.length - start);
    const mag = powerSpectrum(size * pad, (ix) => (ix >= first && ix < last ? samples[start + ix] * hann[ix] : 0));
    for (let ix = 0; ix < mag.length; ix++) { mag[ix] = Math.sqrt(mag[ix]) * 4 / size; }
    return mag;
}

// The peak near a frequency - its interpolated frequency and its amplitude, searching +-width Hz
export function peakNear(mag, binHz, frequency, width) {
    const lo = Math.max(1, Math.floor((frequency - width) / binHz));
    const hi = Math.min(mag.length - 2, Math.ceil((frequency + width) / binHz));
    let best = -1;
    for (let ix = lo; ix <= hi; ix++) { if (best < 0 || mag[ix] > mag[best]) { best = ix; } }
    if (best < 0) { return null; }
    const below = Math.log(mag[best - 1] + 1e-12), middle = Math.log(mag[best] + 1e-12), above = Math.log(mag[best + 1] + 1e-12);
    const denom = below - 2 * middle + above;
    const delta = denom >= 0 ? 0 : Math.max(-0.5, Math.min(0.5, 0.5 * (below - above) / denom));
    return {'frequency': (best + delta) * binHz, 'amplitude': Math.exp(middle - 0.25 * (below - above) * delta), 'bin': best};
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

// A note's start - the first sample by which the last 1.5 ms is as loud as a quarter of the note's loudest 1.5 ms, and no more than 0.2 s
// before that (a note is at its loudest within 0.11 s, and its player's hand may be heard half a second before it). It needs no silence
// before the note. A note that wasn't recorded has nothing before it, and may swell for longer, so it's looked for from its first sample
// ("before" is Infinity). (findOnset's noise is what's before the peak, and where a recording starts at its note, that's the note's own: it
// finds nothing that's louder, and gives the peak's place, as much as a tenth of a second late)
const START_LEAST = 0.25, START_BEFORE = 0.2;
export function findStart(samples, before = START_BEFORE) {
    const win = 64, powers = new Float64Array(samples.length);
    let power = 0, loudest = 0;
    for (let ix = 0; ix < samples.length; ix++) {
        power += samples[ix] ** 2 - (ix >= win ? samples[ix - win] ** 2 : 0);
        powers[ix] = power;
        if (power > powers[loudest]) { loudest = ix; }
    }
    const from = Math.max(0, loudest - Math.round(before * SR));
    return from + powers.subarray(from).findIndex((value) => value >= START_LEAST ** 2 * powers[loudest]);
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
    for (let ix = 0; ix < xs.length; ix++) {
        sw += ws[ix];
        sx += ws[ix] * xs[ix];
        sy += ws[ix] * ys[ix];
        sxx += ws[ix] * xs[ix] * xs[ix];
        sxy += ws[ix] * xs[ix] * ys[ix];
    }
    const slope = (sw * sxy - sx * sy) / (sw * sxx - sx * sx || 1);
    const intercept = (sy - slope * sx) / sw;
    let res = 0;
    for (let ix = 0; ix < xs.length; ix++) { res += ws[ix] * (ys[ix] - intercept - slope * xs[ix]) ** 2; }
    return [intercept, slope, Math.sqrt(res / (sw || 1))];
}
