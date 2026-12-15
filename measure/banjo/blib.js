// Write lib/instruments/banjo.js - the banjo's model compacted for the library (as the piano's - see ../piano/libdata.js and
// libwrite.js): every note C1-C4, its mf, ff, and pp tables, partials more than "floor" dB below the note's strongest
// dropped, the notes' loudness evened out, and the reference level
import {readFileSync, writeFileSync} from 'node:fs';
import {tableAt} from './gmodel.js';
import {spliceData} from '../splice.js';

const LOW = 48;
const HIGH = 86;
const model = JSON.parse(readFileSync('model.json', 'utf-8'));
const floor = 45;
const notes = [];
for (let note = LOW; note <= HIGH; note++) {
    const tables = [0, 1, 2].map((position) => tableAt(model, note, position));
    const keep = (table) => {
        const top = Math.max(...table.partials.map((p) => p[1]));
        return table.partials.filter((p) => p[1] >= top - floor);
    };
    const [pp, mf, ff] = tables.map(keep);
    const full = (ps) => ps.flatMap(([n, level, s1, knee, s2]) => [n, Math.round(level), Math.round(s1 * 10) / 10, Math.round(knee * 100) / 100, Math.round(s2 * 10) / 10]);
    const faded = new Set([...mf, ...ff].map(([n]) => n));
    const ppKept = pp.filter(([n]) => faded.has(n));
    notes.push([0, Number(tables[1].B.toPrecision(3)), full(mf), full(ff), ppKept.flatMap(([n, level]) => [n, Math.round(level)])]);
}

// A note whose partials fade far faster than the banjo's notes do is a damped string's (the recording's B3 to G4 fade in
// a fifth of a second, between notes that ring for a second or more): its fades are scaled to the notes' typical fade
// (the median of the measured notes' - B4's and below - that aren't damped), and its knees the other way (as the
// instrument's "decay" is)
const loudestFade = (flat) => {
    const partials = [];
    for (let k = 0; k < flat.length; k += 5) { partials.push(flat.slice(k, k + 5)); }
    const loudest = partials.sort((p, q) => q[1] - p[1]).slice(0, 3).map((p) => p[2]).sort((x, y) => x - y);
    return loudest[Math.floor(loudest.length / 2)];
};
const medianOf = (values) => [...values].sort((x, y) => x - y)[Math.floor(values.length / 2)];
const measuredFades = notes.slice(0, 71 - LOW + 1).map((note) => loudestFade(note[2]));
const dampedRatio = 1.25;
const allFade = medianOf(measuredFades);
const typicalFade = medianOf(measuredFades.filter((fade) => fade >= dampedRatio * allFade));
const damped = [];
notes.forEach((note, ix) => {
    const fade = loudestFade(note[2]);
    if (fade < dampedRatio * typicalFade) {
        const scale = typicalFade / fade;
        damped.push(ix + LOW);
        for (const k of [2, 3]) {
            for (let j = 0; j < note[k].length; j += 5) {
                note[k][j + 2] = Math.round(note[k][j + 2] * scale * 10) / 10;
                note[k][j + 3] = Math.round(note[k][j + 3] / scale * 100) / 100;
                note[k][j + 4] = Math.round(note[k][j + 4] * scale * 10) / 10;
            }
        }
    }
});
console.log('typical fade', typicalFade, 'damped notes', damped.join(' '));

// Even out the notes' loudness - each note's (its mf partials' A-weighted energy over their first half second) is moved to
// a smooth curve of the notes' loudness (a running median, then a running mean)
const aWeight = (frequency) => {
    const f2 = frequency * frequency;
    return (12194 ** 2 * f2 * f2) / ((f2 + 20.6 ** 2) * Math.sqrt((f2 + 107.7 ** 2) * (f2 + 737.9 ** 2)) * (f2 + 12194 ** 2)) * 1.2589;
};
const loudness = notes.map(([, B, mf], ix) => {
    const f0 = 440 * 2 ** ((ix + LOW - 69) / 12);
    let energy = 0;
    for (let k = 0; k < mf.length; k += 5) {
        const [n, level, s1] = mf.slice(k, k + 5);
        const rate = Math.max(-s1, 0.5) * Math.LN10 / 20;
        const f = n * f0 * Math.sqrt(1 + B * n * n);
        energy += (10 ** (level / 20) * aWeight(f)) ** 2 * (1 - Math.exp(-2 * rate * 0.5)) / (2 * rate);
    }
    return 10 * Math.log10(energy);
});
const windowed = (values, half, reduce) => values.map((v, ix) => reduce(values.slice(Math.max(0, ix - half), ix + half + 1)));
const median = (vs) => [...vs].sort((x, y) => x - y)[Math.floor(vs.length / 2)];
const mean = (vs) => vs.reduce((x, y) => x + y) / vs.length;
const curve = windowed(windowed(loudness, 4, median), 4, mean);
notes.forEach((note, ix) => {
    const shift = Math.round(curve[ix] - loudness[ix]);
    for (const k of [2, 3]) {
        for (let j = 1; j < note[k].length; j += 5) { note[k][j] += shift; }
    }
    for (let j = 1; j < note[4].length; j += 2) { note[4][j] += shift; }
});
console.log('shifts', notes.map((n, ix) => Math.round(curve[ix] - loudness[ix])).join(' '));

// The reference level - the mf middle C's strongest partial
const c4 = notes[60 - LOW][2];
let reference = -Infinity;
for (let ix = 0; ix < c4.length; ix += 5) { reference = Math.max(reference, c4[ix + 1]); }

// The pick's knock, quieter than it's measured: measured between the partials, the recording's attack is its head's
// thump as much as its pick's - synthesized as noise, it was louder than the note itself (a door knocked on, under the
// banjo). Lowered, it's to the notes as the electric guitar's pick is to its notes (as the sitar's, which are these).
const knockCorrection = -16;
const knocks = ['pp', 'mf', 'ff'].map((dyn) => {
    const {level: [level, slope], ...knock} = model.knocks[dyn];
    return {'level': [Math.round((level + knockCorrection) * 10) / 10, slope], ...knock};
});
const json = (value) => JSON.stringify(value).replace(/"/g, "'");
const text = `// Licensed under the MIT License
// https://github.com/craigahobbs/picosong/blob/main/LICENSE

/** @module lib/banjoData */

/* simple-lint-disable max-len */


/**
 * The banjo's data - measurements of a real banjo's notes (itsclipping's guitar banjo, which is in the public domain -
 * CC0: an SX six-string banjo - a banjo's head and body, with a guitar's neck - each note from D#2 to B4, at one dynamic,
 * as mf), from which the library synthesizes its notes. Only the measurements are here - not the recordings. A note
 * is tuned to equal temperament. Its pp and ff are its mf, each partial's level moved by a measured guitar's difference
 * between the dynamics (see lib/instruments/electricGuitar.js).
 *
 * - "low" - the lowest note's number
 * - "notes" - each note's, from C3 (48) to D6 (86): its tuning ("cents" from equal temperament - zero), its string's
 *   inharmonicity ("B" - a partial n is at n * f * sqrt(1 + B * n * n)), and its partials at mf and at ff - for each
 *   partial, its number, its level at the note's start (dB), its first fade (dB per second), the knee (seconds) where its
 *   second fade (dB per second) starts - and its partials' levels at pp (they fade as mf's do). The notes above B4 are
 *   B4's.
 * - "knocks" - the pluck's noise at pp, mf, and ff: its level ([dB at middle C, dB per semitone higher]), its "shape" (each
 *   third-octave band's level, from 50 Hz, relative to its 300-1000 Hz level), and its "decay" (dB per second)
 * - "reference" - the level of the mf middle C's strongest partial (dB) - a note's samples are relative to it
 *
 * @type {Object}
 */
export const banjoData = {
    'low': ${LOW},
    'reference': ${reference},
    'knocks': [
${knocks.map((k) => `        ${json(k)}`).join(',\n')}
    ],
    'notes': [
${notes.map((note) => `        ${json(note)}`).join(',\n')}
    ]
};
`;
spliceData('banjo', text);
console.log('reference', reference, 'bytes', text.length, 'partials mf', notes.reduce((s, n) => s + n[2].length / 5, 0));
