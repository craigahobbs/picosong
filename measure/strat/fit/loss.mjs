// The fit's losses - a stage's objective for one note: the audibility measure's quantities (audibility.mjs, in
// thresholds), each stage's the features that its values control (fit/README.md). A loss is a mean of squares, in
// thresholds squared - the optimizer's; the report's differences are the measure's own (noteDistance).
//
// a - the recorded note's description, b - the model's (notes.mjs)

import {BANDS} from '../../ear.mjs';
import {noteDistance} from '../audibility.mjs';

// A span's band errors (dB): the model's level less the recording's, less the span's total's - the bands within the
// measure's range of the span's loudest (the measure's own - noteDistance's bandChange), and those from the
// fundamental's up (a band wholly below it is the recording's hum and thump)
export function bandErrors(a, b, span, thr) {
    const power = (bands) => 10 * Math.log10(bands.reduce((sum, v) => sum + 10 ** (v / 10), 0));
    const total = power(b.ear[span]) - power(a.ear[span]);
    const loud = Math.max(...a.ear[span], ...b.ear[span]);
    const errors = [];
    a.ear[span].forEach((v, k) => {
        if (Math.max(v, b.ear[span][k]) > loud - thr.partialLevel.range && BANDS[k][1] >= 0.8 * a.f1) {
            errors.push([k, b.ear[span][k] - v - total]);
        }
    });
    return errors;
}
const meanSquare = (values) => (values.length ? values.reduce((sum, v) => sum + v * v, 0) / values.length : 0);

// The spectral envelope: the spans' band errors (the early spans - before the partials' decays have moved them)
export function envelopeLoss(a, b, thr, spans = [1, 2]) {
    return meanSquare(spans.flatMap((span) => bandErrors(a, b, span, thr).map(([, e]) => e / thr.partialLevel.value)));
}

// The onset: the first span's band errors
export function onsetLoss(a, b, thr) {
    return meanSquare(bandErrors(a, b, 0, thr).map(([, e]) => e / thr.onset.value));
}

// The pattern of weak partials - the combs of the pluck's and the pickups' positions: each partial's level at 0.02 and
// 0.1 s (floored 40 dB under the strongest), the model's less the recording's, less a smooth trend along frequency (a
// quadratic in log frequency - the circuit's, the release's, and the decays' part), clipped at 20 dB
const COMB_FLOOR = 40, COMB_CLIP = 20, COMB_MAX_F = 6000, COMB_MAX_N = 30;
export function combLoss(a, b, thr) {
    const byN = new Map(b.partials.map((p) => [p.n, p]));
    const residuals = [];
    for (const time of [0, 1]) {
        const both = a.partials.filter((p) => byN.has(p.n) && p.n <= COMB_MAX_N && p.f <= COMB_MAX_F);
        if (both.length < 5) { continue; }
        const strongA = Math.max(...both.map((p) => p.levels[time])), strongB = Math.max(...both.map((p) => byN.get(p.n).levels[time]));
        const xs = [], es = [];
        for (const p of both) {
            const la = Math.max(p.levels[time] - strongA, -COMB_FLOOR), lb = Math.max(byN.get(p.n).levels[time] - strongB, -COMB_FLOOR);
            if (la > -COMB_FLOOR || lb > -COMB_FLOOR) { xs.push(Math.log(p.f)); es.push(lb - la); }
        }
        if (xs.length < 5) { continue; }
        const trend = polyFit(xs, es, 2);
        xs.forEach((x, i) => { residuals.push(Math.max(-COMB_CLIP, Math.min(COMB_CLIP, es[i] - trend(x))) / thr.partialLevel.value); });
    }
    return meanSquare(residuals);
}

// A least-squares polynomial of a degree through points -> its function
function polyFit(xs, ys, degree) {
    const mean = xs.reduce((s, x) => s + x, 0) / xs.length;
    const size = degree + 1, A = Array.from({'length': size}, () => new Float64Array(size + 1));
    xs.forEach((x, i) => {
        const powers = Array.from({'length': size}, (_, k) => (x - mean) ** k);
        for (let r = 0; r < size; r++) {
            for (let c = 0; c < size; c++) { A[r][c] += powers[r] * powers[c]; }
            A[r][size] += powers[r] * ys[i];
        }
    });
    for (let c = 0; c < size; c++) {
        let pivot = c;
        for (let r = c + 1; r < size; r++) { if (Math.abs(A[r][c]) > Math.abs(A[pivot][c])) { pivot = r; } }
        [A[c], A[pivot]] = [A[pivot], A[c]];
        for (let r = 0; r < size; r++) {
            if (r !== c && A[c][c] !== 0) { const f = A[r][c] / A[c][c]; for (let k = c; k <= size; k++) { A[r][k] -= f * A[c][k]; } }
        }
    }
    const coefficients = A.map((row, k) => (row[k] === 0 ? 0 : row[size] / row[k]));
    return (x) => coefficients.reduce((sum, c, k) => sum + c * (x - mean) ** k, 0);
}

// The decay: the measure's own - the louder partials' decay rates' change over the note's two spans
export function decayLoss(a, b, thr) {
    const d = noteDistance(a, b, thr);
    return meanSquare([d.decay, d.decayLate].filter((v) => v !== null));
}

// The glide: the measure's own
export function glideLoss(a, b, thr) {
    return noteDistance(a, b, thr).glide ** 2;
}
