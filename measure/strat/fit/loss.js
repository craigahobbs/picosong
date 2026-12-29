// The fit's losses - a stage's objective for one note: the audibility measure's quantities (audibility.js, in
// thresholds), each stage's the features that its values control (fit/README.md). A loss is a mean of squares, in
// thresholds squared - the optimizer's; the report's differences are the measure's own (noteDistance).
//
// a - the recorded note's description, b - the model's (notes.js)

import {BANDS} from '../../ear.js';
import {noteDistance} from '../audibility.js';

// A span's band errors (dB): the model's level less the recording's, less the span's total's - the bands within the
// measure's range of the span's loudest (the measure's own - noteDistance's bandChange), and those from the
// fundamental's up (a band wholly below it is the recording's hum and thump)
export function bandErrors(one, other, span, thr) {
    const power = (bands) => 10 * Math.log10(bands.reduce((sum, level) => sum + 10 ** (level / 10), 0));
    const total = power(other.ear[span]) - power(one.ear[span]);
    const loud = Math.max(...one.ear[span], ...other.ear[span]);
    const errors = [];
    one.ear[span].forEach((level, band) => {
        if (Math.max(level, other.ear[span][band]) > loud - thr.partialLevel.range && BANDS[band][1] >= 0.8 * one.f1) {
            errors.push([band, other.ear[span][band] - level - total]);
        }
    });
    return errors;
}
const meanSquare = (values) => (values.length ? values.reduce((sum, value) => sum + value * value, 0) / values.length : 0);

// The spectral envelope: the spans' band errors (the early spans - before the partials' decays have moved them)
export function envelopeLoss(one, other, thr, spans = [1, 2]) {
    return meanSquare(spans.flatMap((span) => bandErrors(one, other, span, thr).map(([, error]) => error / thr.partialLevel.value)));
}

// The onset: the first span's band errors
export function onsetLoss(one, other, thr) {
    return meanSquare(bandErrors(one, other, 0, thr).map(([, error]) => error / thr.onset.value));
}

// The pattern of weak partials - the combs of the pluck's and the pickups' positions: each partial's level at 0.02 and
// 0.1 s (floored 40 dB under the strongest), the model's less the recording's, less a smooth trend along frequency (a
// quadratic in log frequency - the circuit's, the release's, and the decays' part), clipped at 20 dB
const COMB_FLOOR = 40, COMB_CLIP = 20, COMB_MAX_F = 6000, COMB_MAX_N = 30;
export function combLoss(one, other, thr) {
    const byN = new Map(other.partials.map((partial) => [partial.n, partial]));
    const residuals = [];
    for (const time of [0, 1]) {
        const both = one.partials.filter((partial) => byN.has(partial.n) && partial.n <= COMB_MAX_N && partial.f <= COMB_MAX_F);
        const strongA = Math.max(...both.map((partial) => partial.levels[time]));
        const strongB = Math.max(...both.map((partial) => byN.get(partial.n).levels[time]));
        const xs = [], es = [];
        for (const partial of both) {
            const la = Math.max(partial.levels[time] - strongA, -COMB_FLOOR);
            const lb = Math.max(byN.get(partial.n).levels[time] - strongB, -COMB_FLOOR);
            if (la > -COMB_FLOOR || lb > -COMB_FLOOR) { xs.push(Math.log(partial.f)); es.push(lb - la); }
        }
        if (xs.length < 5) { continue; }
        const trend = polyFit(xs, es, 2);
        xs.forEach((value, ix) => {
            residuals.push(Math.max(-COMB_CLIP, Math.min(COMB_CLIP, es[ix] - trend(value))) / thr.partialLevel.value);
        });
    }
    return meanSquare(residuals);
}

// A least-squares polynomial of a degree through points (more of them, each at its own x, than the degree) -> its function
function polyFit(xs, ys, degree) {
    const mean = xs.reduce((sum, value) => sum + value, 0) / xs.length;
    const size = degree + 1, matrix = Array.from({'length': size}, () => new Float64Array(size + 1));
    xs.forEach((value, ix) => {
        const powers = Array.from({'length': size}, (unused, power) => (value - mean) ** power);
        for (let row = 0; row < size; row++) {
            for (let column = 0; column < size; column++) { matrix[row][column] += powers[row] * powers[column]; }
            matrix[row][size] += powers[row] * ys[ix];
        }
    });
    for (let column = 0; column < size; column++) {
        let pivot = column;
        for (let row = column + 1; row < size; row++) {
            if (Math.abs(matrix[row][column]) > Math.abs(matrix[pivot][column])) { pivot = row; }
        }
        [matrix[column], matrix[pivot]] = [matrix[pivot], matrix[column]];
        for (let row = 0; row < size; row++) {
            if (row !== column) {
                const factor = matrix[row][column] / matrix[column][column];
                for (let cell = column; cell <= size; cell++) { matrix[row][cell] -= factor * matrix[column][cell]; }
            }
        }
    }
    const coefficients = matrix.map((row, ix) => row[size] / row[ix]);
    return (value) => coefficients.reduce((sum, coefficient, power) => sum + coefficient * (value - mean) ** power, 0);
}

// The decay: the measure's own - the louder partials' decay rates' change over the note's two spans
export function decayLoss(one, other, thr) {
    const distance = noteDistance(one, other, thr);
    return meanSquare([distance.decay, distance.decayLate].filter((value) => value !== null));
}
