// Scoring on set A (development) - the exam's procedure, with set A as the target and Plunk's measured electric guitar
// (the Gretsch's notes) standing in for "another real guitar": a model passes a note's measure when its distance from
// set A's note is at most the Gretsch's. Set A's bridge pickup is the target (our pickup is a bridge pickup).
//
// Reports: each model's and control's share of notes passing, by measure, and its medians; the take-to-take distance
// (set A's other pickup selections are other takes of each note - for the measures that a pickup doesn't decide); the
// patterns across notes (correlations); the geometry check (the pluck's and the pickups' positions against set A's
// partials' levels); and the knees (the prediction: a two-stage fade from the two directions sits well above the noise
// floor, a false one at it).
//
// usage: node score.mjs  -> its report, and score.json (setA.json is EGFxSet's, CC BY 4.0 - see setA.mjs)

import {CATEGORIES, distances} from './measures.mjs';
import {readFileSync, writeFileSync} from 'node:fs';

const A = JSON.parse(readFileSync(new URL('setA.json', import.meta.url), 'utf8')).notes;
const models = JSON.parse(readFileSync(new URL('models.json', import.meta.url), 'utf8'));
const NAMES = ['E4', 'B3', 'G3', 'D3', 'A2', 'E2'];
const key = (n) => `${n.string}/${n.fret}`;
const take = (config) => new Map(A.filter((n) => n.config === config).map((n) => [key(n), n]));
const target = take('Bridge');
const reference = new Map(models['electric guitar'].map((n) => [key(n), n]));
const median = (values) => {
    const v = values.filter((x) => x !== null && Number.isFinite(x)).sort((a, b) => a - b);
    return v.length ? (v.length % 2 ? v[v.length >> 1] : 0.5 * (v[v.length / 2 - 1] + v[v.length / 2])) : null;
};
const fmt = (x, digits = 2) => (x === null || x === undefined ? '-' : x.toFixed(digits));
const report = {};

// 1. The exam's procedure on set A
console.log('1. Set A (bridge pickup) as the target; pass: the distance from set A\'s note at most the Gretsch\'s (Plunk\'s measured electric guitar)');
console.log(`   ${'model'.padEnd(34)} ${CATEGORIES.map((c) => c.padStart(17)).join('')}   (share passing / median distance; decay above 1 kHz and the glide: median, information)`);
const refD = new Map([...target].map(([k, t]) => [k, distances(reference.get(k), t)]));
for (const [name, notes] of Object.entries(models)) {
    const rows = notes.map((n) => ({'d': distances(n, target.get(key(n))), 'r': refD.get(key(n))}));
    const result = {};
    for (const c of CATEGORIES) {
        const scored = rows.filter(({d, r}) => d[c] !== null && r[c] !== null);
        result[c] = {'pass': scored.filter(({d, r}) => d[c] <= r[c]).length / scored.length, 'median': median(rows.map(({d}) => d[c])), 'notes': scored.length};
    }
    result.decayHigh = median(rows.map(({d}) => d.decayHigh));
    result.glide = median(rows.map(({d}) => d.glide));
    report[name] = result;
    console.log(`   ${name.padEnd(34)} ${CATEGORIES.map((c) => `${(100 * result[c].pass).toFixed(0).padStart(4)}% / ${fmt(result[c].median).padStart(6)}  `).join('')}   ${fmt(result.decayHigh)} / ${fmt(result.glide, 1)}`);
}

// 2. Take to take - set A's other pickup selections (other takes): the measures that a pickup doesn't decide
console.log('\n2. Take to take (set A\'s bridge pickup against its other selections - other takes of each note) beside guitar to guitar (the Gretsch against set A)');
for (const config of ['Bridge-Middle', 'Middle', 'Middle-Neck', 'Neck']) {
    const other = take(config);
    const rows = [...target].map(([k, t]) => distances(other.get(k), t));
    console.log(`   ${config.padEnd(14)} frequency ${fmt(median(rows.map((d) => d.frequency)))} cents, decay ${fmt(median(rows.map((d) => d.decay)))} (|ln ratio|), glide ${fmt(median(rows.map((d) => d.glide)), 1)} cents`);
}
const refRows = [...refD.values()];
console.log(`   ${'the Gretsch'.padEnd(14)} frequency ${fmt(median(refRows.map((d) => d.frequency)))} cents, decay ${fmt(median(refRows.map((d) => d.decay)))} (|ln ratio|), glide ${fmt(median(refRows.map((d) => d.glide)), 1)} cents`);

// 3. Patterns across notes - each feature's correlation, across the 138 notes, with set A's (and set A's neck pickup's -
// another take's - as the ceiling)
const pearson = (xs, ys) => {
    const pairs = xs.map((x, i) => [x, ys[i]]).filter(([x, y]) => x !== null && y !== null && Number.isFinite(x) && Number.isFinite(y));
    const n = pairs.length;
    if (n < 5) { return null; }
    const mx = pairs.reduce((s, [x]) => s + x, 0) / n, my = pairs.reduce((s, [, y]) => s + y, 0) / n;
    let sxy = 0, sxx = 0, syy = 0;
    for (const [x, y] of pairs) { sxy += (x - mx) * (y - my); sxx += (x - mx) ** 2; syy += (y - my) ** 2; }
    return sxy / Math.sqrt(sxx * syy);
};
const partial = (note, n) => note.partials.find((p) => p.n === n);
const FEATURES = {
    'the fundamental\'s fade': (n) => partial(n, 1)?.slope1 ?? null,
    'the mean fade below 1 kHz': (n) => {
        const v = n.partials.filter((p) => p.f < 1000 && p.slope1 > -199).map((p) => p.slope1);
        return v.length ? v.reduce((a, b) => a + b) / v.length : null;
    },
    'B (log)': (n) => Math.log10(n.B),
    'the glide at 0.1 s': (n) => n.glide?.cents[2] ?? null,
    'partial 2 re 1 at 0.3 s': (n) => {
        const a = partial(n, 1)?.levels[1], b = partial(n, 2)?.levels[1];
        return a !== undefined && b !== undefined && a !== null && b !== null ? b - a : null;
    },
    'the share of partials below 1 kHz with a knee': (n) => {
        const v = n.partials.filter((p) => p.f < 1000 && p.slope1 > -199);
        return v.length ? v.filter((p) => p.slope2 > p.slope1 + 1).length / v.length : null;
    }
};
console.log('\n3. Patterns across notes - correlation with set A\'s bridge pickup, across its 138 notes');
const order = [...target.keys()];
const neck = take('Neck');
console.log(`   ${'feature'.padEnd(46)} ${['set A neck (ceiling)', 'model centre', 'ideal string', 'the Gretsch'].map((s) => s.padStart(22)).join('')}`);
report.patterns = {};
for (const [feature, f] of Object.entries(FEATURES)) {
    const ys = order.map((k) => f(target.get(k)));
    const byName = (name) => new Map(models[name].map((n) => [key(n), n]));
    const cols = [neck, byName('model centre'), byName('ideal string'), reference].map((m) => pearson(order.map((k) => f(m.get(k))), ys));
    report.patterns[feature] = cols;
    console.log(`   ${feature.padEnd(46)} ${cols.map((c) => fmt(c).padStart(22)).join('')}`);
}

// 4. Geometry - the pluck's position that best explains each of set A's notes' partials' levels at 0.05 s (to 4 kHz),
// with the pickups' positions (a 2004 American Stratocaster's: bridge 41 mm, middle 99 mm, neck 160 mm from the bridge
// saddle; the two-pickup selections are their sum), and how much of the levels' pattern the comb explains
console.log('\n4. Geometry - each note\'s best pluck position (cm from the bridge), and the comb\'s correlation with the partials\' levels (dB)');
const PICKUPS = {'Bridge': [0.041], 'Bridge-Middle': [0.041, 0.099], 'Middle': [0.099], 'Middle-Neck': [0.099, 0.160], 'Neck': [0.160]};
report.geometry = {};
for (const [config, positions] of Object.entries(PICKUPS)) {
    const fits = [];
    for (const note of take(config).values()) {
        const L = 0.648 * 2 ** (-note.fret / 12);
        const ps = note.partials.filter((p) => p.f <= 4000 && p.levels[0] !== null && p.n <= 40);
        if (ps.length < 6) { continue; }
        let best = null;
        for (let xp = 0.03; xp <= 0.2001; xp += 0.0025) {
            const comb = ps.map((p) => 20 * Math.log10(Math.abs(Math.sin(p.n * Math.PI * xp / L) * positions.reduce((s, x) => s + Math.sin(p.n * Math.PI * x / L), 0)) / p.n + 1e-4));
            const r = pearson(comb, ps.map((p) => p.levels[0]));
            if (r !== null && (best === null || r > best.r)) { best = {xp, r}; }
        }
        if (best) { fits.push(best); }
    }
    const xs = fits.map((f) => f.xp * 100).sort((a, b) => a - b);
    const q = (p) => xs[Math.floor(p * (xs.length - 1))];
    report.geometry[config] = {'pluck': [q(0.1), q(0.5), q(0.9)], 'r': median(fits.map((f) => f.r))};
    console.log(`   ${config.padEnd(14)} pluck position: 10% ${fmt(q(0.1), 1)}, median ${fmt(q(0.5), 1)}, 90% ${fmt(q(0.9), 1)} cm; the comb's correlation, median ${fmt(median(fits.map((f) => f.r)))}`);
}

// 5. The knees - each two-stage fade's knee, its height above the floor (the fit stops 8 dB above it), and where they are
console.log('\n5. The knees (partials below 4 kHz; a knee: the second fade at least 1 dB/s slower) - height above the noise floor at the knee, and frequencies');
const knees = (notes) => {
    const out = [];
    for (const note of notes) {
        for (const p of note.partials.filter((q) => q.f < 4000 && q.slope1 > -199)) {
            if (!(p.slope2 > p.slope1 + 1) || p.knee <= 0.02 || p.knee >= p.end - 0.05) { continue; }
            const atKnee = p.level0 + p.slope1 * p.knee, atEnd = atKnee + p.slope2 * (p.end - p.knee);
            out.push({'height': atKnee - atEnd + 8, 'f': p.f, 'n': p.n, 'fret': note.fret, 'string': note.string});
        }
    }
    return out;
};
report.knees = {};
for (const [label, notes] of [['set A (bridge)', [...target.values()]], ['model centre', models['model centre']], ['ideal string', models['ideal string']]]) {
    const k = knees(notes);
    const partials = notes.reduce((s, n) => s + n.partials.filter((q) => q.f < 4000 && q.slope1 > -199).length, 0);
    const high = k.filter((x) => x.height >= 20), low = k.filter((x) => x.height < 12);
    const band = (xs, lo, hi) => xs.filter((x) => x.f >= lo && x.f < hi).length;
    report.knees[label] = {'count': k.length, partials, 'high': high.length, 'low': low.length};
    console.log(`   ${label.padEnd(16)} ${k.length} knees in ${partials} partials; ${high.length} at least 20 dB above the floor, ${low.length} within 12 dB of it; the high ones by frequency: <200 Hz ${band(high, 0, 200)}, 200-500 ${band(high, 200, 500)}, 500-1000 ${band(high, 500, 1000)}, 1-4 kHz ${band(high, 1000, 4000)}`);
}

writeFileSync(new URL('score.json', import.meta.url), JSON.stringify({'source': 'scored against EGFxSet (Clean) - Hegel Pedroza, Gerardo Meza, and Iran R. Roman, ISMIR 2022, https://zenodo.org/records/7044411, CC BY 4.0', report}, null, 1));
