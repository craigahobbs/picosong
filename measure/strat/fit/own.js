// A note's own sound - what a learned guitar's laws (closedFit.js) leave of each partial's level, its fade, and how loud it starts, and of
// how loud what's between the partials starts. It's as much as the laws say, and it's the note's: another pluck of the note has most of
// it again, so it's learned from the recordings, as the laws are. What makes it isn't known.
//
// It's kept for each recording (instruments/presets/<name>Own.json - closedFit.js writes it, and preset.js reads it), and a note has
// what the recordings near it say: its own, those at its other dynamics, and those of the frets beside it, each as much as it's been
// found to say. So a note that wasn't recorded has a little of it, and one that was recorded four times has nearly all.

import {SR, findStart} from '../../dsp.js';
import {START_SIZE, startOf} from './start.js';
import {auditorySpectrum, background, bandOf} from '../../ear.js';
import {describeOwn, noteStretches} from './inharmonicity.js';
import {noteModes, renderNote} from '../../../lib/instruments/stringModel.js';
import {RENDER_SECONDS} from './notes.js';
import {median} from './search.js';
import {pluckOf} from './preset.js';
import {recordingNote} from './recording.js';
import {solve} from '../../fades.js';

// A level is at 0.1 s (describe.js's LEVEL_TIMES' second), re the note's strongest partial's. As the yardstick has it, a partial is heard
// within this much of the strongest (dB), and no level is less than the least
const TIME = 1, SECONDS = 0.1, HEARD = -30, LEAST = -40;
// A partial is over its recording's noise while it's this much louder than it is at 2 s (dB), or while it's still falling at this share of
// its first second's fade. No fade is slower than this (dB/s), and what's left of one is its logarithm, this much at most
const CLEAR = 10, FALLING = 0.5, SLOWEST = 0.3, FADE_MOST = 1.5;

// A partial's fade (dB/s) over as much of its first second as it's over its noise - which the recorded partial says, of both
function fadesOf(recorded, modeled) {
    const {levels, 'decay1': slope} = recorded, late = levels[3] - levels[4];
    if (late > CLEAR || (slope < 0 && late > -FALLING * slope)) { return [-slope, -modeled.decay1]; }
    return levels[2] - levels[4] > CLEAR ? [recorded, modeled].map((partial) => (partial.levels[1] - partial.levels[2]) / 0.2) : null;
}

// How much louder one level is than another (dB) - nothing that's so far under the loudest is heard, and no level is less than the least
const louder = (one, other, loudest, [heard, least]) => (
    Math.max(one, other) > loudest + heard ? Math.max(one, loudest + least) - Math.max(other, loudest + least) : null
);
const START = [-50, -55], MOST = 20, LEAST_RING = 0.03;
const clipped = (value, most) => Math.max(-most, Math.min(most, value));
const rounded = (values, digits) => (
    values.slice(0, values.findLastIndex((value) => value !== null) + 1).map((value) => (value === null ? null : +value.toFixed(digits)))
);

// What a modeled note leaves of a recorded one - each is {description (describe.js's), start (start.js's)}, and the recording's background
// (each of the ear's bands'), and the modeled note's "rings": how much of its start is its knock and its body (each band's power)
// -> {levels (dB), fades (the logarithm of how many times as fast), starts (dB) - each by the partial's number - rings (dB, by the band)}
// (null where it isn't heard, or its recording's noise hides it)
export function leftOf(recorded, modeled) {
    const pairs = recorded.description.partials.flatMap((partial, px) => {
        const mx = modeled.description.partials.findIndex(({'n': number}) => number === partial.n);
        return mx < 0 ? [] : [{'recorded': [partial, recorded.start.levels[px]], 'modeled': [
            modeled.description.partials[mx], modeled.start.levels[mx]
        ]}];
    });
    const [strongest, strongestModeled] = ['recorded', 'modeled'].map((side) => (
        Math.max(...pairs.map(({[side]: [partial]}) => partial.levels[TIME]))
    ));
    const levels = pairs.map(({'recorded': [one], 'modeled': [other]}) => (
        louder(one.levels[TIME] - strongest, other.levels[TIME] - strongestModeled, 0, [HEARD, LEAST])
    ));
    const fades = pairs.map(({'recorded': [one], 'modeled': [other]}) => {
        const rates = one.levels[TIME] > strongest + HEARD ? fadesOf(one, other) : null;
        return rates !== null && rates[0] > SLOWEST ? clipped(Math.log(rates[0] / Math.max(SLOWEST, rates[1])), FADE_MOST) : null;
    });

    // The recording is as loud as the modeled note when most of their partials are
    const middle = median(levels.filter((level) => level !== null)), scale = middle + strongest - strongestModeled;
    const {between, loudest} = modeled.start, powerOf = (level) => 10 ** (level / 10), levelOf = (power) => 10 * Math.log10(power + 1e-20);
    const starts = pairs.map(({'recorded': [, one], 'modeled': [, other]}) => {
        const more = louder(one - scale, other, loudest, START);
        return more === null ? null : clipped(more, MOST);
    });
    const rings = Array.from(between, (power, band) => {
        const all = recorded.start.between[band], own = Math.max(all - recorded.background[band], 0.05 * all) / powerOf(scale);
        if (Math.max(levelOf(own), levelOf(power)) < loudest + START[0]) { return null; }
        const string = Math.max(0, power - modeled.rings[band]);
        return clipped(levelOf(Math.max(own - string, LEAST_RING * own)) - levelOf(modeled.rings[band]), MOST);
    });
    return {
        'levels': rounded(levels.map((level) => (level === null ? null : level - middle)), 1), 'fades': rounded(fades, 2),
        'starts': rounded(starts, 1), 'rings': rounded(rings, 1)
    };
}

// A learned guitar's note, as its laws have it -> {description, start, rings}
const RINGS = ['knock', 'body'];
function lawsNote(learned, note, ix, fret, dynamic) {
    const {instrument} = learned, still = instrument.with({'off': RINGS.filter((part) => instrument.on(part))});
    const options = {...pluckOf(learned, ix, fret, dynamic), 'refuse': false};
    const {samples} = renderNote(instrument, ix, fret, null, {...options, 'seconds': RENDER_SECONDS}), from = findStart(samples);
    const quiet = renderNote(still, ix, fret, null, {...options, 'seconds': (from + START_SIZE) / SR}).samples;
    const played = samples.subarray(from), description = describeOwn(played, note);
    const ringing = quiet.subarray(from).map((value, tx) => played[tx] - value);
    return {description, 'start': startOf(played, description), 'rings': auditorySpectrum(ringing, 0, START_SIZE)};
}

// What's left of each of a guitar's recordings (readGuitar's - its notes, and the goal's)
// -> [{ix, fret, dynamic, take, goal, levels, fades, starts, rings}]
export function leftOfAll(learned, {notes, goal}) {
    const all = [...notes, ...goal], stretches = [...noteStretches(notes), ...noteStretches(all).slice(notes.length)], modeled = new Map();
    return all.map(({path, cache, note, ix, fret, dynamic, take}, at) => {
        const key = `${ix} ${fret} ${dynamic}`;
        if (!modeled.has(key)) { modeled.set(key, lawsNote(learned, note, ix, fret, dynamic)); }
        const samples = recordingNote(path, cache), description = describeOwn(samples, note, stretches[at]);
        const noise = background(samples, description.partials.map((partial) => partial.f));
        const recorded = {description, 'start': startOf(samples, description), 'background': noise};
        return {ix, fret, dynamic, take, 'goal': at >= notes.length, ...leftOf(recorded, modeled.get(key))};
    });
}

// How much of it is the note's, and not the take's - and how much of the note's another dynamic has, by how many dynamics away it is, and
// another fret (measured, over the five learned guitars' fitting notes). A note is told of by the frets this near to it
const BESIDE = 2, SHARED = {
    'levels': {'note': 0.77, 'dynamics': [1, 0.6, 0.5, 0.4], 'frets': [1, 0.3, 0.15, 0, 0]},
    'fades': {'note': 0.66, 'dynamics': [1, 0.7, 0.55, 0.5], 'frets': [1, 0.2, 0.1, 0, 0]},
    'starts': {'note': 0.77, 'dynamics': [1, 0.45, 0.3, 0.25], 'frets': [1, 0.25, 0.1, 0, 0]},
    'rings': {'note': 0.82, 'dynamics': [1, 0.6, 0.35, 0.3], 'frets': [1, 0.58, 0.5, 0.42, 0.25]}
};

// What's most likely left of a note, by what's left of some recordings (kriging: the mean that their correlations give)
// -> {levels, fades, starts, rings}, each as leftOf's (but 0 where the recordings say nothing)
export function likelyLeft(recordings, dynamics, place) {
    const near = recordings.filter(({ix, fret}) => ix === place.ix && Math.abs(fret - place.fret) <= BESIDE);
    return Object.fromEntries(Object.entries(SHARED).map(([name, {'note': share, 'dynamics': byDynamic, frets}]) => {
        const sharedBy = (one, other) => share * frets[Math.abs(one.fret - other.fret)] *
            byDynamic[Math.abs(dynamics.indexOf(one.dynamic) - dynamics.indexOf(other.dynamic))];
        const weightsOf = new Map();
        return [name, Array.from({'length': Math.max(0, ...near.map((each) => each[name].length))}, (unused, at) => {
            const having = near.filter((each) => typeof each[name][at] === 'number'), key = having.map((each) => near.indexOf(each)).join();
            if (!weightsOf.has(key)) {
                const alike = having.map((one) => having.map((other) => (one === other ? 1 : sharedBy(one, other))));
                weightsOf.set(key, solve(alike, having.map((each) => sharedBy(each, place)), 0));
            }
            return weightsOf.get(key).reduce((sum, weight, hx) => sum + weight * having[hx][name][at], 0);
        })];
    }));
}

// The learned response's value at a partial's frequency (as the engine has it - a line between its knots, by the frequency's logarithm.
// Its knots are from below the lowest note to above the highest partial)
function curveAt(curve, frequency) {
    const above = curve.findIndex(([knot]) => knot >= frequency);
    const [[low, from], [high, to]] = curve.slice(above - 1, above + 1);
    return from + (to - from) * Math.log(frequency / low) / Math.log(high / low);
}

// A learned guitar's (readPreset's) instrument, as it plays a note: each of the note's partials has its own level, fade, and start - a knot
// of the learned response, of its string's loss, and of the response's start - and its knock and its body ring as loud as the note's. (A
// fade is changed about the level's own time, and is never less than the bridge's share. A level and a fade change a partial's start, too,
// and its own start is what it is with them)
const NEPERS = 20 / Math.LN10, LEAST_LOSS = 0.02, START_MIDDLE = START_SIZE / 2 / SR;
export function withOwn({instrument, own, 'preset': {plucks}}, ix, fret, dynamic) {
    const {levels, fades, starts, rings} = likelyLeft(own, Object.keys(plucks), {ix, fret, dynamic});
    if (levels.length === 0) { return instrument; }
    const curve = instrument.value('responseFrequency'), response = [], quality = [], responseStart = [];
    for (const {n: number, direction, frequency, sigma, losses} of noteModes(instrument, ix, fret).modes) {
        if (direction !== 'z') { continue; }
        const [level, fade, start] = [levels, fades, starts].map((values) => values[number - 1] ?? 0);
        const faster = Math.max(sigma * Math.exp(fade), losses.bridge + LEAST_LOSS * sigma) - sigma;
        response.push([frequency, curveAt(curve, frequency) + level + NEPERS * faster * SECONDS]);
        quality.push([frequency, Math.PI * frequency / (losses.internal + faster)]);
        responseStart.push([frequency, clipped(start - level - NEPERS * faster * (SECONDS - START_MIDDLE), MOST)]);
    }
    const isolatedQ = instrument.value('isolatedQ').map((each, sx) => (sx === ix ? quality : each));
    const ringing = RINGS.filter((part) => instrument.on(part)).map((part) => [
        `${part}Resonances`,
        instrument.value(`${part}Resonances`).map(([frequency, rate, level]) => [frequency, rate, level + (rings[bandOf(frequency)] ?? 0)])
    ]);
    return instrument.with({'overrides': {'responseFrequency': response, isolatedQ, responseStart, ...Object.fromEntries(ringing)}});
}
