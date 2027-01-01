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
    const total = weights.reduce((sum, weight) => sum + weight);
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
        for (let ixFade = 0; ixFade < fades; ixFade++) {
            rates[ixFade] = Math.exp(values[2 * ixFade + 1]);
            const [gain, change] = levelGain(rates[ixFade], size);
            amplitudes[ixFade] = Math.exp(values[2 * ixFade]) * gain;
            slopes[ixFade] = change;
        }
        const normal = Array.from({'length': count}, () => new Float64Array(count)), gradient = new Float64Array(count);
        const add = (weight, difference) => {
            for (let ixRow = 0; ixRow < count; ixRow++) {
                const weighted = weight * row[ixRow], normalRow = normal[ixRow];
                gradient[ixRow] -= weighted * difference;
                for (let ixColumn = 0; ixColumn <= ixRow; ixColumn++) { normalRow[ixColumn] += weighted * row[ixColumn]; }
            }
            return weight * difference * difference;
        };
        let error = 0;
        for (let ix = 0; ix < times.length; ix++) {
            const time = times[ix];
            let sum = 0;
            for (let ixFade = 0; ixFade < fades; ixFade++) {
                row[2 * ixFade] = amplitudes[ixFade] * Math.exp(-rates[ixFade] * time);
                sum += row[2 * ixFade];
            }
            for (let ixFade = 0; ixFade < fades; ixFade++) {
                row[2 * ixFade] *= DB / sum;
                row[2 * ixFade + 1] = row[2 * ixFade] * (slopes[ixFade] - rates[ixFade] * time);
            }
            error += add(weights[ix], DB * Math.log(sum) - levels[ix]);
        }
        // (the partial's start is no louder than it can be)
        let total = 0;
        for (let ixFade = 0; ixFade < fades; ixFade++) { total += Math.exp(values[2 * ixFade]); }
        const over = DB * Math.log(total) - startMost;
        if (over > 0) {
            for (let ixFade = 0; ixFade < fades; ixFade++) {
                row[2 * ixFade] = DB * Math.exp(values[2 * ixFade]) / total;
                row[2 * ixFade + 1] = 0;
            }
            error += add(weights.length, over);
        }
        return {values, error, normal, gradient};
    };
    let best = evaluate(start), damping = 1e-2;
    for (let step = 0; step < 40; step++) {
        const {values, error, normal, gradient} = best;
        while (best.values === values && damping < 1e6) {
            const move = solve(normal, gradient, damping);
            const next = evaluate(values.map((value, ixValue) => (
                ixValue % 2 === 0
                    ? value + move[ixValue]
                    : Math.min(Math.max(value + move[ixValue], Math.log(RATE_LEAST)), Math.log(RATE_MOST))
            )));
            if (next.error < error) { best = next; damping /= 5; } else { damping *= 4; }
        }
        if (error - best.error < 1e-5 * best.error) { break; }
    }
    return best;
}

// Solve the damped normal equations (Cholesky)
export function solve(normal, gradient, damping) {
    const count = gradient.length;
    const lower = Array.from({'length': count}, () => new Float64Array(count));
    for (let row = 0; row < count; row++) {
        for (let column = 0; column <= row; column++) {
            let sum = normal[row][column] + (row === column ? damping * normal[row][row] + 1e-9 : 0);
            for (let ix = 0; ix < column; ix++) { sum -= lower[row][ix] * lower[column][ix]; }
            lower[row][column] = row === column ? Math.sqrt(Math.max(sum, 1e-12)) : sum / lower[column][column];
        }
    }
    const solution = Float64Array.from(gradient);
    for (let row = 0; row < count; row++) {
        for (let ix = 0; ix < row; ix++) { solution[row] -= lower[row][ix] * solution[ix]; }
        solution[row] /= lower[row][row];
    }
    for (let row = count - 1; row >= 0; row--) {
        for (let ix = row + 1; ix < count; ix++) { solution[row] -= lower[ix][row] * solution[ix]; }
        solution[row] /= lower[row][row];
    }
    return solution;
}

// A partial's fades, fitted to its levels (dB) in frames ("size" seconds long) at times (their middles, seconds), each weighted -
// as they're kept: its level at its start (dB - "startMost", at most), its first fade (dB per second), its knee - where the two
// fades' sounds are as loud as each other (seconds) - and its second fade. A partial that one fade is as near to has one.
const SINGLE = 0.05;
export function fitFades(times, levels, weights, size, startMost) {
    const total = weights.reduce((sum, weight) => sum + weight);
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
    const [first, second] = [best.values.slice(0, 2), best.values.slice(2)].sort((fade1, fade2) => fade2[1] - fade1[1]);
    const [fadeFirst, fadeSecond] = [first, second].map(([, value]) => -DB * Math.exp(value));
    if (rms(best.error) >= rms(single.error) - SINGLE || fadeSecond - fadeFirst < 0.5) {
        const fade = -DB * Math.exp(logRate);
        return {'level0': DB * start, 'slope1': fade, 'knee': times.at(-1), 'slope2': fade};
    }
    const level0 = DB * Math.log(Math.exp(first[0]) + Math.exp(second[0]));
    const knee = Math.max(0, (level0 - DB * second[0]) / (fadeSecond - fadeFirst));
    return {level0, 'slope1': fadeFirst, knee, 'slope2': fadeSecond};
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
