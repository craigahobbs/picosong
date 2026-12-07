import {SR, peakNear, spectrum} from '../../dsp.mjs';

// A note's inharmonicity, measured: its partials' frequencies (each the peak near where the last ones put it, in a long
// window after the attack - 0.15 to 1.1 s, by when a pluck's glide has mostly settled), and the fit of
// (f_n / (n f_1))^2 against n^2 - describe.mjs's, on what's measured. null where under six partials are found.
export function measuredB(samples, f1) {
    const size = 32768, pad = 2, start = Math.round(0.15 * SR), bin = SR / (size * pad);
    const mag = spectrum(samples, start, size, pad);
    const first = peakNear(mag, bin, f1, 0.03 * f1);
    if (!first) { return null; }
    const found = [[1, first.frequency]];
    let B = 0;
    for (let n = 2; n <= 30 && n * first.frequency < 8000; n++) {
        const expected = n * first.frequency * Math.sqrt((1 + B * n * n) / (1 + B));
        const peak = peakNear(mag, bin, expected, 0.25 * first.frequency);
        // (a partial within 50 dB of the fundamental's - a comb's notch is noise)
        if (peak && peak.amplitude > first.amplitude * 10 ** (-50 / 20)) { found.push([n, peak.frequency]); }
        if (found.length >= 4) { B = fitB(found); }
    }
    return found.length >= 6 ? fitB(found) : null;
}
function fitB(found) {
    const [[, f1]] = found;
    const xs = found.map(([n]) => n * n), ys = found.map(([n, f]) => (f / (n * f1)) ** 2);
    const mx = xs.reduce((s, x) => s + x, 0) / xs.length, my = ys.reduce((s, y) => s + y, 0) / ys.length;
    let sxy = 0, sxx = 0;
    xs.forEach((x, i) => { sxy += (x - mx) * (ys[i] - my); sxx += (x - mx) ** 2; });
    const slope = sxy / sxx;
    return Math.max(0, slope / (1 - slope));
}
