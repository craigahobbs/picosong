// The measuring pipeline checked on notes whose answers are known - before a modeled note goes through it
// (measure/eguitar's analysis: highPass, truePitch, fitPitch, analyzeNote, measureKnock - as analyzeAll.mjs runs them).
// Each case is a sum of exactly decaying sinusoids (each partial its own frequency, level, and fade, or two of them - the
// string's two directions), started in a known phase, optionally with a pitch glide and a noise floor.
//
// usage: node pipecheck.mjs  -> its report (and pipecheck.json)

import {SR, dB, findOnset, noteFrequency} from '../dsp.mjs';
import {fitPitch, highPass, truePitch} from '../eguitar/prep.mjs';
import {analyzeNote} from '../eguitar/analyzePiano.mjs';
import {measureKnock} from '../eguitar/knock.mjs';
import {writeFileSync} from 'node:fs';

const SECONDS = 4.0;
const PRE = Math.round(0.05 * SR);

// A seeded random (mulberry32), so that the check is the same each time
function seeded(seed) {
    let state = seed >>> 0;
    return () => {
        state = (state + 0x6D2B79F5) >>> 0;
        let t = state;
        t = Math.imul(t ^ (t >>> 15), t | 1);
        t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
        return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
}

// A known note: partial n's level (dB) is a plucked string's (a pluck at 1/8 of the string) seen at a pickup at 1/16,
// its fade (dB/s) rises with frequency, and its phase is the case's
function truth(note, B, options = {}) {
    const f0 = noteFrequency(note);
    const partials = [];
    for (let n = 1; n <= 200; n++) {
        const f = n * f0 * Math.sqrt(1 + B * n * n);
        if (f > 16000) { break; }
        const pluck = Math.abs(Math.sin(Math.PI * n / 8)) / (n * n);
        const pickup = Math.abs(Math.sin(Math.PI * n / 16)) * n;
        const level = dB(pluck * pickup) - 6;
        if (level < -95) { continue; }
        const fade = -(1.5 + 0.004 * f);
        partials.push({n, f, level, fade});
    }
    return {note, f0, B, partials, ...options};
}

// A note's samples - each partial a decaying sinusoid, or two (the second direction: its level 'second' dB below, its
// fade 'secondFade' times the first's, its frequency 'beat' Hz higher), with a glide (cents at the start, fading with
// 'glideTau' seconds) and a white noise floor ('noise' dB re full scale)
function render(spec, random) {
    const length = PRE + Math.round(SECONDS * SR);
    const out = new Float64Array(length);
    for (const {f, level, fade} of spec.partials) {
        const components = [[10 ** (level / 20), fade, f]];
        if (spec.second !== undefined) {
            components.push([10 ** ((level + spec.second) / 20), fade * spec.secondFade, f + spec.beat]);
        }
        for (const [amplitude, rate, frequency] of components) {
            const phase0 = spec.phase === 'random' ? 2 * Math.PI * random() : spec.phase === 'sine' ? -Math.PI / 2 : 0;
            let phase = phase0;
            for (let ix = 0; ix < length - PRE; ix++) {
                const t = ix / SR;
                const glide = spec.glide ? 2 ** (spec.glide * Math.exp(-t / spec.glideTau) / 1200) : 1;
                out[PRE + ix] += amplitude * 10 ** (rate * t / 20) * Math.cos(phase);
                phase += 2 * Math.PI * frequency * glide / SR;
            }
        }
    }
    let peak = 0;
    for (const value of out) { peak = Math.max(peak, Math.abs(value)); }
    const samples = new Float32Array(length);
    const noise = spec.noise === undefined ? 0 : 10 ** (spec.noise / 20) * Math.sqrt(3);
    for (let ix = 0; ix < length; ix++) {
        samples[ix] = 0.5 * out[ix] / peak + noise * (2 * random() - 1);
    }
    return {samples, 'scale': dB(0.5 / peak)};
}

// The pipeline, as analyzeAll.mjs runs it
function pipeline(samples, note) {
    const segment = highPass(samples);
    const pitch = truePitch(segment, note, Math.round(0.1 * SR));
    const fixed = fitPitch(segment, pitch, Math.round(0.1 * SR));
    const analysis = analyzeNote(segment, pitch, fixed);
    const frameSize = Math.min(4096, Math.max(1024, 2 ** Math.ceil(Math.log2(8 * SR / fixed.f0))));
    const frames = measureKnock(segment, analysis, findOnset(segment), frameSize, 256, 0.2);
    return {pitch, fixed, analysis, frames};
}

const median = (values) => {
    const sorted = values.filter((v) => Number.isFinite(v)).sort((a, b) => a - b);
    return sorted.length ? sorted[Math.floor(sorted.length / 2)] : NaN;
};
const pct = (values, q) => {
    const sorted = values.filter((v) => Number.isFinite(v)).sort((a, b) => a - b);
    return sorted.length ? sorted[Math.min(sorted.length - 1, Math.floor(q * sorted.length))] : NaN;
};

const NOTES = [40, 45, 50, 55, 59, 64, 69, 76, 83, 88];
const CASES = [
    {'name': 'ideal (B 0, cosine phase)', 'B': 0, 'phase': 'cosine'},
    {'name': 'ideal, random phases', 'B': 0, 'phase': 'random'},
    {'name': 'stiff, B 2e-5', 'B': 2e-5, 'phase': 'random'},
    {'name': 'stiff, B 1e-4', 'B': 1e-4, 'phase': 'random'},
    {'name': 'stiff, B 5e-4 (above the pipeline\'s 3e-4 cap)', 'B': 5e-4, 'phase': 'random'},
    {'name': 'two directions: second -12 dB, fading 0.3x, 0.3 Hz apart', 'B': 2e-5, 'phase': 'random', 'second': -12, 'secondFade': 0.3, 'beat': 0.3},
    {'name': 'two directions: second -25 dB, fading 0.2x, 0 Hz apart', 'B': 2e-5, 'phase': 'random', 'second': -25, 'secondFade': 0.2, 'beat': 0},
    {'name': 'glide: +15 cents fading with 0.1 s', 'B': 2e-5, 'phase': 'random', 'glide': 15, 'glideTau': 0.1},
    {'name': 'noise floor -90 dBFS', 'B': 2e-5, 'phase': 'random', 'noise': -90},
    {'name': 'noise floor -70 dBFS', 'B': 2e-5, 'phase': 'random', 'noise': -70}
];

const report = [];
for (const [ixCase, kase] of CASES.entries()) {
    const rows = [];
    for (const note of NOTES) {
        const random = seeded(1000 * ixCase + note);
        const spec = truth(note, kase.B, kase);
        const {samples, scale} = render(spec, random);
        const {pitch, fixed, analysis, frames} = pipeline(samples, note);
        const byN = new Map(analysis.partials.map((p) => [p.n, p]));
        const loudest = Math.max(...spec.partials.map((p) => p.level));
        const within45 = spec.partials.filter((p) => p.level > loudest - 45);
        const found = within45.filter((p) => byN.has(p.n));
        const levelErrors = [], fadeRatios = [], knees = [], kneeDepths = [];
        for (const p of found) {
            const m = byN.get(p.n);
            // The true level at the start - for two directions, the sum of the two components' amplitudes
            const trueLevel = p.level + scale + (kase.second === undefined ? 0 : dB(1 + 10 ** (kase.second / 20)));
            levelErrors.push(m.level0 - trueLevel);
            fadeRatios.push(m.slope1 / p.fade);
            if (m.knee > 0 && m.slope2 !== m.slope1) {
                knees.push(m);
                kneeDepths.push(m.level0 + m.slope1 * m.knee - (loudest + scale));
            }
        }
        // The knock: the first frame's mid bands (300 Hz - 1 kHz), re the loudest partial's level
        const mids = [8, 9, 10, 11, 12].map((k) => frames[1].bands[k]).filter((x) => x !== null);
        const knock = mids.length ? mids.reduce((a, b) => a + b) / mids.length - (loudest + scale) : null;
        const knockLater = (() => {
            const later = frames.reduce((best, f) => (Math.abs(f.time - 0.1) < Math.abs(best.time - 0.1) ? f : best));
            const m = [8, 9, 10, 11, 12].map((k) => later.bands[k]).filter((x) => x !== null);
            return m.length ? m.reduce((a, b) => a + b) / m.length - (loudest + scale) : null;
        })();
        rows.push({
            note, 'centsError': 1200 * Math.log2(fixed.f0 / spec.f0), 'pitchError': 100 * (pitch - note),
            'B': fixed.B, 'Btrue': kase.B, 'found': found.length, 'within45': within45.length,
            'levelError': median(levelErrors), 'levelErrorAbs90': pct(levelErrors.map(Math.abs), 0.9),
            'fadeRatio': median(fadeRatios), 'fadeRatio10': pct(fadeRatios, 0.1), 'fadeRatio90': pct(fadeRatios, 0.9),
            'knees': knees.length, 'kneeDepth': median(kneeDepths),
            'slope2Ratio': median(knees.map((m) => m.slope2 / m.slope1)), knock, knockLater
        });
    }
    report.push({...kase, rows});
    const f1 = (x) => (Number.isFinite(x) ? x.toFixed(1) : '-');
    const f2 = (x) => (Number.isFinite(x) ? x.toFixed(2) : '-');
    console.log(`\n${kase.name}`);
    console.log('  note  cents   B found  level(med/90%abs)  fade meas/true (10-50-90%)  knees(depth, s2/s1)  knock@0 / @0.1s re loudest');
    for (const r of rows) {
        console.log(`  ${String(r.note).padStart(4)} ${f1(r.centsError).padStart(6)} ${r.B.toExponential(1).padStart(7)} ${String(r.found).padStart(3)}/${String(r.within45).padEnd(3)}` +
            ` ${f2(r.levelError).padStart(6)} ${f2(r.levelErrorAbs90).padStart(6)}   ${f2(r.fadeRatio10)} ${f2(r.fadeRatio)} ${f2(r.fadeRatio90)}` +
            `   ${String(r.knees).padStart(3)} (${f1(r.kneeDepth)}, ${f2(r.slope2Ratio)})   ${f1(r.knock)} / ${f1(r.knockLater)}`);
    }
}
writeFileSync(new URL('pipecheck.json', import.meta.url), JSON.stringify(report, null, 1));
