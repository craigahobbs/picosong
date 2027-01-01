// A note's own partials - what a learned guitar's laws (closedFit.js) leave of each one's level, and of its fade. It's as much as the laws
// say, and it's the note's: another pluck of the note has most of it again, so it's learned from the recordings, as the laws are. What
// makes it isn't known.
//
// It's kept for each recording (instruments/presets/<name>Own.json - closedFit.js writes it, and preset.js reads it), and a note has
// what the recordings near it say: its own, those at its other dynamics, and those of the frets beside it, each as much as it's been
// found to say. So a note that wasn't recorded has a little of it, and one that was recorded four times has nearly all.

import {describeOwn, noteStretches} from './inharmonicity.js';
import {editNote, recordingNote} from './recording.js';
import {noteModes, renderNote} from '../../../lib/instruments/stringModel.js';
import {RENDER_SECONDS} from './notes.js';
import {median} from './search.js';
import {pluckOf} from './preset.js';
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

// What a modeled note's partials leave of a recorded one's (describe.js's descriptions) -> {levels (dB), fades (the logarithm of how many
// times as fast)}, each by the partial's number (null where it isn't heard, or its noise hides it)
export function leftOf(recorded, modeled) {
    const pairs = recorded.partials.flatMap((partial) => {
        const other = modeled.partials.find(({'n': number}) => number === partial.n);
        return other ? [[partial, other]] : [];
    });
    const strongest = [0, 1].map((side) => Math.max(...pairs.map((pair) => pair[side].levels[TIME])));
    const levels = [], fades = [];
    for (const pair of pairs) {
        const both = pair.map((partial, side) => partial.levels[TIME] - strongest[side]), at = pair[0].n - 1;
        levels[at] = Math.max(...both) > HEARD ? Math.max(both[0], LEAST) - Math.max(both[1], LEAST) : null;
        const rates = both[0] > HEARD ? fadesOf(...pair) : null;
        fades[at] = rates !== null && rates[0] > SLOWEST
            ? Math.max(-FADE_MOST, Math.min(FADE_MOST, Math.log(rates[0] / Math.max(SLOWEST, rates[1]))))
            : null;
    }
    const middle = median(levels.filter((level) => level !== null));
    const upToLast = (values) => values.slice(0, values.findLastIndex((value) => value !== null) + 1);
    return {
        'levels': upToLast(levels).map((level) => (level === null ? null : +(level - middle).toFixed(1))),
        'fades': upToLast(fades).map((fade) => (fade === null ? null : +fade.toFixed(2)))
    };
}

// What's left of each of a guitar's recordings (readGuitar's - its notes, and the goal's)
// -> [{ix, fret, dynamic, take, goal, levels, fades}]
export function leftOfAll(learned, {notes, goal}) {
    const all = [...notes, ...goal], stretches = [...noteStretches(notes), ...noteStretches(all).slice(notes.length)], modeled = new Map();
    return all.map(({path, cache, note, ix, fret, dynamic, take}, at) => {
        const key = `${ix} ${fret} ${dynamic}`;
        if (!modeled.has(key)) {
            const options = {...pluckOf(learned, ix, fret, dynamic), 'seconds': RENDER_SECONDS, 'refuse': false};
            modeled.set(key, describeOwn(editNote(renderNote(learned.instrument, ix, fret, null, options).samples), note));
        }
        const recorded = describeOwn(recordingNote(path, cache), note, stretches[at]);
        return {ix, fret, dynamic, take, 'goal': at >= notes.length, ...leftOf(recorded, modeled.get(key))};
    });
}

// How much of it is the note's, and not the take's - and how much of the note's another dynamic has, by how many dynamics away it is, and
// another fret (measured, over the five learned guitars' fitting notes). A note is told of by the frets this near to it
const BESIDE = 2, SHARED = {
    'levels': {'note': 0.77, 'dynamics': [1, 0.6, 0.5, 0.4], 'frets': [1, 0.3, 0.15, 0, 0]},
    'fades': {'note': 0.78, 'dynamics': [1, 0.78, 0.65, 0.6], 'frets': [1, 0.35, 0.15, 0, 0]}
};

// What's most likely left of a note's partials, by what's left of some recordings (kriging: the mean that their correlations give)
// -> {levels, fades}, each a Map by the partial's number
export function likelyLeft(recordings, dynamics, place) {
    const near = recordings.filter(({ix, fret}) => ix === place.ix && Math.abs(fret - place.fret) <= BESIDE);
    return Object.fromEntries(Object.entries(SHARED).map(([name, {'note': share, 'dynamics': byDynamic, frets}]) => {
        const sharedBy = (one, other) => share * frets[Math.abs(one.fret - other.fret)] *
            byDynamic[Math.abs(dynamics.indexOf(one.dynamic) - dynamics.indexOf(other.dynamic))];
        const weightsOf = new Map(), likely = new Map();
        for (let at = 0; at < Math.max(0, ...near.map((each) => each[name].length)); at++) {
            const having = near.filter((each) => typeof each[name][at] === 'number'), key = having.map((each) => near.indexOf(each)).join();
            if (having.length === 0) { continue; }
            if (!weightsOf.has(key)) {
                const alike = having.map((one) => having.map((other) => (one === other ? 1 : sharedBy(one, other))));
                weightsOf.set(key, solve(alike, having.map((each) => sharedBy(each, place)), 0));
            }
            likely.set(at + 1, weightsOf.get(key).reduce((sum, weight, hx) => sum + weight * having[hx][name][at], 0));
        }
        return [name, likely];
    }));
}

// The learned response's value at a partial's frequency (as the engine has it - a line between its knots, by the frequency's logarithm.
// Its knots are from below the lowest note to above the highest partial)
function curveAt(curve, frequency) {
    const above = curve.findIndex(([knot]) => knot >= frequency);
    const [[low, from], [high, to]] = curve.slice(above - 1, above + 1);
    return from + (to - from) * Math.log(frequency / low) / Math.log(high / low);
}

// A learned guitar's (readPreset's) instrument, as it plays a note: each of the note's partials has its own level and fade - a knot of the
// learned response, and of its string's loss. (A fade is changed about the level's own time, and is never less than the bridge's share)
const NEPERS = 20 / Math.LN10, LEAST_LOSS = 0.02;
export function withOwn({instrument, own, 'preset': {plucks}}, ix, fret, dynamic) {
    const {levels, fades} = likelyLeft(own, Object.keys(plucks), {ix, fret, dynamic});
    if (levels.size === 0) { return instrument; }
    const curve = instrument.value('responseFrequency'), response = [], quality = [];
    for (const {n: number, direction, frequency, sigma, losses} of noteModes(instrument, ix, fret).modes) {
        if (direction !== 'z') { continue; }
        const faster = Math.max(sigma * Math.exp(fades.get(number) ?? 0), losses.bridge + LEAST_LOSS * sigma) - sigma;
        response.push([frequency, curveAt(curve, frequency) + (levels.get(number) ?? 0) + NEPERS * faster * SECONDS]);
        quality.push([frequency, Math.PI * frequency / (losses.internal + faster)]);
    }
    const isolatedQ = instrument.value('isolatedQ').map((each, sx) => (sx === ix ? quality : each));
    return instrument.with({'overrides': {'responseFrequency': response, isolatedQ}});
}
