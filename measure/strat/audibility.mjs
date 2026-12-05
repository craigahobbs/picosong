// Hearing's units - every benchmark's error and every movement of the output, as a multiple of the published threshold
// of an audible difference (thresholds.json, each with its source): 1 is the threshold, and "right" is within it.
//
// noteDistance(a, b) - two notes' descriptions (describe.mjs): each attribute's difference in thresholds
// benchmarkUnits(kind, value) - a benchmark's error in thresholds

import {readFileSync} from 'node:fs';

export function readThresholds() {
    return JSON.parse(readFileSync(new URL('thresholds.json', import.meta.url), 'utf8')).thresholds;
}

// The inharmonicity threshold at a fundamental: a line in log B against log f0 through the published points
export function inharmonicityThreshold(thr, f0) {
    const points = thr.inharmonicity.points;
    const lf = Math.log(f0);
    let k = 1;
    while (k < points.length - 1 && points[k][0] < f0) { k += 1; }
    const [f1, b1] = points[k - 1], [f2, b2] = points[k];
    const t = (lf - Math.log(f1)) / (Math.log(f2) - Math.log(f1));
    return Math.exp(Math.log(b1) + t * (Math.log(b2) - Math.log(b1)));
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
export function noteDistance(a, b, thr) {
    const out = {};
    out.pitch = Math.abs(1200 * Math.log2(b.f1 / a.f1)) / thr.pitch.value;
    // The glide: its frequency deviation's change at each time, in Hz, re the ERB at the fundamental
    const erb = 24.7 * (4.37 * a.f1 / 1000 + 1);
    const hz = (cents) => a.f1 * (2 ** (cents / 1200) - 1);
    out.glide = Math.max(...a.glide.map((g, k) => Math.abs(hz(b.glide[k]) - hz(g)))) / erb / thr.glide.value;
    out.inharmonicity = a.B === null || b.B === null ? null : Math.abs(b.B - a.B) / inharmonicityThreshold(thr, a.f1);
    // The partials both have, and the louder's weight (their power at 0.1 s), those within the dynamic range of the
    // strongest
    const byN = new Map(b.partials.map((p) => [p.n, p]));
    const range = thr.partialLevel.range;
    const strongest = (d, k) => Math.max(...d.partials.map((p) => p.levels[k]));
    const both = a.partials.filter((p) => byN.has(p.n));
    const audible = (k) => both.filter((p) => Math.max(p.levels[k], byN.get(p.n).levels[k]) > Math.max(strongest(a, k), strongest(b, k)) - range);
    // Decay: the louder partials' decay rates' change, weighted by their power
    const decayOf = (field, k) => weighted(audible(k).filter((p) => p[field] !== null && byN.get(p.n)[field] !== null)
        .map((p) => [decayUnits(rate(byN.get(p.n)[field]) / rate(p[field]), thr), 10 ** (Math.max(p.levels[k], byN.get(p.n).levels[k]) / 10)]));
    out.decay = decayOf('decay1', 1);
    out.decayLate = decayOf('decay2', 3);
    out.level = Math.abs(b.level - a.level) / thr.level.value;
    // The ear's spectra: each band's level change, less the moment's, within the range of the moment's loudest band - the
    // largest; the onset's (the first moment) apart from the rest's
    const bandChange = (m) => {
        const power = (bands) => 10 * Math.log10(bands.reduce((sum, v) => sum + 10 ** (v / 10), 0));
        const total = power(b.ear[m]) - power(a.ear[m]);
        const loud = Math.max(...a.ear[m], ...b.ear[m]);
        let largest = 0;
        a.ear[m].forEach((v, k) => { if (Math.max(v, b.ear[m][k]) > loud - thr.partialLevel.range) { largest = Math.max(largest, Math.abs(b.ear[m][k] - v - total)); } });
        return largest;
    };
    out.spectrum = Math.max(...a.ear.slice(1).map((_, k) => bandChange(k + 1))) / thr.partialLevel.value;
    out.onset = bandChange(0) / thr.onset.value;
    return out;
}
