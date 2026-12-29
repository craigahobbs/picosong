// A note's sign of fret contact - the level between its partials. A string that strikes a fret is hit, again and
// again, at times its own motion doesn't keep: broadband energy, which fills the gaps between its partials. A string
// that strikes nothing has only its partials there (and the recording's noise). So: the note's spectrum over time (a
// Blackman-Harris window, 16 periods long - its sidelobes are 92 dB down, so a partial doesn't leak into the gaps), and
// in each frame the level of the gaps in a band - each stretch of the partials' spacing's lower quartile, the stretches'
// median (dB re the note's peak, per bin). The note's floor is its gaps' level late in the note (2.2 s on - the
// recording's noise; a contact that lasts the whole note raises it, and is missed). The sign is the gaps' excess over
// the floor.
//
// contactSign(samples, f1) -> {floor, frames: [[t, gaps]]}: the floor, and each frame's centre (s) and gaps' level (dB). The
// samples are an edited note's (recording.js: from its onset, normalized).

import {SR, fft} from '../../dsp.js';

// The band (Hz): above the low partials, which a glide smears into a low note's narrow gaps, and below the pickup's and
// the cable's roll-off (a high note's gaps are wide - the lower quartile of a stretch is clear of its partial)
const BAND = [1500, 6500];
// Where the floor is measured from (s)
const FLOOR_FROM = 2.2;

const windows = new Map();
function blackmanHarris(size) {
    if (!windows.has(size)) {
        const weights = new Float64Array(size);
        for (let ix = 0; ix < size; ix++) {
            const phase = 2 * Math.PI * (ix + 0.5) / size;
            weights[ix] = 0.35875 - 0.48829 * Math.cos(phase) + 0.14128 * Math.cos(2 * phase) - 0.01168 * Math.cos(3 * phase);
        }
        windows.set(size, weights);
    }
    return windows.get(size);
}

// A note's frame size: 16 periods, a power of two, from 2048 to 8192
function frameSize(f1) {
    return 2 ** Math.max(11, Math.min(13, Math.ceil(Math.log2(16 * SR / f1))));
}

export function contactSign(samples, f1) {
    const size = frameSize(f1), hop = size / 8, bin = SR / size, weights = blackmanHarris(size);
    const [lo, hi] = BAND;
    const width = Math.max(6, Math.round(f1 / bin));
    const frames = [];
    for (let start = 0; start + size <= samples.length; start += hop) {
        const re = new Float64Array(size), im = new Float64Array(size);
        for (let ix = 0; ix < size; ix++) { re[ix] = samples[start + ix] * weights[ix]; }
        fft(re, im);
        const gaps = [];
        for (let k0 = Math.round(lo / bin); k0 + width <= Math.round(hi / bin); k0 += width) {
            const powers = [];
            for (let ixBin = k0; ixBin < k0 + width; ixBin++) { powers.push(re[ixBin] * re[ixBin] + im[ixBin] * im[ixBin]); }
            powers.sort((one, other) => one - other);
            gaps.push(powers[Math.floor(width / 4)]);
        }
        gaps.sort((one, other) => one - other);
        // (per bin, re a full-scale sinusoid's peak: the window's sum is 0.35875 size)
        const scale = (0.35875 * size / 2) ** 2;
        const level = 10 * Math.log10(gaps[gaps.length >> 1] / scale + 1e-30);
        frames.push([(start + size / 2) / SR, level]);
    }
    const late = frames.filter(([time]) => time >= FLOOR_FROM).map(([, level]) => level).sort((one, other) => one - other);
    const floor = late.length ? late[late.length >> 1] : Math.min(...frames.map(([, level]) => level));
    return {floor, frames};
}
