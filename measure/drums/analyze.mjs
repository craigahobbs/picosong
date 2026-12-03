// Measure a drum hit - its tones (spectral peaks that ring: each a decaying sinusoid, with two fades) and its noise (each
// third-octave band's level - less the tones' - with its rise and its two fades)
import {SR, dB, findOnset, spectrum} from '../dsp.mjs';
import {readFileSync} from 'node:fs';

export const BANDS = Array.from({"length": 31}, (unused, ix) => 25 * 2 ** (ix / 3));

export function readMix(name, vl) {
    return new Float32Array(readFileSync(`mix/${name}.${vl}.f32`).buffer.slice(0));
}

// The amplitude of a frequency in a Hann window of samples centered at "center"
function toneAmplitude(samples, frequency, center, size) {
    const start = Math.round(center - size / 2);
    let re = 0, im = 0, sw = 0;
    const w0 = 2 * Math.PI * frequency / SR;
    for (let k = 0; k < size; k++) {
        const ix = start + k;
        const w = 0.5 - 0.5 * Math.cos(2 * Math.PI * k / size);
        sw += w;
        if (ix < 0 || ix >= samples.length) { continue; }
        re += samples[ix] * w * Math.cos(w0 * k);
        im -= samples[ix] * w * Math.sin(w0 * k);
    }
    return 2 * Math.hypot(re, im) / sw;
}

// Fit a level curve (dB) with two continuous lines - [level at t = 0, first slope, knee, second slope]
// - weighted, each level counts as its amplitude does (a loud burst is fitted before a quiet tail)
export function fitTwo(ts, ls, weighted = false) {
    const n = ts.length;
    const top = Math.max(...ls);
    const ws = ls.map((l) => (weighted ? Math.max(10 ** ((l - top) / 20), 0.003) : 1));
    if (n < 3) {
        return [ls[0] ?? -120, -200, 0.05, -200];
    }
    let best = null;
    const knees = [];
    for (let k = 2; k < n - 1; k += Math.max(1, Math.floor(n / 40))) { knees.push(ts[k]); }
    knees.push(ts[n - 1]);
    for (const knee of knees) {
        // Least squares on [1, min(t, knee), max(t - knee, 0)]
        const m = [[0, 0, 0], [0, 0, 0], [0, 0, 0]], v = [0, 0, 0];
        for (let i = 0; i < n; i++) {
            const row = [1, Math.min(ts[i], knee), Math.max(ts[i] - knee, 0)];
            for (let a = 0; a < 3; a++) { v[a] += ws[i] * row[a] * ls[i]; for (let b = 0; b < 3; b++) { m[a][b] += ws[i] * row[a] * row[b]; } }
        }
        if (m[2][2] === 0) { m[2][2] = 1; }
        const x = solve3(m, v);
        if (x === null) { continue; }
        let err = 0;
        for (let i = 0; i < n; i++) { err += ws[i] * (ls[i] - x[0] - x[1] * Math.min(ts[i], knee) - x[2] * Math.max(ts[i] - knee, 0)) ** 2; }
        if (best === null || err < best.err) { best = {err, 'fit': [x[0], x[1], knee, x[2]]}; }
    }
    return best.fit;
}

function solve3(m, v) {
    const a = m.map((row, i) => [...row, v[i]]);
    for (let c = 0; c < 3; c++) {
        let p = c;
        for (let r = c + 1; r < 3; r++) { if (Math.abs(a[r][c]) > Math.abs(a[p][c])) { p = r; } }
        if (Math.abs(a[p][c]) < 1e-12) { return null; }
        [a[c], a[p]] = [a[p], a[c]];
        for (let r = 0; r < 3; r++) {
            if (r === c) { continue; }
            const f = a[r][c] / a[c][c];
            for (let k = c; k < 4; k++) { a[r][k] -= f * a[c][k]; }
        }
    }
    return [0, 1, 2].map((i) => a[i][3] / a[i][i]);
}

// A recording's floor - the second lowest of a level measured at twenty times from 30% to 90% of its length (the
// recordings fade to silence at their ends)
function lateFloor(levelAt, length, win) {
    const levels = [];
    for (let k = 0; k < 20; k++) { levels.push(levelAt(Math.round((0.3 + 0.6 * k / 19) * (length - win)))); }
    levels.sort((x, y) => x - y);
    return levels[1];
}

const fitLevel = ([l0, s1, knee, s2], t) => l0 + s1 * Math.min(t, knee) + s2 * Math.max(t - knee, 0);

// Subtract a tone from samples - the samples shifted down by the tone's frequency, smoothed (twice by a moving average,
// a triangle a "seconds" long - so the tone's envelope, and its pitch's drift, within about 2/seconds Hz), and shifted
// back up. What's left is the samples less the tone, whatever its phase, its envelope, or its small detuning. The
// samples start at the hit, so the average at their start is of those after it - the tone isn't before the hit.
export function subtractTone(samples, frequency, seconds) {
    const n = samples.length, w = 2 * Math.PI * frequency / SR;
    const half = Math.max(1, Math.round(seconds * SR / 4));
    let re = new Float64Array(n), im = new Float64Array(n);
    for (let i = 0; i < n; i++) { re[i] = samples[i] * Math.cos(w * i); im[i] = -samples[i] * Math.sin(w * i); }
    const smooth = (x) => {
        const out = new Float64Array(n), prefix = new Float64Array(n + 1);
        for (let i = 0; i < n; i++) { prefix[i + 1] = prefix[i] + x[i]; }
        for (let i = 0; i < n; i++) { const lo = Math.max(0, i - half), hi = Math.min(n, i + half + 1); out[i] = (prefix[hi] - prefix[lo]) / (hi - lo); }
        return out;
    };
    re = smooth(smooth(re)); im = smooth(smooth(im));
    const out = new Float32Array(n);
    for (let i = 0; i < n; i++) { out[i] = samples[i] - 2 * (re[i] * Math.cos(w * i) - im[i] * Math.sin(w * i)); }
    return out;
}


export function analyzeHit(samples, {maxTones = 12, prominence = 10, weighted = false, subtract = false, maxFrequency = 10000} = {}) {
    const onset = findOnset(samples);
    // Refine the onset - the first sample above a tenth of the peak, less a millisecond
    let peak = 0;
    for (const v of samples) { peak = Math.max(peak, Math.abs(v)); }
    let at = onset;
    while (at < samples.length && Math.abs(samples[at]) < 0.1 * peak) { at++; }
    const start = Math.max(0, at - Math.round(0.001 * SR));
    const hit = samples.subarray(start);
    const seconds = hit.length / SR;

    // The tones - prominent peaks of the spectrum just after the hit
    const {toneFits} = findTones(hit, hit, 0.002, maxTones, prominence, weighted, [], maxFrequency, subtract);
    return analyzeNoise(hit, toneFits, {weighted, subtract, maxTones, prominence, seconds, maxFrequency});
}


// The window that measures a tone's level over time - four of its periods, or more
const toneWindow = (frequency) => Math.min(8192, Math.max(1024, 2 ** Math.ceil(Math.log2(4 * SR / frequency))));


// The prominent peaks of a spectrum of samples at a time (seconds), less those within 3% of a known tone's frequency, and
// their fits - each tone's level over time in "fitSamples". With "resolve", a peak within one and a half bins of its window
// of a louder one is left out, too - its fit would measure the louder one, within 15 dB (a window's sidelobe, or a mode
// that can't be measured apart from its neighbor, whose fit has them both).
function findTones(samples, fitSamples, at, maxTones, prominence, weighted, known, maxFrequency, resolve = false) {
    const size = 8192, pad = 2;
    const mag = spectrum(samples, Math.round(at * SR), size, pad);
    const binHz = SR / (size * pad);
    const level = Array.from(mag, (v) => dB(v));
    const tones = [];
    for (let k = 3; k < level.length - 3; k++) {
        const f = k * binHz;
        if (f < 20 || f > maxFrequency) { continue; }
        if (!(level[k] >= level[k - 1] && level[k] >= level[k + 1] && level[k] >= level[k - 2] && level[k] >= level[k + 2])) { continue; }
        const lo = Math.max(1, Math.floor(k * 2 ** (-1 / 6))), hi = Math.min(level.length - 1, Math.ceil(k * 2 ** (1 / 6)));
        const around = level.slice(lo, hi + 1).sort((x, y) => x - y);
        const background = around[Math.floor(around.length / 2)];
        if (level[k] - background < prominence) { continue; }
        const a = level[k - 1], b = level[k], c = level[k + 1];
        const delta = 0.5 * (a - c) / (a - 2 * b + c || 1);
        tones.push({'frequency': (k + delta) * binHz, 'level': b});
    }
    tones.sort((x, y) => y.level - x.level);
    const kept = [];
    for (const t of tones) {
        if (kept.length >= maxTones) { break; }
        if (t.level < tones[0].level - 40) { break; }
        if ([...kept, ...known].some((k) => Math.abs(k.frequency / t.frequency - 1) < 0.03)) { continue; }
        if (resolve && [...kept, ...known].some((k) => Math.abs(k.frequency - t.frequency) < 1.5 * SR / toneWindow(t.frequency))) { continue; }
        kept.push(t);
    }
    const hit = fitSamples;

    // Each tone's level over time, and its fit
    const toneFits = kept.map(({frequency}) => {
        const win = toneWindow(frequency);
        const hop = win / 8;
        const ts = [], ls = [];
        const floorLevel = lateFloor((center) => dB(toneAmplitude(hit, frequency, center, win)), hit.length, win);
        for (let center = win / 2; center + win / 2 < hit.length; center += hop) {
            const l = dB(toneAmplitude(hit, frequency, center, win));
            if (l < floorLevel + 8) { if (ts.length > 3) { break; } continue; }
            ts.push(center / SR); ls.push(l);
        }
        const fit = fitTwo(ts, ls, weighted);
        return [frequency, ...fit];
    });
    return {kept, toneFits};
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
        const more = findTones(residual, residual, 0.15, maxTones, prominence, weighted, known, maxFrequency, true).toneFits
            .filter(([, level]) => level > top - 60);
        for (const [frequency] of more) { residual = subtractTone(residual, frequency, toneWindow(frequency) / SR); }
        toneFits = [...toneFits, ...more];
    }
    const bandFits = BANDS.map((center) => {
        const win = Math.min(8192, Math.max(256, 2 ** Math.ceil(Math.log2(4 * SR / center))));
        const hop = win / 4;
        const binLo = Math.ceil(center * 2 ** (-1 / 6) * win / SR), binHi = Math.floor(center * 2 ** (1 / 6) * win / SR);
        let sw2 = 0;
        for (let k = 0; k < win; k++) { sw2 += (0.5 - 0.5 * Math.cos(2 * Math.PI * k / win)) ** 2; }
        const bandPower = (from) => {
            const m = spectrum(residual, from, win);
            let p = 0;
            for (let k = Math.max(1, binLo); k <= Math.min(binHi, m.length - 1); k++) { p += (m[k] * win / 4) ** 2; }
            return 2 * p / (win * sw2);
        };
        const tonesIn = toneFits.filter(([f]) => f >= center * 2 ** (-1 / 6) && f < center * 2 ** (1 / 6));
        const floorPower = 10 ** (lateFloor((from) => 10 * Math.log10(bandPower(from) + 1e-14), hit.length, win) / 10);
        const ts = [], ls = [];
        for (let from = -win / 2; from + win < hit.length; from += hop) {
            const t = Math.max(0, (from + win / 2) / SR);
            let p = bandPower(from);
            if (!subtract) {
                for (const fit of tonesIn) { p -= 10 ** (fitLevel(fit.slice(1), t) / 10) / 2; }
                p = Math.max(p, 0.1 * bandPower(from), 1e-14);
            }
            p = Math.max(p, 1e-14);
            ts.push(t); ls.push(10 * Math.log10(p));
            if (p < floorPower * 4 && t > 0.2) { break; }
        }
        // The rise - to the band's loudest moment in its first 0.15 seconds - and the fades after it
        let ixPeak = 0;
        for (let i = 0; i < ts.length && ts[i] < 0.15; i++) { if (ls[i] > ls[ixPeak]) { ixPeak = i; } }
        const floorLevel = 10 * Math.log10(floorPower + 1e-14);
        const dts = [], dls = [];
        for (let i = ixPeak; i < ts.length; i++) { if (ls[i] > floorLevel + 6) { dts.push(ts[i] - ts[ixPeak]); dls.push(ls[i]); } }
        const fit = fitTwo(dts, dls, weighted);
        return [fit[0], ts[ixPeak], fit[1], fit[2], fit[3]];
    });
    return {'tones': toneFits, 'bands': bandFits, seconds};
}
