// A partial's two fades, as the library plays them - two fading sinusoids that start together, whose sum is the partial: its prompt
// sound, and its aftersound
import {lineFit} from './dsp.js';

const DB = 20 / Math.LN10;

// A level's weight in a fit is a tenth for each FIT_WEIGHT dB below its partial's peak
export const FIT_WEIGHT = 30;

// What's measured of a fading sound in a frame is its window's mean of the fade - the fade at the frame's middle, times a gain. A
// window is its points' times from its middle (in frames), and their weights: a Hann window's, and a Hann window's power's.
const WINDOW_POINTS = 32;
function windowPoints(weightOf) {
    const points = Array.from({'length': WINDOW_POINTS}, (unused, ix) => (ix + 0.5) / WINDOW_POINTS);
    const weights = points.map((at) => weightOf(0.5 - 0.5 * Math.cos(2 * Math.PI * at)));
    const total = weights.reduce((a, b) => a + b);
    return points.map((at, ix) => [at - 0.5, weights[ix] / total]);
}
const HANN = windowPoints((value) => value);
const HANN_POWER = windowPoints((value) => value * value);

// A partial's level's gain, for its rate (per second) and the frame's size (seconds) - and its logarithm's change with the rate's
function levelGain(rate, size) {
    let gain = 0, change = 0;
    for (const [at, weight] of HANN) {
        const value = weight * Math.exp(-rate * at * size);
        gain += value;
        change -= value * rate * at * size;
    }
    return [gain, change / gain];
}

// A noise's power's gain, for its power's rate
export function powerGain(rate, size) {
    let gain = 0;
    for (const [at, weight] of HANN_POWER) { gain += weight * Math.exp(-rate * at * size); }
    return gain;
}

// Fit a sum of fades to levels (dB) at times (seconds), weighted - from starting values: each fade's natural logarithms of its amplitude
// and its rate (per second). Levenberg and Marquardt's method.
const RATE_LEAST = 0.3 / DB, RATE_MOST = 1500 / DB;
function fitSum(start, times, levels, weights, size, startMost) {
    const count = start.length, fades = count / 2;
    const [rates, amplitudes, slopes] = [0, 1, 2].map(() => new Float64Array(fades));
    const row = new Float64Array(count);
    // The error of values, and what the next step needs of them
    const evaluate = (values) => {
        for (let k = 0; k < fades; k++) {
            rates[k] = Math.exp(values[2 * k + 1]);
            const [gain, change] = levelGain(rates[k], size);
            amplitudes[k] = Math.exp(values[2 * k]) * gain;
            slopes[k] = change;
        }
        const normal = Array.from({'length': count}, () => new Float64Array(count)), gradient = new Float64Array(count);
        const add = (weight, difference) => {
            for (let i = 0; i < count; i++) {
                const weighted = weight * row[i], normalRow = normal[i];
                gradient[i] -= weighted * difference;
                for (let j = 0; j <= i; j++) { normalRow[j] += weighted * row[j]; }
            }
            return weight * difference * difference;
        };
        let error = 0;
        for (let ix = 0; ix < times.length; ix++) {
            const time = times[ix];
            let sum = 0;
            for (let k = 0; k < fades; k++) { row[2 * k] = amplitudes[k] * Math.exp(-rates[k] * time); sum += row[2 * k]; }
            for (let k = 0; k < fades; k++) { row[2 * k] *= DB / sum; row[2 * k + 1] = row[2 * k] * (slopes[k] - rates[k] * time); }
            error += add(weights[ix], DB * Math.log(sum) - levels[ix]);
        }
        // (the partial's start is no louder than it can be)
        let total = 0;
        for (let k = 0; k < fades; k++) { total += Math.exp(values[2 * k]); }
        const over = DB * Math.log(total) - startMost;
        if (over > 0) {
            for (let k = 0; k < fades; k++) { row[2 * k] = DB * Math.exp(values[2 * k]) / total; row[2 * k + 1] = 0; }
            error += add(weights.length, over);
        }
        return {values, error, normal, gradient};
    };
    let best = evaluate(start), damping = 1e-2;
    for (let step = 0; step < 40; step++) {
        const {values, error, normal, gradient} = best;
        while (best.values === values && damping < 1e6) {
            const move = solve(normal, gradient, damping);
            const next = evaluate(values.map((value, k) => (
                k % 2 === 0 ? value + move[k] : Math.min(Math.max(value + move[k], Math.log(RATE_LEAST)), Math.log(RATE_MOST))
            )));
            if (next.error < error) { best = next; damping /= 5; } else { damping *= 4; }
        }
        if (error - best.error < 1e-5 * best.error) { break; }
    }
    return best;
}

// Solve the damped normal equations (Cholesky)
function solve(normal, gradient, damping) {
    const count = gradient.length;
    const lower = Array.from({'length': count}, () => new Float64Array(count));
    for (let i = 0; i < count; i++) {
        for (let j = 0; j <= i; j++) {
            let sum = normal[i][j] + (i === j ? damping * normal[i][i] + 1e-9 : 0);
            for (let k = 0; k < j; k++) { sum -= lower[i][k] * lower[j][k]; }
            lower[i][j] = i === j ? Math.sqrt(Math.max(sum, 1e-12)) : sum / lower[j][j];
        }
    }
    const x = Float64Array.from(gradient);
    for (let i = 0; i < count; i++) { for (let k = 0; k < i; k++) { x[i] -= lower[i][k] * x[k]; } x[i] /= lower[i][i]; }
    for (let i = count - 1; i >= 0; i--) { for (let k = i + 1; k < count; k++) { x[i] -= lower[k][i] * x[k]; } x[i] /= lower[i][i]; }
    return x;
}

// A partial's fades, fitted to its levels (dB) in frames ("size" seconds long) at times (their middles, seconds), each weighted - as they're
// kept: its level at its start (dB - "startMost", at most), its first fade (dB per second), its knee - where the two fades' sounds are as
// loud as each other (seconds) - and its second fade. A partial that one fade is as near to has one.
const SINGLE = 0.05;
export function fitFades(times, levels, weights, size, startMost) {
    const total = weights.reduce((a, b) => a + b);
    const rms = (error) => Math.sqrt(error / total);
    const [level, slope] = lineFit(times, levels, weights);
    const rate = Math.min(Math.max(-slope / DB, RATE_LEAST), RATE_MOST);
    const single = fitSum([level / DB, Math.log(rate)], times, levels, weights, size, startMost);
    const [start, logRate] = single.values;
    let best = null;
    for (const [fast, slow, less] of [[2, 0.6, 1], [4, 0.5, 1.5], [10, 0.8, 1.5], [1.5, 0.2, 2.5]]) {
        const fit = fitSum([
            start, Math.min(logRate + Math.log(fast), Math.log(RATE_MOST)),
            start - less, Math.max(logRate + Math.log(slow), Math.log(RATE_LEAST))
        ], times, levels, weights, size, startMost);
        if (best === null || fit.error < best.error) { best = fit; }
    }
    const [first, second] = [best.values.slice(0, 2), best.values.slice(2)].sort((a, b) => b[1] - a[1]);
    const [fadeFirst, fadeSecond] = [first, second].map(([, value]) => -DB * Math.exp(value));
    if (rms(best.error) >= rms(single.error) - SINGLE || fadeSecond - fadeFirst < 0.5) {
        const fade = -DB * Math.exp(logRate);
        return {'level0': DB * start, 'slope1': fade, 'knee': times.at(-1), 'slope2': fade, 'rms': rms(single.error)};
    }
    const level0 = DB * Math.log(Math.exp(first[0]) + Math.exp(second[0]));
    const knee = Math.max(0, (level0 - DB * second[0]) / (fadeSecond - fadeFirst));
    return {level0, 'slope1': fadeFirst, knee, 'slope2': fadeSecond, 'rms': rms(best.error)};
}

// The amplitudes of a partial's two sounds, its prompt sound and its aftersound - of a partial as it's kept: [its number, its level, its
// first fade, its knee, its second fade]
export function soundsOf([, level, first, knee, second]) {
    const total = 10 ** (level / 20);
    const after = knee > 0 && second > first ? Math.min(total, 10 ** ((level + (first - second) * knee) / 20)) : 0;
    return [total - after, after];
}

// A partial's level (dB) at a time, as it's played
export function levelAt(partial, time) {
    const [, , first, , second] = partial;
    const [prompt, after] = soundsOf(partial);
    return 20 * Math.log10(prompt * 10 ** (first * time / 20) + after * 10 ** (second * time / 20));
}

// A partial with another's fades - its level is moved, by BORROWED_MOST dB at most, so that it's as near as it can be to its own over
// its first BORROWED_SECONDS
const BORROWED_SECONDS = 0.2;
const BORROWED_MOST = 6;
export function withFades(partial, [, , ...fades]) {
    const moved = [partial[0], partial[1], ...fades];
    let sum = 0, total = 0;
    for (let time = 0.01; time < BORROWED_SECONDS; time += 0.02) {
        const own = levelAt(partial, time);
        const weight = 10 ** ((own - partial[1]) / FIT_WEIGHT);
        sum += weight * (own - levelAt(moved, time));
        total += weight;
    }
    moved[1] += Math.min(Math.max(sum / total, -BORROWED_MOST), BORROWED_MOST);
    return moved;
}
