// Measure a drum hit - its tones (spectral peaks that ring: each a decaying sinusoid, with two fades) and its noise (each
// third-octave band's level - less the tones' - with its rise and its two fades)
import {SR, dB, findHit, findOnset, median, spectrum} from '../dsp.js';

export const BANDS = Array.from({'length': 31}, (unused, ix) => 25 * 2 ** (ix / 3));

// The amplitude of a frequency in a Hann window of samples centered at "center"
function toneAmplitude(samples, frequency, center, size) {
    const start = Math.round(center - size / 2);
    let re = 0, im = 0, sw = 0;
    const w0 = 2 * Math.PI * frequency / SR;
    for (let offset = 0; offset < size; offset++) {
        const ix = start + offset;
        const weight = 0.5 - 0.5 * Math.cos(2 * Math.PI * offset / size);
        sw += weight;
        if (ix < 0 || ix >= samples.length) { continue; }
        re += samples[ix] * weight * Math.cos(w0 * offset);
        im -= samples[ix] * weight * Math.sin(w0 * offset);
    }
    return 2 * Math.hypot(re, im) / sw;
}

// Fit a level curve (dB) with two continuous lines - [level at t = 0, first slope, knee, second slope]
// - weighted, each level counts as its amplitude does (a loud burst is fitted before a quiet tail)
export function fitTwo(ts, ls, weighted = false) {
    const count = ts.length;
    const top = Math.max(...ls);
    const ws = ls.map((level) => (weighted ? Math.max(10 ** ((level - top) / 20), 0.003) : 1));
    if (count < 3) {
        return [ls[0] ?? -120, -200, 0.05, -200];
    }
    let best = null;
    const knees = [];
    for (let ixKnee = 2; ixKnee < count - 1; ixKnee += Math.max(1, Math.floor(count / 40))) { knees.push(ts[ixKnee]); }
    knees.push(ts[count - 1]);
    for (const knee of knees) {
        // Least squares on [1, min(t, knee), max(t - knee, 0)]
        const matrix = [[0, 0, 0], [0, 0, 0], [0, 0, 0]], vector = [0, 0, 0];
        for (let ixTime = 0; ixTime < count; ixTime++) {
            const row = [1, Math.min(ts[ixTime], knee), Math.max(ts[ixTime] - knee, 0)];
            for (let ixRow = 0; ixRow < 3; ixRow++) {
                vector[ixRow] += ws[ixTime] * row[ixRow] * ls[ixTime];
                for (let ixColumn = 0; ixColumn < 3; ixColumn++) { matrix[ixRow][ixColumn] += ws[ixTime] * row[ixRow] * row[ixColumn]; }
            }
        }
        if (matrix[2][2] === 0) { matrix[2][2] = 1; }
        const solution = solve3(matrix, vector);
        if (solution === null) { continue; }
        const [level0, slope1, slope2] = solution;
        let err = 0;
        for (let ixTime = 0; ixTime < count; ixTime++) {
            err += ws[ixTime] * (ls[ixTime] - level0 - slope1 * Math.min(ts[ixTime], knee) - slope2 * Math.max(ts[ixTime] - knee, 0)) ** 2;
        }
        if (best === null || err < best.err) { best = {err, 'fit': [level0, slope1, knee, slope2]}; }
    }
    return best.fit;
}

function solve3(matrix, vector) {
    const rows = matrix.map((row, ixRow) => [...row, vector[ixRow]]);
    for (let column = 0; column < 3; column++) {
        let pivot = column;
        for (let row = column + 1; row < 3; row++) { if (Math.abs(rows[row][column]) > Math.abs(rows[pivot][column])) { pivot = row; } }
        if (Math.abs(rows[pivot][column]) < 1e-12) { return null; }
        [rows[column], rows[pivot]] = [rows[pivot], rows[column]];
        for (let row = 0; row < 3; row++) {
            if (row === column) { continue; }
            const factor = rows[row][column] / rows[column][column];
            for (let cell = column; cell < 4; cell++) { rows[row][cell] -= factor * rows[column][cell]; }
        }
    }
    return [0, 1, 2].map((ix) => rows[ix][3] / rows[ix][ix]);
}

// A recording's floor - the second lowest of a level measured at twenty times from 30% to 90% of its length (the
// recordings fade to silence at their ends)
function lateFloor(levelAt, length, win) {
    const levels = [];
    for (let step = 0; step < 20; step++) { levels.push(levelAt(Math.round((0.3 + 0.6 * step / 19) * (length - win)))); }
    levels.sort((level1, level2) => level1 - level2);
    return levels[1];
}

const fitLevel = ([l0, s1, knee, s2], time) => l0 + s1 * Math.min(time, knee) + s2 * Math.max(time - knee, 0);

// Subtract a tone from samples - the samples shifted down by the tone's frequency, smoothed (twice by a moving average,
// a triangle a "seconds" long - so the tone's envelope, and its pitch's drift, within about 2/seconds Hz), and shifted
// back up. What's left is the samples less the tone, whatever its phase, its envelope, or its small detuning. The
// samples start at the hit, so the average at their start is of those after it - the tone isn't before the hit.
export function subtractTone(samples, frequency, seconds) {
    const {length} = samples, turn = 2 * Math.PI * frequency / SR;
    const half = Math.max(1, Math.round(seconds * SR / 4));
    let re = new Float64Array(length), im = new Float64Array(length);
    for (let ix = 0; ix < length; ix++) { re[ix] = samples[ix] * Math.cos(turn * ix); im[ix] = -samples[ix] * Math.sin(turn * ix); }
    const smooth = (values) => {
        const out = new Float64Array(length), prefix = new Float64Array(length + 1);
        for (let ix = 0; ix < length; ix++) { prefix[ix + 1] = prefix[ix] + values[ix]; }
        for (let ix = 0; ix < length; ix++) {
            const lo = Math.max(0, ix - half), hi = Math.min(length, ix + half + 1);
            out[ix] = (prefix[hi] - prefix[lo]) / (hi - lo);
        }
        return out;
    };
    re = smooth(smooth(re)); im = smooth(smooth(im));
    const out = new Float32Array(length);
    for (let ix = 0; ix < length; ix++) { out[ix] = samples[ix] - 2 * (re[ix] * Math.cos(turn * ix) - im[ix] * Math.sin(turn * ix)); }
    return out;
}


export function analyzeHit(samples, {maxTones = 12, prominence = 10, weighted = false, subtract = false, maxFrequency = 10000}) {
    // The hit starts a millisecond before the first sample, after the onset, that's above a tenth of the peak
    const start = findHit(samples, findOnset(samples), 0.001);
    const hit = samples.subarray(start);
    const seconds = hit.length / SR;

    // The tones - prominent peaks of the spectrum just after the hit
    const toneFits = findTones(hit, 0.002, maxTones, prominence, weighted, [], maxFrequency, subtract);
    return analyzeNoise(hit, toneFits, {weighted, subtract, maxTones, prominence, seconds, maxFrequency});
}


// The window that measures a tone's level over time - four of its periods, or more
export const toneWindow = (frequency) => Math.min(8192, Math.max(1024, 2 ** Math.ceil(Math.log2(4 * SR / frequency))));


// The prominent peaks of a spectrum of samples at a time (seconds), less those within 3% of a known tone's frequency, and
// their fits - each tone's level over time. With "resolve", a peak within one and a half bins of its window
// of a louder one is left out, too - its fit would measure the louder one, within 15 dB (a window's sidelobe, or a mode
// that can't be measured apart from its neighbor, whose fit has them both).
function findTones(hit, at, maxTones, prominence, weighted, known, maxFrequency, resolve = false) {
    const size = 8192, pad = 2;
    const mag = spectrum(hit, Math.round(at * SR), size, pad);
    const binHz = SR / (size * pad);
    const level = Array.from(mag, (value) => dB(value));
    const peaks = [];
    for (let bin = 3; bin < level.length - 3; bin++) {
        const frequency = bin * binHz;
        if (frequency < 20 || frequency > maxFrequency) { continue; }
        if (![-2, -1, 1, 2].every((away) => level[bin] >= level[bin + away])) {
            continue;
        }
        const below = level[bin - 1], middle = level[bin], above = level[bin + 1];
        const delta = 0.5 * (below - above) / (below - 2 * middle + above);
        peaks.push({bin, 'frequency': (bin + delta) * binHz, 'level': middle});
    }
    const isProminent = ({bin}) => {
        const lo = Math.max(1, Math.floor(bin * 2 ** (-1 / 6))), hi = Math.min(level.length - 1, Math.ceil(bin * 2 ** (1 / 6)));
        return !(level[bin] - median(level.slice(lo, hi + 1)) < prominence);
    };

    // The loudest first - so a peak's prominence is measured only if it's loud enough to be kept
    peaks.sort((peak1, peak2) => peak2.level - peak1.level);
    const kept = [];
    let top = null;
    for (const peak of peaks) {
        if (kept.length >= maxTones || (top !== null && peak.level < top - 40)) { break; }
        if (!isProminent(peak)) { continue; }
        top ??= peak.level;
        if ([...kept, ...known].some((tone) => Math.abs(tone.frequency / peak.frequency - 1) < 0.03)) { continue; }
        const apart = 1.5 * SR / toneWindow(peak.frequency);
        if (resolve && [...kept, ...known].some((tone) => Math.abs(tone.frequency - peak.frequency) < apart)) {
            continue;
        }
        kept.push(peak);
    }

    // Each tone's level over time, and its fit
    const toneFits = kept.map(({frequency}) => {
        const win = toneWindow(frequency);
        const hop = win / 8;
        const ts = [], ls = [];
        const floorLevel = lateFloor((center) => dB(toneAmplitude(hit, frequency, center, win)), hit.length, win);
        for (let center = win / 2; center + win / 2 < hit.length; center += hop) {
            const toneLevel = dB(toneAmplitude(hit, frequency, center, win));
            if (toneLevel < floorLevel + 8) { if (ts.length > 3) { break; } continue; }
            ts.push(center / SR); ls.push(toneLevel);
        }
        const fit = fitTwo(ts, ls, weighted);
        return [frequency, ...fit];
    });
    return toneFits;
}


// A hit's noise - and with "subtract", the tones that ring on, found again when the first are taken out
function analyzeNoise(hit, firstToneFits, {weighted, subtract, maxTones, prominence, seconds, maxFrequency}) {
    let toneFits = firstToneFits;

    // The noise - each band's power over time, less the tones'. With "subtract", the tones are subtracted from the hit
    // first (each within the main lobe of the window that measured it - what its fit has), and the noise is what's left; otherwise
    // each tone's fitted power is subtracted from its band's (which leaves a tenth of the band's power, at the least).
    let residual = hit;
    if (subtract) {
        for (const [frequency] of toneFits) { residual = subtractTone(residual, frequency, toneWindow(frequency) / SR); }

        // The tones that the hit's noise hid - prominent peaks of what's left, a moment after the hit - are fit, and
        // subtracted, too
        const top = Math.max(...toneFits.map(([, level]) => level));
        const known = toneFits.map(([frequency]) => ({frequency}));
        const more = findTones(residual, 0.15, maxTones, prominence, weighted, known, maxFrequency, true)
            .filter(([, level]) => level > top - 60);
        for (const [frequency] of more) { residual = subtractTone(residual, frequency, toneWindow(frequency) / SR); }
        toneFits = [...toneFits, ...more];
    }
    // (the bands that have the same window share its spectra)
    const spectra = new Map();
    const spectrumAt = (from, win) => {
        const key = `${win} ${from}`;
        if (!spectra.has(key)) { spectra.set(key, spectrum(residual, from, win)); }
        return spectra.get(key);
    };
    const bandFits = BANDS.map((center) => {
        const win = Math.min(8192, Math.max(256, 2 ** Math.ceil(Math.log2(4 * SR / center))));
        const hop = win / 4;
        const binLo = Math.ceil(center * 2 ** (-1 / 6) * win / SR), binHi = Math.floor(center * 2 ** (1 / 6) * win / SR);
        let sw2 = 0;
        for (let ix = 0; ix < win; ix++) { sw2 += (0.5 - 0.5 * Math.cos(2 * Math.PI * ix / win)) ** 2; }
        const bandPower = (from) => {
            const magnitudes = spectrumAt(from, win);
            let power = 0;
            for (let bin = Math.max(1, binLo); bin <= Math.min(binHi, magnitudes.length - 1); bin++) {
                power += (magnitudes[bin] * win / 4) ** 2;
            }
            return 2 * power / (win * sw2);
        };
        const tonesIn = toneFits.filter(([frequency]) => frequency >= center * 2 ** (-1 / 6) && frequency < center * 2 ** (1 / 6));
        const floorPower = 10 ** (lateFloor((from) => 10 * Math.log10(bandPower(from) + 1e-14), hit.length, win) / 10);
        const ts = [], ls = [];
        for (let from = -win / 2; from + win < hit.length; from += hop) {
            const time = Math.max(0, (from + win / 2) / SR);
            let power = bandPower(from);
            if (!subtract) {
                for (const fit of tonesIn) { power -= 10 ** (fitLevel(fit.slice(1), time) / 10) / 2; }
                power = Math.max(power, 0.1 * bandPower(from), 1e-14);
            }
            power = Math.max(power, 1e-14);
            ts.push(time); ls.push(10 * Math.log10(power));
            if (power < floorPower * 4 && time > 0.2) { break; }
        }
        // The rise - to the band's loudest moment in its first 0.15 seconds - and the fades after it
        let ixPeak = 0;
        for (let ix = 0; ix < ts.length && ts[ix] < 0.15; ix++) { if (ls[ix] > ls[ixPeak]) { ixPeak = ix; } }
        const floorLevel = 10 * Math.log10(floorPower + 1e-14);
        const dts = [], dls = [];
        for (let ix = ixPeak; ix < ts.length; ix++) { if (ls[ix] > floorLevel + 6) { dts.push(ts[ix] - ts[ixPeak]); dls.push(ls[ix]); } }
        const fit = fitTwo(dts, dls, weighted);
        return [fit[0], ts[ixPeak], fit[1], fit[2], fit[3]];
    });
    return {'tones': toneFits, 'bands': bandFits, seconds};
}
