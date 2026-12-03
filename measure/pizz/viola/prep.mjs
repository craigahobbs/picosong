// Prepare a note's segment for analysis - a high-pass filter (two poles at 50 Hz) removes the room's rumble - and find
// its true pitch (the guitar is tuned flat), as a fractional note number
import {SR, spectrum} from '../../dsp.mjs';

export function highPass(samples, cutoff = 20) {
    const out = new Float32Array(samples.length);
    const w = Math.tan(Math.PI * cutoff / SR);
    const q = Math.SQRT1_2;
    const norm = 1 / (1 + w / q + w * w);
    const b0 = norm, b1 = -2 * norm, b2 = norm, a1 = 2 * (w * w - 1) * norm, a2 = (1 - w / q + w * w) * norm;
    let x1 = 0, x2 = 0, y1 = 0, y2 = 0;
    for (let ix = 0; ix < samples.length; ix++) {
        const x = samples[ix];
        const y = b0 * x + b1 * x1 + b2 * x2 - a1 * y1 - a2 * y2;
        out[ix] = y; x2 = x1; x1 = x; y2 = y1; y1 = y;
    }
    return out;
}

// The pitch - the fractional note, within 80 cents of the nominal, whose first eight harmonics are strongest
export function truePitch(samples, note, start) {
    const size = 65536;
    const mag = spectrum(samples, start, Math.min(size, 2 ** Math.floor(Math.log2(samples.length - start))), 2);
    const binHz = SR / (mag.length * 2);
    let best = null;
    for (let cents = -80; cents <= 80; cents += 1) {
        const f0 = 440 * 2 ** ((note + cents / 100 - 69) / 12);
        let score = 0;
        for (let n = 1; n <= 8; n++) {
            const bin = n * f0 * Math.sqrt(1 + 1e-4 * n * n) / binHz;
            let peak = 0;
            for (let b = Math.floor(bin - 1); b <= Math.ceil(bin + 1); b++) { peak = Math.max(peak, mag[b] ?? 0); }
            score += Math.log(peak + 1e-12);
        }
        if (best === null || score > best.score) { best = {cents, score}; }
    }
    return note + best.cents / 100;
}

// The tuning and the inharmonicity - the first twelve harmonics' peaks near the pitch's, fitted: (f_n / n)^2 = f0^2 (1 + B n^2)
import {lineFit, peakNear} from '../../dsp.mjs';
export function fitPitch(samples, pitch, start) {
    const size = 32768;
    const mag = spectrum(samples, start, Math.min(size, 2 ** Math.floor(Math.log2(samples.length - start))), 2);
    const binHz = SR / (mag.length * 2);
    const nominal = 440 * 2 ** ((pitch - 69) / 12);
    const found = [];
    for (let n = 1; n <= 12; n++) {
        const peak = peakNear(mag, binHz, n * nominal, Math.max(2, 0.015 * n * nominal));
        if (peak !== null) { found.push({n, 'frequency': peak.frequency}); }
    }
    let f0 = nominal;
    let B = 0;
    if (found.length >= 4) {
        const [intercept, slope] = lineFit(found.map(({n}) => n * n), found.map(({n, frequency}) => (frequency / n) ** 2));
        if (intercept > 0 && Math.abs(Math.sqrt(intercept) / nominal - 1) < 0.01) {
            f0 = Math.sqrt(intercept);
            B = Math.min(Math.max(slope / intercept, 0), 3e-4);
        }
    }
    return {f0, B};
}
