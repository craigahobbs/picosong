// A rendered note's description - what hearing's thresholds are about: its pitch, its glide, its inharmonicity, each
// partial's level over time and its decay, and its onset. The note's modes are known (the engine's), so each partial is
// measured where it is: its energy in a band of the fundamental's width around it (a hard pluck's tension glides it),
// and its frequency by its phase's advance.
//
// describe(samples, modes) -> {f1, glide, B, partials: [{n, f, levels, decay1, decay2}], level, onset}

import {SR, spectrum} from '../dsp.mjs';
import {auditorySpectrum} from '../ear.mjs';

export const LEVEL_TIMES = [0.02, 0.1, 0.3, 1.0, 2.0];
export const GLIDE_TIMES = [0.03, 0.1, 0.3];
const SETTLED = [1.6, 2.0];
const MAX_F = 10000, MAX_N = 60;
// The ear's spectra (ERB bands, ear-weighted - ../ear.mjs) over spans: [from, to, frame size] - each band's power
// averaged over the span's frames (half-overlapped), as the ear integrates; a snapshot would read a beating pair of
// partials (a fretted note's two directions) at its beat's phase. The first is the onset (its first 23 ms).
export const EAR_SPANS = [[0, 0.023, 1024], [0.01, 0.06, 2048], [0.05, 0.25, 4096], [0.25, 0.75, 4096], [0.75, 1.5, 4096], [1.5, 2.5, 4096]];

function hann(size) {
    const w = new Float64Array(size);
    for (let i = 0; i < size; i++) { w[i] = 0.5 - 0.5 * Math.cos(2 * Math.PI * (i + 0.5) / size); }
    return w;
}
const windows = new Map();
function windowOf(size) {
    if (!windows.has(size)) { windows.set(size, hann(size)); }
    return windows.get(size);
}

// A partial's complex amplitude at a time (the window centred there) and frequency - the Hann-windowed correlation,
// normalized so that a sinusoid of amplitude a reads a
function phasor(samples, centre, frequency, size) {
    const w = windowOf(size);
    let re = 0, im = 0, sum = 0;
    const start = Math.round(centre * SR - size / 2);
    const step = 2 * Math.PI * frequency / SR;
    for (let i = 0; i < size; i++) {
        const at = start + i;
        sum += w[i];
        if (at < 0 || at >= samples.length) { continue; }
        const ph = step * at;
        re += samples[at] * w[i] * Math.cos(ph); im -= samples[at] * w[i] * Math.sin(ph);
    }
    return [2 * re / sum, 2 * im / sum];
}

// A partial's frequency near a time: its phase's advance between two windows (gap) - iterated once
function frequencyAt(samples, time, frequency, size) {
    const gap = Math.round(0.25 * size);
    let f = frequency;
    for (let pass = 0; pass < 2; pass++) {
        const [a, b] = phasor(samples, time, f, size), [c, d] = phasor(samples, time + gap / SR, f, size);
        let dphi = Math.atan2(d, c) - Math.atan2(b, a);
        dphi -= 2 * Math.PI * Math.round(dphi / (2 * Math.PI));
        f += dphi * SR / (2 * Math.PI * gap);
    }
    return f;
}

// A partial's level (dB re 1 V) at a time: its band's energy, the band the partials' spacing wide, from the frame's
// spectrum (a Hann window: a sinusoid of amplitude a peaks at a, and its power summed across its bins is 1.5 a^2)
function bandLevel(frame, frequency, spacing, size) {
    const bin = SR / size;
    let power = 0;
    for (let k = Math.max(0, Math.ceil((frequency - spacing / 2) / bin)); k <= Math.floor((frequency + spacing / 2) / bin) && k < frame.length; k++) {
        power += frame[k] * frame[k];
    }
    return 10 * Math.log10(power / 1.5 / 2 + 1e-30);
}
function frames(samples, times, size) {
    const out = new Map();
    for (const t of times) {
        const key = t.toFixed(4);
        if (!out.has(key)) { out.set(key, spectrum(samples, Math.round(t * SR - size / 2), size)); }
    }
    return (t) => out.get(t.toFixed(4));
}

function lineFit(xs, ys) {
    const n = xs.length, mx = xs.reduce((a, b) => a + b) / n, my = ys.reduce((a, b) => a + b) / n;
    let sxy = 0, sxx = 0;
    for (let i = 0; i < n; i++) { sxy += (xs[i] - mx) * (ys[i] - my); sxx += (xs[i] - mx) ** 2; }
    return sxy / sxx;
}

export function describe(samples, modes) {
    const z = modes.filter((m) => m.direction === 'z');
    const f1nominal = z[0].frequency;
    const size = 2 ** Math.max(10, Math.min(13, Math.ceil(Math.log2(6 * SR / f1nominal))));
    const seconds = samples.length / SR;
    // The fundamental's frequency, settled, and the glide - cents re the settled frequency
    const fSettled = SETTLED.map((t) => frequencyAt(samples, t, f1nominal, size));
    const f1 = fSettled.reduce((a, b) => a + b) / fSettled.length;
    const glideSize = 2 ** Math.max(10, Math.min(12, Math.ceil(Math.log2(4 * SR / f1nominal))));
    const glide = GLIDE_TIMES.map((t) => 1200 * Math.log2(frequencyAt(samples, Math.max(t, glideSize / 2 / SR), f1, glideSize) / f1));
    // The partials - where the modes are (the z direction's; the y direction's are within a few cents)
    const partials = [];
    const spanTimes = (from, to) => { const ts = []; for (let k = 0; from + 0.05 * k <= to + 1e-9; k++) { ts.push(from + 0.05 * k); } return ts; };
    const first = spanTimes(Math.max(0.1, size / SR), 1.0), second = seconds >= 2.6 ? spanTimes(1.0, 2.5) : [];
    const levelTimes = LEVEL_TIMES.map((t) => Math.max(t, size / 2 / SR));
    const frame = frames(samples, [...levelTimes, ...first, ...second], size);
    for (const mode of z) {
        if (mode.frequency > MAX_F || mode.n > MAX_N) { break; }
        const f = mode.frequency;
        const levels = levelTimes.map((t) => bandLevel(frame(t), mode.frequency, f1, size));
        // Its decay: a line through its level over two spans (dB/s)
        const span = (ts) => lineFit(ts, ts.map((t) => bandLevel(frame(t), mode.frequency, f1, size)));
        partials.push({'n': mode.n, f, levels, 'decay1': span(first), 'decay2': second.length ? span(second) : null});
    }
    // B: the note's modes' stretch (the engine's - exact; at a small amplitude: a hard pluck's tension raises every
    // partial together, which is the glide's), f_n / (n f_1) = sqrt((1 + B n^2) / (1 + B)) - a fit of (f_n / n f_1)^2
    // against n^2, partials 1 - 30 below 10 kHz. (Measured from the note, a fretted note's partials are pairs - its two
    // directions, a few cents apart - and their beating moves a frequency's estimate.)
    const fit = z.filter((m) => m.n <= 30 && m.frequency <= MAX_F);
    const xs = fit.map((m) => m.n * m.n), ys = fit.map((m) => (m.frequency / (m.n * z[0].frequency)) ** 2);
    const slope = fit.length > 3 ? lineFit(xs, ys) : null;
    const B = slope === null ? null : slope / (1 - slope);
    // The ear's spectra: each span's bands, dB (re 1 V^2)
    const ear = EAR_SPANS.map(([from, to, n]) => {
        const sum = new Float64Array(auditorySpectrum(samples, 0, 256).length);
        let frames = 0;
        for (let start = Math.round(from * SR); start + n <= Math.max(Math.round(to * SR), Math.round(from * SR) + n); start += n / 2) {
            auditorySpectrum(samples, start, n).forEach((v, k) => { sum[k] += v / n; });
            frames += 1;
        }
        return Array.from(sum, (v) => 10 * Math.log10(v / frames + 1e-30));
    });
    // The note's level: its partials' energy at 0.1 s
    const level = 10 * Math.log10(partials.reduce((sum, p) => sum + 10 ** (p.levels[1] / 10), 0) + 1e-30);
    return {f1, glide, B, partials, level, ear};
}
