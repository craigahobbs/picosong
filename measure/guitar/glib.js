// Write lib/instruments/guitar.js - the guitar's model compacted for the library (as the piano's - see ../piano/libdata.js and
// libwrite.js): every note D2-C6, its mf, ff, and pp tables, partials more than "floor" dB below the note's strongest
// dropped, the notes' loudness evened out, the high notes' ff partials (see below), and the reference level
import {readFileSync, writeFileSync} from 'node:fs';
import {tableAt} from './gmodel.js';
import {spliceData} from '../splice.js';

const LOW = 38;
const HIGH = 84;
const model = JSON.parse(readFileSync('model.json', 'utf-8'));
const floor = 50;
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

// The ff recordings from A5 up are nearly pure tones (a fundamental, and little else - a loud high note is a beep), so those
// notes' ff partials are their mf partials, brightened as the ff notes from C5 to G#5 are brighter than their mf notes -
// each partial by the mean of its difference in those notes
const BEEP = 81, BRIGHT = [72, 80];
const brighter = new Map();
for (let note = BRIGHT[0]; note <= BRIGHT[1]; note++) {
    const [, , mf, ff] = notes[note - LOW];
    for (let k = 0; k < mf.length; k += 5) {
        const j = ff.findIndex((value, ix) => ix % 5 === 0 && value === mf[k]);
        if (j !== -1) { brighter.set(mf[k], [...(brighter.get(mf[k]) ?? []), ff[j + 1] - mf[k + 1]]); }
    }
}
for (let note = BEEP; note <= HIGH; note++) {
    const row = notes[note - LOW];
    row[3] = row[2].map((value, ix) => {
        const differences = brighter.get(row[2][ix - 1]) ?? [];
        return ix % 5 === 1 ? value + Math.round(differences.reduce((sum, d) => sum + d, 0) / Math.max(differences.length, 1)) : value;
    });
}

// A few ff recordings are misread - far quieter than their notes' mf recordings (a loud pluck is never quieter), and
// mostly their high partials: G3's strongest partial is its seventeenth, a ting at the note's start, and the note is
// made as loud as its mf, its knock with it. Those notes' ff partials are their mf partials, brightened as the good ff
// notes within a fifth of them are brighter than their mf notes - each partial by the mean of its difference in them.
const MISREAD = 10;
const power = (partials) => 10 * Math.log10(partials.reduce((sum, value, ix) => sum + (ix % 5 === 1 ? 10 ** (value / 10) : 0), 0));
const misread = new Set();
notes.forEach(([, , mf, ff], ix) => {
    if (ix + LOW < BEEP && power(ff) < power(mf) - MISREAD) { misread.add(ix + LOW); }
});
const misreadBrighter = new Map();
for (const note of misread) {
    const differences = new Map();
    for (let near = Math.max(LOW, note - 7); near <= Math.min(BEEP - 1, note + 7); near++) {
        if (misread.has(near)) { continue; }
        const [, , mf, ff] = notes[near - LOW];
        for (let k = 0; k < mf.length; k += 5) {
            const j = ff.findIndex((value, ix) => ix % 5 === 0 && value === mf[k]);
            if (j !== -1) { differences.set(mf[k], [...(differences.get(mf[k]) ?? []), ff[j + 1] - mf[k + 1]]); }
        }
    }
    misreadBrighter.set(note, differences);
}
for (const note of misread) {
    const row = notes[note - LOW];
    const differences = misreadBrighter.get(note);
    row[3] = row[2].map((value, ix) => {
        const partialDifferences = differences.get(row[2][ix - 1]) ?? [];
        return ix % 5 === 1 ? value + Math.round(partialDifferences.reduce((sum, d) => sum + d, 0) / Math.max(partialDifferences.length, 1)) : value;
    });
    // The pp partials are those that have a fade - now only mf's
    const faded = new Set(row[2].filter((value, ix) => ix % 5 === 0));
    row[4] = row[4].filter((value, ix) => faded.has(row[4][ix - (ix % 2)]));
}
console.log('misread ff', [...misread].join(' '));

// The reference level - the mf middle C's strongest partial
const c4 = notes[60 - LOW][2];
let reference = -Infinity;
for (let ix = 0; ix < c4.length; ix += 5) { reference = Math.max(reference, c4[ix + 1]); }

const knocks = ['pp', 'mf', 'ff'].map((dyn) => model.knocks[dyn]);
const json = (value) => JSON.stringify(value).replace(/"/g, "'");
const text = `// Licensed under the MIT License
// https://github.com/craigahobbs/picosong/blob/main/LICENSE

/** @module lib/guitarData */

/* simple-lint-disable max-len */


/**
 * The guitar's data - measurements of a real guitar's notes (the University of Iowa Electronic Music Studios' Musical
 * Instrument Samples - a guitar, each string's notes in turn, recorded close, at three dynamics: pp, mf, and ff), from
 * which the library synthesizes its notes. Only the measurements are here - not the recordings. A note is measured on
 * the string that it's played on in the first position (the highest string whose open note is at or below it), and it's
 * tuned to equal temperament (the recordings' guitar was tuned a little flat).
 *
 * - "low" - the lowest note's number
 * - "notes" - each note's, from D2 (38) to C6 (84): its tuning ("cents" from equal temperament - zero), its string's
 *   inharmonicity ("B" - a partial n is at n * f * sqrt(1 + B * n * n)), and its partials at mf and at ff - for each
 *   partial, its number, its level at the note's start (dB), its first fade (dB per second), the knee (seconds) where its
 *   second fade (dB per second) starts - and its partials' levels at pp (they fade as mf's do). The notes below E2 are
 *   E2's, and the notes above the measured ones are the highest's. The ff recordings from A5 up are nearly pure tones (a
 *   fundamental, and little else), so those notes' ff partials are their mf partials, brightened as the ff notes from C5
 *   to G#5 are brighter than their mf notes. So are the ff partials of the notes whose ff recordings are misread (C3,
 *   G3, A#3, and D#4 - far quieter than their mf recordings), brightened as the ff notes near them are.
 * - "knocks" - the pluck's noise at pp, mf, and ff: its level ([dB at middle C, dB per semitone higher]), its "shape" (each
 *   third-octave band's level, from 50 Hz, relative to its 300-1000 Hz level), and its "decay" (dB per second)
 * - "reference" - the level of the mf middle C's strongest partial (dB) - a note's samples are relative to it
 *
 * @type {Object}
 */
export const guitarData = {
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
spliceData('guitar', text);
console.log('reference', reference, 'bytes', text.length, 'partials mf', notes.reduce((s, n) => s + n[2].length / 5, 0));
