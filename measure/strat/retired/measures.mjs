// The scoring analyzer - one analysis for every note scored (the sets' recordings, the model's notes, the controls'), and
// the distances between two notes' analyses, by measure.
//
// A note is analyzed from its onset to 3 seconds after it (set A's files fade out after 3 seconds - the maker's edit),
// with the measuring pipeline's own tracking (analyzeNote - its own pitch and inharmonicity fit, not fitPitch's: see
// pipecheck.json). Its measures:
// - its inharmonicity (B) and its partials' stretch (cents from n f1), and its pitch over time (the glide - cents re
//   its pitch at 2 - 2.5 s, at 0.03 - 1.5 s)
// - each partial's first fade (dB/s) and its two-stage fit (the knee, and the second fade), floor-aware (analyzeNote stops
//   8 dB above the noise floor)
// - each partial's level over time (re the note's strongest partial at that time)
// - its ear model's spectra (measure/ear.mjs's ERB bands) at moments from 2 ms after its onset (the attack's first
//   milliseconds are excluded - set A's onsets are trimmed)

import {SR, findOnset} from '../dsp.mjs';
import {analyzeNote} from '../eguitar/analyzePiano.mjs';
import {auditorySpectrum} from '../ear.mjs';
import {highPass} from '../eguitar/prep.mjs';

export const WINDOW = 3;
export const LEVEL_TIMES = [0.05, 0.3, 1.0, 2.0];
export const GLIDE_TIMES = [0.03, 0.06, 0.1, 0.2, 0.4, 0.7, 1.0, 1.5];
export const MOMENTS = [[0.002, 1024], [0.012, 2048], [0.05, 4096], [0.2, 8192], [0.6, 8192], [1.5, 8192]];
const r2 = (x) => Math.round(x * 100) / 100;

// A partial's phase at a time - the Hann-windowed correlation
function phasor(samples, center, frequency, size) {
    let re = 0, im = 0;
    const start = Math.round(center - size / 2);
    for (let i = 0; i < size; i++) {
        const at = start + i;
        if (at < 0 || at >= samples.length) { continue; }
        const w = 0.5 - 0.5 * Math.cos(2 * Math.PI * i / size), ph = 2 * Math.PI * frequency * at / SR;
        re += samples[at] * w * Math.cos(ph); im -= samples[at] * w * Math.sin(ph);
    }
    return [re, im];
}

// A partial's frequency at a time - its phase's advance over 4 ms
function frequencyAt(samples, time, frequency) {
    const size = 2 * Math.round(Math.max(8 * SR / frequency, 0.02 * SR) / 2), gap = Math.round(0.004 * SR);
    const center = time * SR;
    const [a, b] = phasor(samples, center, frequency, size);
    const [c, d] = phasor(samples, center + gap, frequency, size);
    let dphi = Math.atan2(d, c) - Math.atan2(b, a);
    while (dphi > Math.PI) { dphi -= 2 * Math.PI; }
    while (dphi < -Math.PI) { dphi += 2 * Math.PI; }
    return frequency + dphi * SR / (2 * Math.PI * gap);
}

export function measureNote(samplesIn, note) {
    const filtered = highPass(Float32Array.from(samplesIn));
    const onset = findOnset(filtered);
    const samples = filtered.subarray(onset, Math.min(filtered.length, onset + Math.round(WINDOW * SR)));
    const analysis = analyzeNote(samples, note);
    const {f0, B} = analysis;
    // The partials: their fades and their levels over time
    const partials = analysis.partials.map((p) => {
        const ix = analysis.trackN.indexOf(p.n);
        const levels = LEVEL_TIMES.map((t) => {
            let best = 0;
            analysis.times.forEach((time, k) => { if (Math.abs(time - t) < Math.abs(analysis.times[best] - t)) { best = k; } });
            const value = analysis.tracks[ix][best];
            return value > 0 ? r2(20 * Math.log10(value)) : null;
        });
        return {'n': p.n, 'f': r2(p.frequency), 'level0': r2(p.level0), 'slope1': r2(p.slope1), 'knee': r2(p.knee), 'slope2': r2(p.slope2), 'end': r2(p.end), levels};
    });
    // The glide - on the strongest of the first four partials
    const strongest = partials.filter((p) => p.n <= 4).sort((a, b) => (b.levels[1] ?? -999) - (a.levels[1] ?? -999))[0];
    let glide = null;
    if (strongest) {
        const fRef = strongest.f;
        const late = [2.0, 2.25, 2.5].map((t) => frequencyAt(samples, t, fRef));
        const settled = late.reduce((x, y) => x + y) / late.length;
        glide = {'n': strongest.n, 'cents': GLIDE_TIMES.map((t) => r2(1200 * Math.log2(frequencyAt(samples, t, fRef) / settled)))};
    }
    // The ear's spectra, each moment's bands as dB re the loudest band of the note's moments
    const spectra = MOMENTS.map(([t, size]) => Array.from(auditorySpectrum(samples, Math.round(t * SR), size), (v) => v / size));
    let peak = 0;
    for (const bands of spectra) { for (const v of bands) { peak = Math.max(peak, v); } }
    const ear = spectra.map((bands) => bands.map((v) => r2(Math.max(-60, 10 * Math.log10(Math.max(v / peak, 1e-12))))));
    return {'f0': r2(f0), 'B': Number(B.toPrecision(4)), partials, glide, ear};
}

// The distances between two notes' analyses, by measure - each null where the two have nothing in common to compare
const median = (values) => {
    if (!values.length) { return null; }
    const sorted = [...values].sort((a, b) => a - b);
    return sorted.length % 2 ? sorted[sorted.length >> 1] : 0.5 * (sorted[sorted.length / 2 - 1] + sorted[sorted.length / 2]);
};
const stretch = (B, n) => 600 * Math.log2((1 + B * n * n) / (1 + B));
const fade = (slope) => Math.min(slope, -0.1);
function earDistance(a, b, moments) {
    let total = 0;
    for (const m of moments) {
        let sum = 0, weights = 0;
        a.ear[m].forEach((levelA, ix) => {
            const levelB = b.ear[m][ix];
            const weight = Math.max(0, Math.max(levelA, levelB) + 60) / 60;
            sum += weight * Math.abs(levelA - levelB); weights += weight;
        });
        total += weights ? sum / weights : 0;
    }
    return total / moments.length;
}
export const CATEGORIES = ['frequency', 'decay', 'levels', 'attack', 'perceptual'];
export function distances(a, b) {
    const f1 = Math.min(a.f0, b.f0);
    // Frequencies: the partials' stretch (cents), to 3 kHz
    const ns = [];
    for (let n = 1; n * f1 <= 3000; n++) { ns.push(n); }
    const frequency = ns.length ? ns.reduce((sum, n) => sum + Math.abs(stretch(a.B, n) - stretch(b.B, n)), 0) / ns.length : null;
    // Decay: the partials below 1 kHz that both measured - their first fades' ratio (natural log); above 1 kHz, reported
    const byN = new Map(b.partials.map((p) => [p.n, p]));
    const common = a.partials.filter((p) => byN.has(p.n) && p.slope1 > -199 && byN.get(p.n).slope1 > -199);
    const ratio = (p) => Math.abs(Math.log(fade(p.slope1) / fade(byN.get(p.n).slope1)));
    const decay = median(common.filter((p) => p.f < 1000).map(ratio));
    const decayHigh = median(common.filter((p) => p.f >= 1000).map(ratio));
    // Levels over time: the partials to 5 kHz, re each note's strongest at that time, weighted by loudness
    let sum = 0, weights = 0;
    for (let k = 0; k < LEVEL_TIMES.length; k++) {
        const level = (note) => {
            const values = new Map(note.partials.filter((p) => p.f <= 5000 && p.levels[k] !== null).map((p) => [p.n, p.levels[k]]));
            const top = Math.max(...values.values());
            return new Map([...values].map(([n, v]) => [n, Math.max(-60, v - top)]));
        };
        const la = level(a), lb = level(b);
        for (const n of new Set([...la.keys(), ...lb.keys()])) {
            const x = la.get(n) ?? -60, y = lb.get(n) ?? -60;
            const weight = Math.max(0, Math.max(x, y) + 60) / 60;
            sum += weight * Math.abs(x - y); weights += weight;
        }
    }
    const levels = weights ? sum / weights : null;
    // The attack - the ear's first two moments (2 and 12 ms after the onset); the perceptual score - all of its moments
    const attack = earDistance(a, b, [0, 1]);
    const perceptual = earDistance(a, b, [0, 1, 2, 3, 4, 5]);
    // Pitch over time (information): the glides' largest difference, cents
    const glide = a.glide && b.glide ? Math.max(...a.glide.cents.map((c, k) => Math.abs(c - b.glide.cents[k]))) : null;
    return {frequency, decay, levels, attack, perceptual, decayHigh, glide};
}
