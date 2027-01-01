// A rendered note's description - what hearing's thresholds are about: its pitch, its glide, its inharmonicity, each
// partial's level over time and its decay, and its onset. The note's modes are known (the engine's), so each partial is
// measured where it is: its energy in a band of the fundamental's width around it (a hard pluck's tension glides it),
// and its frequency by its phase's advance.
//
// describe(samples, modes) -> {f1, glide, B, partials: [{n, f, levels, decay1, decay2}], level, onset}

import {SR, spectrum} from '../dsp.js';
import {auditorySpectrum} from '../ear.js';

export const LEVEL_TIMES = [0.02, 0.1, 0.3, 1.0, 2.0];
export const GLIDE_TIMES = [0.03, 0.1, 0.3];
const SETTLED = [1.6, 2.0];
// (a note's partials - 60 of them, and a bass's as high as a guitar's lowest note's 60th)
const MAX_F = 10000, MAX_N = 60;
export const LOW_F = 4900;
// The ear's spectra (ERB bands, ear-weighted - ../ear.js) over spans: [from, to, frame size] - each band's power
// averaged over the span's frames (half-overlapped), as the ear integrates; a snapshot would read a beating pair of
// partials (a fretted note's two directions) at its beat's phase. The first is the onset (its first 23 ms).
export const EAR_SPANS = [
    [0, 0.023, 1024], [0.01, 0.06, 2048], [0.05, 0.25, 4096], [0.25, 0.75, 4096], [0.75, 1.5, 4096], [1.5, 2.5, 4096]
];

function hann(size) {
    const weights = new Float64Array(size);
    for (let ix = 0; ix < size; ix++) { weights[ix] = 0.5 - 0.5 * Math.cos(2 * Math.PI * (ix + 0.5) / size); }
    return weights;
}
const windows = new Map();
function windowOf(size) {
    if (!windows.has(size)) { windows.set(size, hann(size)); }
    return windows.get(size);
}

// A partial's complex amplitude at a time (the window centred there) and frequency - the Hann-windowed correlation,
// normalized so that a sinusoid of amplitude a reads a
function phasor(samples, centre, frequency, size) {
    const weights = windowOf(size);
    let re = 0, im = 0, sum = 0;
    const start = Math.round(centre * SR - size / 2);
    const step = 2 * Math.PI * frequency / SR;
    for (let ix = 0; ix < size; ix++) {
        const at = start + ix;
        sum += weights[ix];
        if (at < 0 || at >= samples.length) { continue; }
        const ph = step * at;
        re += samples[at] * weights[ix] * Math.cos(ph); im -= samples[at] * weights[ix] * Math.sin(ph);
    }
    return [2 * re / sum, 2 * im / sum];
}

// How far a note's partials have fallen, together (dB), by some times (s) after its start - its loudness in time, without what
// rings beside its string: each time's frame is this many of the note's periods -> {span (a frame's, s), falls: [{time (a frame's
// middle, s), fallen}]} (the first is the note's start)
const FALL_TIMES = [0, 0.05, 0.1, 0.2, 0.4, 0.8], FALL_PERIODS = 3.5;
export function fallsOf(samples, {partials, f1}) {
    const size = 2 ** Math.max(10, Math.ceil(Math.log2(FALL_PERIODS * SR / f1))), span = size / SR;
    const levels = FALL_TIMES.map((time) => 10 * Math.log10(partials.reduce((sum, partial) => {
        const [re, im] = phasor(samples, time + span / 2, partial.f, size);
        return sum + re * re + im * im;
    }, 1e-20)));
    return {span, 'falls': FALL_TIMES.map((time, ix) => ({'time': time + span / 2, 'fallen': levels[0] - levels[ix]}))};
}

// A partial's frequency near a time: its phase's advance between two windows (gap) - iterated once
function frequencyAt(samples, time, frequency, size) {
    const gap = Math.round(0.25 * size);
    let estimate = frequency;
    for (let pass = 0; pass < 2; pass++) {
        const [re1, im1] = phasor(samples, time, estimate, size), [re2, im2] = phasor(samples, time + gap / SR, estimate, size);
        let dphi = Math.atan2(im2, re2) - Math.atan2(im1, re1);
        dphi -= 2 * Math.PI * Math.round(dphi / (2 * Math.PI));
        estimate += dphi * SR / (2 * Math.PI * gap);
    }
    return estimate;
}

// A partial's level (dB re 1 V) at a time: its band's energy, the band the partials' spacing wide, from the frame's
// spectrum (a Hann window: a sinusoid of amplitude a peaks at a, and its power summed across its bins is 1.5 a^2)
function bandLevel(frame, frequency, spacing, size) {
    const bin = SR / size;
    let power = 0;
    for (let ix = Math.max(0, Math.ceil((frequency - spacing / 2) / bin)); ix <= Math.floor((frequency + spacing / 2) / bin) &&
        ix < frame.length; ix++) {
        power += frame[ix] * frame[ix];
    }
    return 10 * Math.log10(power / 1.5 / 2 + 1e-30);
}
function frames(samples, times, size) {
    const out = new Map();
    for (const time of times) {
        const key = time.toFixed(4);
        if (!out.has(key)) { out.set(key, spectrum(samples, Math.round(time * SR - size / 2), size)); }
    }
    return (time) => out.get(time.toFixed(4));
}

function lineFit(xs, ys) {
    const count = xs.length, mx = xs.reduce((sum, value) => sum + value) / count, my = ys.reduce((sum, value) => sum + value) / count;
    let sxy = 0, sxx = 0;
    for (let ix = 0; ix < count; ix++) { sxy += (xs[ix] - mx) * (ys[ix] - my); sxx += (xs[ix] - mx) ** 2; }
    return sxy / sxx;
}

export function describe(samples, modes) {
    const vertical = modes.filter((mode) => mode.direction === 'z');
    const f1nominal = vertical[0].frequency;
    const size = 2 ** Math.max(10, Math.min(13, Math.ceil(Math.log2(6 * SR / f1nominal))));
    const seconds = samples.length / SR;
    // The fundamental's frequency, settled, and the glide - cents re the settled frequency
    const fSettled = SETTLED.map((time) => frequencyAt(samples, time, f1nominal, size));
    const f1 = fSettled.reduce((sum, value) => sum + value) / fSettled.length;
    const glideSize = 2 ** Math.max(10, Math.min(12, Math.ceil(Math.log2(4 * SR / f1nominal))));
    const glide = GLIDE_TIMES.map((time) => 1200 * Math.log2(frequencyAt(samples, Math.max(time, glideSize / 2 / SR), f1, glideSize) / f1));
    // The partials - where the modes are (the z direction's; the y direction's are within a few cents)
    const partials = [];
    const spanTimes = (from, to) => {
        const ts = [];
        for (let step = 0; from + 0.05 * step <= to + 1e-9; step++) { ts.push(from + 0.05 * step); }
        return ts;
    };
    const first = spanTimes(Math.max(0.1, size / SR), 1.0), second = seconds >= 2.6 ? spanTimes(1.0, 2.5) : [];
    const levelTimes = LEVEL_TIMES.map((time) => Math.max(time, size / 2 / SR));
    const frame = frames(samples, [...levelTimes, ...first, ...second], size);
    for (const mode of vertical) {
        if (mode.frequency > MAX_F || (mode.n > MAX_N && mode.frequency > LOW_F)) { break; }
        const levels = levelTimes.map((time) => bandLevel(frame(time), mode.frequency, f1, size));
        // Its decay: a line through its level over two spans (dB/s)
        const span = (ts) => lineFit(ts, ts.map((time) => bandLevel(frame(time), mode.frequency, f1, size)));
        partials.push({'n': mode.n, 'f': mode.frequency, levels, 'decay1': span(first), 'decay2': second.length ? span(second) : null});
    }
    // B: the note's modes' stretch (the engine's - exact; at a small amplitude: a hard pluck's tension raises every
    // partial together, which is the glide's), f_n / (n f_1) = sqrt((1 + B n^2) / (1 + B)) - a fit of (f_n / n f_1)^2
    // against n^2, partials 1 - 30 below 10 kHz. (Measured from the note, a fretted note's partials are pairs - its two
    // directions, a few cents apart - and their beating moves a frequency's estimate.)
    const fit = vertical.filter((mode) => mode.n <= 30 && mode.frequency <= MAX_F);
    const xs = fit.map((mode) => mode.n * mode.n), ys = fit.map((mode) => (mode.frequency / (mode.n * vertical[0].frequency)) ** 2);
    const slope = lineFit(xs, ys), inharmonicity = slope / (1 - slope);
    // The ear's spectra: each span's bands, dB (re 1 V^2)
    const ear = EAR_SPANS.map(([from, to, frameSize]) => {
        const sum = new Float64Array(auditorySpectrum(samples, 0, 256).length);
        let count = 0;
        for (let start = Math.round(from * SR); start + frameSize <= Math.max(
            Math.round(to * SR), Math.round(from * SR) + frameSize
        ); start += frameSize / 2) {
            auditorySpectrum(samples, start, frameSize).forEach((level, band) => { sum[band] += level / frameSize; });
            count += 1;
        }
        return Array.from(sum, (level) => 10 * Math.log10(level / count + 1e-30));
    });
    // The note's level: its partials' energy at 0.1 s
    const level = 10 * Math.log10(partials.reduce((sum, partial) => sum + 10 ** (partial.levels[1] / 10), 0) + 1e-30);
    return {f1, glide, 'B': inharmonicity, partials, level, ear};
}
