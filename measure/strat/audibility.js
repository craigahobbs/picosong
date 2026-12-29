// Hearing's units - every benchmark's error and every movement of the output, as a multiple of the published threshold
// of an audible difference (thresholds.json, each with its source): 1 is the threshold, and "right" is within it.
//
// noteDistance(a, b) - two notes' descriptions (describe.js): each attribute's difference in thresholds
// benchmarkUnits(kind, value) - a benchmark's error in thresholds

import {readFileSync} from 'node:fs';

export function readThresholds() {
    return JSON.parse(readFileSync(new URL('thresholds.json', import.meta.url), 'utf8')).thresholds;
}

// The inharmonicity threshold at a fundamental: a line in log B against log f0 through the published points
export function inharmonicityThreshold(thr, f0) {
    const {points} = thr.inharmonicity;
    const lf = Math.log(f0);
    let ix = 1;
    while (ix < points.length - 1 && points[ix][0] < f0) { ix += 1; }
    const [f1, b1] = points[ix - 1], [f2, b2] = points[ix];
    const share = (lf - Math.log(f1)) / (Math.log(f2) - Math.log(f1));
    return Math.exp(Math.log(b1) + share * (Math.log(b2) - Math.log(b1)));
}

// A decay rate's change - the decay time's relative change, against its threshold (the larger of the shorter and the
// longer threshold, by its direction)
function decayUnits(ratio, thr) {
    // ratio: the new decay rate over the old - a decay time's ratio is its inverse
    const time = 1 / ratio;
    const limit = time >= 1 ? thr.decay.longer : thr.decay.shorter;
    return Math.abs(Math.log(time)) / Math.abs(Math.log(1 + limit));
}

export function benchmarkUnits(kind, value, thr) {
    if (kind === 'decay') { return decayUnits(value, thr); }
    if (kind === 'inharmonicity') { return Math.abs(value.model - value.measured) / inharmonicityThreshold(thr, value.f0); }
    if (kind === 'level') { return Math.abs(value) / thr.partialLevel.value; }
    if (kind === 'partialLevel') { return Math.abs(value) / thr.partialLevel.value; }
    throw new Error(`no benchmark unit ${kind}`);
}

const rate = (slope) => Math.max(-slope, 0.1);
function weighted(pairs) {
    let sum = 0, weights = 0;
    for (const [value, weight] of pairs) { sum += value * weight; weights += weight; }
    return weights ? sum / weights : null;
}

// Two descriptions' differences in thresholds - the reference a, the variant b
export function noteDistance(one, other, thr) {
    const out = {};
    out.pitch = Math.abs(1200 * Math.log2(other.f1 / one.f1)) / thr.pitch.value;
    // The glide: its frequency deviation's change at each time, in Hz, re the ERB at the fundamental
    const erb = 24.7 * (4.37 * one.f1 / 1000 + 1);
    const hz = (cents) => one.f1 * (2 ** (cents / 1200) - 1);
    out.glide = Math.max(...one.glide.map((bend, ix) => Math.abs(hz(other.glide[ix]) - hz(bend)))) / erb / thr.glide.value;
    out.inharmonicity = Math.abs(other.B - one.B) / inharmonicityThreshold(thr, one.f1);
    // The partials both have, and the louder's weight (their power at 0.1 s), those within the dynamic range of the
    // strongest
    const byN = new Map(other.partials.map((partial) => [partial.n, partial]));
    const {range} = thr.partialLevel;
    const strongest = (description, moment) => Math.max(...description.partials.map((partial) => partial.levels[moment]));
    const both = one.partials.filter((partial) => byN.has(partial.n));
    const audible = (moment) => both.filter((partial) => (
        Math.max(partial.levels[moment], byN.get(partial.n).levels[moment]) >
            Math.max(strongest(one, moment), strongest(other, moment)) - range
    ));
    // Decay: the louder partials' decay rates' change, weighted by their power
    const decayOf = (field, moment) => weighted(audible(moment).filter((partial) => (
        partial[field] !== null && byN.get(partial.n)[field] !== null
    ))
        .map((partial) => [
            decayUnits(rate(byN.get(partial.n)[field]) / rate(partial[field]), thr),
            10 ** (Math.max(partial.levels[moment], byN.get(partial.n).levels[moment]) / 10)
        ]));
    out.decay = decayOf('decay1', 1);
    out.decayLate = decayOf('decay2', 3);
    out.level = Math.abs(other.level - one.level) / thr.level.value;
    // The ear's spectra: each band's level change, less the moment's, within the range of the moment's loudest band - the
    // largest; the onset's (the first moment) apart from the rest's
    const bandChange = (span) => {
        const power = (bands) => 10 * Math.log10(bands.reduce((sum, level) => sum + 10 ** (level / 10), 0));
        const total = power(other.ear[span]) - power(one.ear[span]);
        const loud = Math.max(...one.ear[span], ...other.ear[span]);
        let largest = 0;
        one.ear[span].forEach((level, band) => {
            if (Math.max(level, other.ear[span][band]) > loud - thr.partialLevel.range) {
                largest = Math.max(largest, Math.abs(other.ear[span][band] - level - total));
            }
        });
        return largest;
    };
    out.spectrum = Math.max(...one.ear.slice(1).map((unused, ix) => bandChange(ix + 1))) / thr.partialLevel.value;
    out.onset = bandChange(0) / thr.onset.value;
    return out;
}
