// Analyze the real piano notes: each note's tuning and inharmonicity, and each partial's level and decay.
// usage: node analyze.mjs  -> analysis.json

import {SR, dB, findOnset, lineFit, noteFrequency, peakNear, readWav, spectrum} from '../../dsp.mjs';
import {readdirSync, writeFileSync} from 'node:fs';

const REF = new URL('ref/', import.meta.url).pathname;
const SKIP_FIT = true;
const NAMES = {'C': 0, 'Db': 1, 'D': 2, 'Eb': 3, 'E': 4, 'F': 5, 'Gb': 6, 'G': 7, 'Ab': 8, 'A': 9, 'Bb': 10, 'B': 11};
const MAXF = 16000;

export function analyzeNote(samples, note, fixed = null) {
    const onset = findOnset(samples);
    const nominal = noteFrequency(note);

    // The tuning and the inharmonicity, from a long frame shortly after the attack
    const size = note < 48 ? 65536 : note < 72 ? 32768 : 16384;
    const pad = 2;
    const mag = spectrum(samples, onset + Math.round(0.02 * SR), size, pad);
    const binHz = SR / (size * pad);
    let peakAll = 0;
    for (const value of mag) { peakAll = Math.max(peakAll, value); }
    let f0 = nominal, B = note < 40 ? 3e-4 : note < 70 ? 2e-4 : 1e-3;
    let found = [];
    for (let pass = 0; pass < 4; pass++) {
        found = [];
        const nMax = Math.min([12, 30, 60, 120][pass], Math.floor(MAXF / f0));
        for (let n = 1; n <= nMax; n++) {
            const predicted = n * f0 * Math.sqrt(1 + B * n * n);
            if (predicted > MAXF) { break; }
            const peak = peakNear(mag, binHz, predicted, Math.min(0.25 * f0, 4 + predicted * 0.004));
            if (peak !== null && peak.amplitude > peakAll * 10 ** (-60 / 20)) {
                found.push({n, 'frequency': peak.frequency, 'amplitude': peak.amplitude});
            }
        }
        // (f_n / n)^2 = f0^2 + f0^2 B n^2
        const usable = found.filter(({n}) => n >= (note < 36 ? 2 : 1));
        if (usable.length >= 3) {
            const [intercept, slope] = lineFit(usable.map(({n}) => n * n), usable.map(({n, frequency}) => (frequency / n) ** 2));
            if (intercept > 0) {
                f0 = Math.sqrt(intercept);
                B = Math.max(slope / intercept, 1e-6);
            }
        }
    }

    if (fixed !== null) {
        ({f0, B} = fixed);
    }

    // Track each partial: its amplitude in frames over time
    const partials = [];
    for (let n = 1; n <= 250; n++) {
        const frequency = n * f0 * Math.sqrt(1 + B * n * n);
        if (frequency > MAXF) { break; }
        partials.push({n, frequency});
    }
    const frameSize = Math.max(2048, 2 ** Math.ceil(Math.log2(5 * SR / f0)));
    const hop = 512;
    const tPad = 2;
    const tBinHz = SR / (frameSize * tPad);
    const seconds = Math.min((samples.length - onset) / SR - frameSize / SR, 30);
    const times = [];
    const tracks = partials.map(() => []);
    const floorTrack = [];
    for (let start = onset; (start - onset) / SR < seconds; start += hop * ((start - onset) / SR > 1.5 ? 4 : 1)) {
        const frame = spectrum(samples, start, frameSize, tPad);
        times.push((start - onset + frameSize / 2) / SR);
        partials.forEach(({frequency}, ix) => {
            const peak = peakNear(frame, tBinHz, frequency, Math.min(0.3 * f0, 1.5 * SR / frameSize));
            tracks[ix].push(peak === null ? 0 : peak.amplitude);
        });
        // A noise floor - the median magnitude between 2 and 8 kHz, between partials
        const values = [];
        for (let bin = Math.floor(2000 / tBinHz); bin < Math.floor(8000 / tBinHz); bin += 7) { values.push(frame[bin]); }
        values.sort((a, b) => a - b);
        floorTrack.push(values[Math.floor(values.length / 2)]);
    }

    // Fit each partial's envelope with two straight lines in dB (a two-stage decay), from its peak to where it nears the floor
    const result = [];
    partials.forEach(({n, frequency}, ix) => {
        const levels = tracks[ix].map((value) => dB(value));
        let ixPeak = 0;
        for (let i = 0; i < Math.min(levels.length, 40); i++) { if (levels[i] > levels[ixPeak]) { ixPeak = i; } }
        const peakLevel = levels[ixPeak];
        if (peakLevel < dB(floorTrack[ixPeak]) + 10) { return; }
        // The usable range - until the level is within 8 dB of the floor (smoothed)
        let ixEnd = ixPeak + 1;
        for (; ixEnd < levels.length; ixEnd++) {
            const floor = dB(floorTrack[ixEnd]) + 8;
            const smooth = (levels[ixEnd] + (levels[ixEnd - 1] ?? levels[ixEnd]) + (levels[ixEnd + 1] ?? levels[ixEnd])) / 3;
            if (smooth < floor || smooth < peakLevel - 70) { break; }
        }
        const xs = times.slice(ixPeak, ixEnd), ys = levels.slice(ixPeak, ixEnd);
        if (xs.length < 4) {
            result.push({n, frequency, 'level': peakLevel, 'level0': peakLevel, 'slope1': -200, 'knee': 0, 'slope2': -200, 'end': times[ixEnd] ?? 0});
            return;
        }
        // Single line, and the best two-line fit (by its knee)
        let best = null;
        const [i0, s0, r0] = lineFit(xs, ys);
        best = {'level0': i0, 'slope1': s0, 'knee': xs[xs.length - 1], 'slope2': s0, 'rms': r0};
        for (let k = 3; k < xs.length - 3; k += Math.max(1, Math.floor(xs.length / 60))) {
            const [a1, b1, r1] = lineFit(xs.slice(0, k + 1), ys.slice(0, k + 1));
            const kneeLevel = a1 + b1 * xs[k];
            // The second line starts at the knee level
            const xs2 = xs.slice(k).map((x) => x - xs[k]), ys2 = ys.slice(k).map((y) => y - kneeLevel);
            let sxy = 0, sxx = 0;
            for (let i = 0; i < xs2.length; i++) { sxy += xs2[i] * ys2[i]; sxx += xs2[i] * xs2[i]; }
            const b2 = sxx ? sxy / sxx : b1;
            let r2 = 0;
            for (let i = 0; i < xs2.length; i++) { r2 += (ys2[i] - b2 * xs2[i]) ** 2; }
            const rms = Math.sqrt((r1 * r1 * (k + 1) + r2) / (xs.length + 1));
            if (rms < best.rms - 0.05 && b2 > b1) {
                best = {'level0': a1, 'slope1': b1, 'knee': xs[k], 'slope2': b2, rms};
            }
        }
        // A partial that rises at first (its strings' beating) starts at its peak - not above it
        best.level0 = Math.min(best.level0, peakLevel + 1);
        result.push({n, frequency, 'level': peakLevel, ...best, 'end': xs[xs.length - 1]});
    });
    return {f0, B, 'cents': 1200 * Math.log2(f0 / nominal), 'peak': dB(peakAll), 'partials': result, times, tracks, 'trackN': partials.map(({n}) => n)};
}

if (process.argv[1] === new URL(import.meta.url).pathname) {
    const out = [];
    for (const file of readdirSync(REF).filter((name) => name.endsWith('.wav')).sort()) {
        const [, dyn, name] = file.match(/^Piano\.(\w+)\.(\w+)\.wav$/);
        const [, pitch, octave] = name.match(/^([A-G]b?)(\d)$/);
        const note = 12 * (Number(octave) + 1) + NAMES[pitch];
        const samples = readWav(REF + file);
        const analysis = analyzeNote(samples, note);
        out.push({note, name, dyn, ...analysis});
        const p = analysis.partials;
        const fmt = (x) => x.toFixed(1);
        console.log(`${name.padEnd(4)} ${dyn.padEnd(2)} f0=${analysis.f0.toFixed(2)} (${fmt(analysis.cents)}c) B=${analysis.B.toExponential(2)} partials=${p.length}` +
            ` p1: ${p[0] ? `${fmt(p[0].level0)}dB ${fmt(p[0].slope1)}/${fmt(p[0].slope2)} dB/s knee ${p[0].knee.toFixed(2)}` : '-'}`);
    }
    writeFileSync(new URL('analysis.json', import.meta.url), JSON.stringify(out));
}
