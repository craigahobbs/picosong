// Measure a drum hit - its tones (spectral peaks that ring: each a decaying sinusoid, with two fades) and its noise (each
// third-octave band's level - less the tones' - with its rise and its two fades)
import {SR, dB, findOnset, spectrum} from './dsp.mjs';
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
export function fitTwo(ts, ls) {
    const n = ts.length;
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
            for (let a = 0; a < 3; a++) { v[a] += row[a] * ls[i]; for (let b = 0; b < 3; b++) { m[a][b] += row[a] * row[b]; } }
        }
        if (m[2][2] === 0) { m[2][2] = 1; }
        const x = solve3(m, v);
        if (x === null) { continue; }
        let err = 0;
        for (let i = 0; i < n; i++) { err += (ls[i] - x[0] - x[1] * Math.min(ts[i], knee) - x[2] * Math.max(ts[i] - knee, 0)) ** 2; }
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

export function analyzeHit(samples, {maxTones = 12, prominence = 10} = {}) {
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
    const size = 8192, pad = 2;
    const mag = spectrum(hit, Math.round(0.002 * SR), size, pad);
    const binHz = SR / (size * pad);
    const level = Array.from(mag, (v) => dB(v));
    const tones = [];
    for (let k = 3; k < level.length - 3; k++) {
        const f = k * binHz;
        if (f < 20 || f > 10000) { continue; }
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
        if (kept.some((k) => Math.abs(k.frequency / t.frequency - 1) < 0.03)) { continue; }
        kept.push(t);
    }

    // Each tone's level over time, and its fit
    const toneFits = kept.map(({frequency}) => {
        const win = Math.min(8192, Math.max(1024, 2 ** Math.ceil(Math.log2(4 * SR / frequency))));
        const hop = win / 8;
        const ts = [], ls = [];
        const floorLevel = lateFloor((center) => dB(toneAmplitude(hit, frequency, center, win)), hit.length, win);
        for (let center = win / 2; center + win / 2 < hit.length; center += hop) {
            const l = dB(toneAmplitude(hit, frequency, center, win));
            if (l < floorLevel + 8) { if (ts.length > 3) { break; } continue; }
            ts.push(center / SR); ls.push(l);
        }
        const fit = fitTwo(ts, ls);
        return [frequency, ...fit];
    });

    // The noise - each band's power over time, less the tones'
    const bandFits = BANDS.map((center) => {
        const win = Math.min(8192, Math.max(256, 2 ** Math.ceil(Math.log2(4 * SR / center))));
        const hop = win / 4;
        const binLo = Math.ceil(center * 2 ** (-1 / 6) * win / SR), binHi = Math.floor(center * 2 ** (1 / 6) * win / SR);
        let sw2 = 0;
        for (let k = 0; k < win; k++) { sw2 += (0.5 - 0.5 * Math.cos(2 * Math.PI * k / win)) ** 2; }
        const bandPower = (from) => {
            const m = spectrum(hit, from, win);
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
            for (const fit of tonesIn) { p -= 10 ** (fitLevel(fit.slice(1), t) / 10) / 2; }
            p = Math.max(p, 0.1 * bandPower(from), 1e-14);
            ts.push(t); ls.push(10 * Math.log10(p));
            if (p < floorPower * 4 && t > 0.2) { break; }
        }
        // The rise - to the band's loudest moment in its first 0.15 seconds - and the fades after it
        let ixPeak = 0;
        for (let i = 0; i < ts.length && ts[i] < 0.15; i++) { if (ls[i] > ls[ixPeak]) { ixPeak = i; } }
        const floorLevel = 10 * Math.log10(floorPower + 1e-14);
        const dts = [], dls = [];
        for (let i = ixPeak; i < ts.length; i++) { if (ls[i] > floorLevel + 6) { dts.push(ts[i] - ts[ixPeak]); dls.push(ls[i]); } }
        const fit = fitTwo(dts, dls);
        return [fit[0], ts[ixPeak], fit[1], fit[2], fit[3]];
    });
    return {'tones': toneFits, 'bands': bandFits, seconds};
}
