// How a note's partials beat. Each is two vibrations, a few tenths of a hertz apart (twoVibrations.js), and how the two start - how strong
// each is, and where in its turn - is mostly the note's: another pluck of it beats nearly in step. So each partial's beat is learned from
// its note's recordings, together: how far apart its two vibrations are, how much faster the second fades, and its strength re the first's,
// a complex number. They're what the partial's level says, as it wavers about a straight fade. Its phase isn't used, as a hard pluck's
// glide hides it. Where a note's recordings don't agree, its beat is small.

import {SR, peakNear, spectrum} from '../../dsp.js';
import {envelopeOf} from './twoVibrations.js';
import {median} from './search.js';
import {solve} from '../../fades.js';

const NEPERS = 20 / Math.LN10, TURN = 2 * Math.PI, dB = (value) => 20 * Math.log10(value + 1e-9);

// A partial's level (dB) is measured every 20 ms, from its first (s) - and three times before that, up to 45 ms, in frames as short as its
// note lets them be (its periods): a beat that's only known later would start wrongly. (A note that's too low for that has none)
const HOP = 882, STEP = HOP / SR, FIRST = 0.06, PERIODS = 2.5, EARLIEST = 0.035, EARLY = 0.045, EARLY_WEIGHT = 2;
const levelsOf = (samples, frequency) => envelopeOf(samples, frequency, HOP).map((value) => dB(Math.hypot(...value)));
function earlyTimes(f1) {
    const first = PERIODS / 2 / f1;
    return first > EARLIEST ? [] : [0, 0.5, 1].map((share) => first + share * (EARLY - first));
}
function earlyLevel(samples, frequency, f1, time) {
    const size = Math.round(PERIODS * SR / f1), from = Math.max(0, Math.round(time * SR - size / 2));
    let re = 0, im = 0;
    for (let ix = 0; ix < size; ix++) {
        const value = samples[from + ix] * (0.5 - 0.5 * Math.cos(TURN * (ix + 0.5) / size)), phase = TURN * frequency * ix / SR;
        re += value * Math.cos(phase);
        im += value * Math.sin(phase);
    }
    return dB(4 * Math.hypot(re, im) / size);
}

// A partial's course is what's this far over the noise beside it (dB), and is as long as this (moments) - of those within so many dB of
// the strongest. It's at the peak that's near the partial's place (a share of the spacing - a description's pitch is an eighth of a
// semitone off on some of the highest notes, which are in their noise when it's measured)
const CLEAR = 6, LEAST = 15, HEARD = -40, NEAR = 0.15, PEAK_SIZE = 16384;

// A recording's partials' courses, by their numbers (null - one that's too weak to say) -> [{times, levels, weights}]. Its description is
// describe.js's
export function coursesOf(samples, {partials, f1}) {
    const strongest = Math.max(...partials.map(({levels}) => levels[1])), early = earlyTimes(f1), courses = [];
    const peaks = spectrum(samples, Math.round(0.03 * SR), PEAK_SIZE);
    for (const {n: number, 'f': place, levels} of partials) {
        courses[number - 1] = null;
        if (levels[1] < strongest + HEARD) { continue; }
        const {frequency} = peakNear(peaks, SR / PEAK_SIZE, place, NEAR * f1), course = levelsOf(samples, frequency);
        const noise = median([-0.5, 0.5].flatMap((beside) => levelsOf(samples, frequency + beside * f1)));
        const last = course.findLastIndex((level) => level > noise + CLEAR);
        const weights = course.map((level, ix) => (ix > last ? 0 : 1 / (1 + 10 ** ((noise + 10 - level) / 10))));
        if (weights.reduce((sum, weight) => sum + weight, 0) > LEAST) {
            courses[number - 1] = {
                'times': [...early, ...course.map((unused, ix) => FIRST + STEP * ix)],
                'levels': [...early.map((time) => Math.max(noise, earlyLevel(samples, frequency, f1, time))), ...course],
                'weights': [...early.map(() => EARLY_WEIGHT), ...weights]
            };
        }
    }
    return courses;
}

// A beat's level (dB re the first vibration's) at a time
const levelAt = ([split, faster, re, im], time) => {
    const size = Math.exp(-faster * time), cos = size * Math.cos(TURN * split * time), sin = -size * Math.sin(TURN * split * time);
    return NEPERS / 2 * Math.log((1 + re * cos - im * sin) ** 2 + (re * sin + im * cos) ** 2 + 1e-4);
};

// What a straight fade leaves of some levels, and the fade's slope (dB/s), weighted
function withoutLine(times, levels, weights) {
    const sums = [0, 0, 0, 0, 0];
    levels.forEach((level, ix) => {
        const weight = weights[ix], time = times[ix];
        [weight, weight * time, weight * time * time, weight * level, weight * level * time].forEach((value, sx) => { sums[sx] += value; });
    });
    const [ones, firsts, squares, ups, products] = sums, slope = (ones * products - firsts * ups) / (ones * squares - firsts * firsts);
    return {'left': levels.map((level, ix) => level - (ups - slope * firsts) / ones - slope * times[ix]), slope};
}

// How small a beat is kept (a share of its own size, beside how far it is from the recordings), and how weak (a strong one that's slow can
// come to a straight fade, as none does - and it's the one that a pluck's variation would shake), and its ranges: how far apart its
// vibrations are (Hz), how much faster one fades (1/s), and how slowly one fades re the other
const LEAN = 0.2, WEAK = 2, SPLITS = [0.1, 0.2, 0.35, 0.55, 0.8, 1.2, 1.8, 2.7, 4], RANGE = [0.06, 6], FASTER = 4, STRICT = 10;
export const SLOWER = 1 / 3;
const STARTS = SPLITS.flatMap((split) => [0.25, 0.7].flatMap((size) => [-0.7, 0.7].flatMap((faster) => (
    Array.from({'length': 8}, (unused, ix) => [split, faster, size * Math.cos(ix * Math.PI / 4), size * Math.sin(ix * Math.PI / 4)])
))));
const within = (value, low, high) => Math.max(low, Math.min(high, value));
const TRIED = 3, STEPS = 30, NUDGE = 0.01;

// The beat that some takes of a partial share (their courses) -> [split (Hz), faster (1/s), re, im, sigma (the first's fade - 1/s)]
function beatOf(takes) {
    const [{times}] = takes, wavers = takes.map(({levels, weights}) => withoutLine(times, levels, weights));
    const sizes = takes.map(({weights}) => weights.reduce((sum, weight) => sum + weight, 0));
    const all = sizes.reduce((sum, size) => sum + size, 0);

    // What a beat leaves of each take, and its own waver, and how far its fades are out of their range, as one list - and its first
    // vibration's fade, which is what the takes' have left
    const tryBeat = (beat) => {
        const levels = times.map((time) => levelAt(beat, time)), left = [];
        let sigma = 0;
        takes.forEach(({weights}, tx) => {
            const own = withoutLine(times, levels, weights);
            sigma += sizes[tx] / all * (own.slope - wavers[tx].slope) / NEPERS;
            own.left.forEach((level, ix) => {
                const weight = Math.sqrt(weights[ix]);
                left.push(weight * (wavers[tx].left[ix] - level), weight * Math.sqrt(LEAN) * level);
            });
        });
        const second = sigma + beat[1];
        left.push(STRICT * Math.max(0, SLOWER * sigma - second), STRICT * Math.max(0, SLOWER * second - sigma));
        left.push(WEAK * beat[2], WEAK * beat[3]);
        return {beat, left, sigma, 'cost': left.reduce((sum, value) => sum + value * value, 0)};
    };
    const moved = ([split, faster, re, im], [dSplit, dFaster, dRe, dIm]) => tryBeat([
        within(split * Math.exp(dSplit), ...RANGE), within(faster + dFaster, -FASTER, FASTER), re + dRe, im + dIm
    ]);
    const byCost = (one, other) => one.cost - other.cost;
    const [{beat, sigma}] = STARTS.map(tryBeat).sort(byCost).slice(0, TRIED).map((start) => {
        let best = start, damping = 0.01;
        for (let step = 0; step < STEPS; step++) {
            const from = best, slopes = from.beat.map((unused, nx) => {
                const {left} = moved(from.beat, from.beat.map((value, ix) => (ix === nx ? NUDGE : 0)));
                return left.map((value, ix) => (value - from.left[ix]) / NUDGE);
            });
            const dot = (one, other) => one.reduce((sum, value, ix) => sum + value * other[ix], 0);
            const normal = slopes.map((one, row) => slopes.slice(0, row + 1).map((other) => dot(one, other) + (one === other ? 1e-6 : 0)));
            const next = moved(from.beat, solve(normal, slopes.map((one) => -dot(one, from.left)), damping));
            if (next.cost < from.cost) { best = next; }
            damping *= next.cost < from.cost ? 0.2 : 5;
        }
        return best;
    }).sort(byCost);

    // The first vibration is the stronger: two that are the other way around waver alike
    const [split, faster, re, im] = beat, power = re * re + im * im;
    return power > 1 ? [split, -faster, re / power, im / power, sigma + faster] : [split, faster, re, im, sigma];
}

// A note's partials' beats, from its takes' courses -> [[its number, split, faster, re, im, sigma]] - those that a take has
export function beatsOf(takes) {
    return Array.from({'length': Math.max(0, ...takes.map((take) => take.length))}, (unused, ix) => {
        const having = takes.flatMap((take) => take[ix] ?? []);
        return having.length > 0 ? [ix + 1, ...beatOf(having)] : null;
    }).filter((beat) => beat !== null);
}

// A beating partial's level (dB) in a frame (s) about a time, as a Hann window hears it - its first vibration fading at sigma (1/s). (Its
// fade is from the frame's first point: a partial can fade too fast for its power anywhere else to be a number)
const POINTS = 12;
export function beatLevel(beat, sigma, time, span) {
    const first = time + (0.5 / POINTS - 0.5) * span;
    let power = 0, all = 0;
    for (let point = 0; point < POINTS; point++) {
        const weight = (0.5 - 0.5 * Math.cos(TURN * (point + 0.5) / POINTS)) ** 2, after = point / POINTS * span;
        power += weight * 10 ** ((levelAt(beat, first + after) - NEPERS * sigma * after) / 10);
        all += weight;
    }
    return 10 * Math.log10(power / all) - NEPERS * sigma * first;
}

// describe.js's frame (s) for a note of this frequency
export const frameOf = (frequency) => 2 ** within(Math.ceil(Math.log2(6 * SR / frequency)), 10, 13) / SR;
