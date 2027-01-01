// A note's start - its first 23 ms, which is the ear model's first frame (../../ear.js) - in its two parts: how loud each of its
// partials is, and how loud what's between them is, in each of the ear's bands (the knock, and the body's ring). A frame that short hears
// a low note's partials all at once, so they're told apart by what's known of them: each is a steady sinusoid at its own frequency (all of
// them as much sharper as a hard pluck starts), and they're those that leave the least of the frame.

import {SR, aWeight, hannWindow, powerSpectrum} from '../../dsp.js';
import {auditorySpectrum} from '../../ear.js';
import {solve} from '../../fades.js';

export const START_SIZE = 1024;

// How sharp a note may start (cents) - which its first partials say - and how much the sinusoids are kept small (a share of their power)
const GLIDES = [-10, -5, 0, 5, 10, 15, 20, 30, 40], TELLING = 24, KEPT_SMALL = 1e-3;
// A partial's level is what's within half of the partials' spacing of it, or within a frame's own width (Hz)
const PAD = 4, WIDTH = 65;

// The sinusoids at some frequencies that leave the least of a frame, as it's heard (through the ear model's window) -> {played, left}
const weights = hannWindow(START_SIZE).map((weight) => weight ** 2);
function sinusoidsOf(frame, frequencies, cents) {
    const columns = frequencies.flatMap((frequency) => {
        const turn = 2 * Math.PI * frequency * 2 ** (cents / 1200) / SR;
        return [Math.cos, Math.sin].map((turned) => Float64Array.from(frame, (unused, tx) => turned(turn * tx)));
    });
    const dot = (one, other) => one.reduce((sum, value, tx) => sum + value * other[tx], 0);
    const weighted = columns.map((column) => column.map((value, tx) => value * weights[tx]));
    const normal = weighted.map((one, row) => columns.slice(0, row + 1).map((other) => dot(one, other)));
    const sizes = solve(normal, weighted.map((column) => dot(column, frame)), KEPT_SMALL), played = new Float64Array(START_SIZE);
    columns.forEach((column, cx) => column.forEach((value, tx) => { played[tx] += sizes[cx] * value; }));
    return {played, 'left': frame.reduce((sum, value, tx) => sum + weights[tx] * (value - played[tx]) ** 2, 0)};
}

// A note's start (describe.js's description says where its partials are) -> {levels (each partial's, dB), between (each of the ear's bands'
// power), loudest (the loudest band's level, dB)}, A-weighted
export function startOf(samples, {partials, f1}) {
    const frame = Float64Array.from({'length': START_SIZE}, (unused, tx) => samples[tx]);
    const frequencies = partials.map((partial) => partial.f);
    const [cents] = GLIDES.map((glide) => [glide, sinusoidsOf(frame, frequencies.slice(0, TELLING), glide).left])
        .reduce((best, other) => (other[1] < best[1] ? other : best));
    const {played} = sinusoidsOf(frame, frequencies, cents), hann = hannWindow(START_SIZE), bin = SR / START_SIZE / PAD;
    const powers = powerSpectrum(PAD * START_SIZE, (tx) => (tx < START_SIZE ? played[tx] * hann[tx] : 0)), half = Math.max(WIDTH, f1 / 2);
    return {
        'levels': frequencies.map((frequency) => {
            const near = powers.slice(Math.max(1, Math.ceil((frequency - half) / bin)), Math.floor((frequency + half) / bin) + 1);
            const power = near.reduce((sum, value) => sum + value, 0) * aWeight(frequency) ** 2 / (PAD * START_SIZE);
            return 10 * Math.log10(power + 1e-20);
        }),
        'between': auditorySpectrum(frame.map((value, tx) => value - played[tx]), 0, START_SIZE),
        'loudest': 10 * Math.log10(Math.max(...auditorySpectrum(frame, 0, START_SIZE)) + 1e-20)
    };
}
