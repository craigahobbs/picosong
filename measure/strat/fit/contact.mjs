// A note's sign of fret contact - the level between its partials. A string that strikes a fret is hit, again and
// again, at times its own motion doesn't keep: broadband energy, which fills the gaps between its partials. A string
// that strikes nothing has only its partials there (and the recording's noise). So: the note's spectrum over time (a
// Blackman-Harris window, 16 periods long - its sidelobes are 92 dB down, so a partial doesn't leak into the gaps), and
// in each frame the level of the gaps in a band - each stretch of the partials' spacing's lower quartile, the stretches'
// median (dB re the note's peak, per bin). The note's floor is its gaps' level late in the note (2.2 s on - the
// recording's noise; a contact that lasts the whole note raises it, and is missed). The sign is the gaps' excess over
// the floor.
//
// contactSign(samples, f1) -> {floor, excess, at, frames: [[t, gaps, partials]]}: the largest excess (dB) of the frames from
// FROM to UNTIL, and its time. The samples are an edited note's (recording.mjs: from its onset, normalized).

import {SR, fft} from '../../dsp.mjs';

// The band (Hz): above the low partials, which a glide smears into a low note's narrow gaps, and below the pickup's and
// the cable's roll-off (a high note's gaps are wide - the lower quartile of a stretch is clear of its partial)
const BAND = [1500, 6500];
// The frames judged (their centres, s): after the attack's own noise, to where the floor is measured
export const FROM = 0.012, UNTIL = 2.0, FLOOR_FROM = 2.2;

const windows = new Map();
function blackmanHarris(size) {
    if (!windows.has(size)) {
        const w = new Float64Array(size);
        for (let i = 0; i < size; i++) {
            const x = 2 * Math.PI * (i + 0.5) / size;
            w[i] = 0.35875 - 0.48829 * Math.cos(x) + 0.14128 * Math.cos(2 * x) - 0.01168 * Math.cos(3 * x);
        }
        windows.set(size, w);
    }
    return windows.get(size);
}

// A note's frame size: 16 periods, a power of two, from 2048 to 8192
export function frameSize(f1) {
    return 2 ** Math.max(11, Math.min(13, Math.ceil(Math.log2(16 * SR / f1))));
}

export function contactSign(samples, f1) {
    const size = frameSize(f1), hop = size / 8, bin = SR / size, w = blackmanHarris(size);
    const [lo, hi] = BAND;
    const width = Math.max(6, Math.round(f1 / bin));
    const frames = [];
    for (let start = 0; start + size <= samples.length; start += hop) {
        const re = new Float64Array(size), im = new Float64Array(size);
        for (let i = 0; i < size; i++) { re[i] = samples[start + i] * w[i]; }
        fft(re, im);
        const gaps = [], peaks = [];
        for (let k0 = Math.round(lo / bin); k0 + width <= Math.round(hi / bin); k0 += width) {
            const powers = [];
            for (let k = k0; k < k0 + width; k++) { powers.push(re[k] * re[k] + im[k] * im[k]); }
            powers.sort((a, b) => a - b);
            gaps.push(powers[Math.floor(width / 4)]);
            peaks.push(powers.at(-1));
        }
        gaps.sort((a, b) => a - b);
        peaks.sort((a, b) => a - b);
        // (per bin, re a full-scale sinusoid's peak: the window's sum is 0.35875 size); and the partials' level - the
        // stretches' peaks' median
        const scale = (0.35875 * size / 2) ** 2;
        const level = 10 * Math.log10(gaps[gaps.length >> 1] / scale + 1e-30);
        frames.push([(start + size / 2) / SR, level, 10 * Math.log10(peaks[peaks.length >> 1] / scale + 1e-30)]);
    }
    const late = frames.filter(([t]) => t >= FLOOR_FROM).map(([, level]) => level).sort((a, b) => a - b);
    const floor = late.length ? late[late.length >> 1] : Math.min(...frames.map(([, level]) => level));
    let excess = -Infinity, at = null;
    for (const [t, level] of frames) {
        // (a frame is judged if it starts after the attack: its centre from FROM + half a frame)
        if (t - size / 2 / SR >= FROM - 1e-9 && t <= UNTIL && level - floor > excess) { excess = level - floor; at = t; }
    }
    return {floor, excess, at, frames};
}
