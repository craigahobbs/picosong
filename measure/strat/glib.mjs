// Write lib/instruments/electricGuitarModel.js - the modeled guitar's notes, measured by the electric guitar's pipeline
// (compile.mjs, gmodel.mjs build), compacted for the library: a copy of the electric guitar's writer (../eguitar/glib2.mjs),
// step for step, but for its files' places and its documentation - every note D2-E6, its mf, ff, and pp tables, partials
// more than "floor" dB below the note's strongest dropped, the notes' loudness evened out, and the reference level
import {readFileSync, writeFileSync} from 'node:fs';
import {tableAt} from './gmodel.mjs';
import {spliceData} from '../splice.mjs';

const LOW = 38;
const HIGH = 88;
const model = JSON.parse(readFileSync(new URL('compile/model.json', import.meta.url), 'utf-8'));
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

// The pick's knock, quieter than it's measured: measured between the partials, the recording's attack - the pick, and the
// string's first moments, whose partials aren't yet steady - is as loud as the note at ff. Synthesized as noise that
// fades over a tenth of a second, it was a clap with each note. Lowered, it's as far below the notes as the piano's
// hammer is below its notes.
const knockCorrection = -20;
const knocks = ['pp', 'mf', 'ff'].map((dyn) => {
    const {level: [level, slope], ...knock} = model.knocks[dyn];
    return {'level': [Math.round((level + knockCorrection) * 10) / 10, slope], ...knock};
});
const json = (value) => JSON.stringify(value).replace(/"/g, "'");
const text = `// Licensed under the MIT License
// https://github.com/craigahobbs/plunk/blob/main/LICENSE

/** @module lib/electricGuitarModelData */

/* eslint-disable max-len */


/**
 * The modeled electric guitar's data - not recorded, but simulated from a solid-body electric guitar's parts and their
 * joints (measure/strat: a Stratocaster-type guitar's strings, neck, bridge, pick, bridge pickup, and its circuit, each
 * from a published measurement or a published range's centre - no recording of a guitar is an input), its notes
 * rendered and measured by the electric guitar's pipeline as a recording's are, from which the library synthesizes its
 * notes. A note is tuned to equal temperament.
 *
 * - "low" - the lowest note's number
 * - "notes" - each note's, from D2 (38) to E6 (88): its tuning ("cents" from equal temperament - zero), its string's
 *   inharmonicity ("B" - a partial n is at n * f * sqrt(1 + B * n * n)), and its partials at mf and at ff - for each
 *   partial, its number, its level at the note's start (dB), its first fade (dB per second), the knee (seconds) where its
 *   second fade (dB per second) starts - and its partials' levels at pp (they fade as mf's do). The notes below E2 are
 *   E2's, and the notes above D6 are D6's.
 * - "knocks" - the pluck's noise at pp, mf, and ff, as the pipeline measures it (20 dB lower, as the electric guitar's):
 *   its level ([dB at middle C, dB per semitone higher]), its "shape" (each third-octave band's level, from 50 Hz,
 *   relative to its 300-1000 Hz level), and its "decay" (dB per second) - the model's pick makes no noise, so it's what
 *   the pipeline measures between a noise-free note's partials in its first moments
 * - "reference" - the level of the mf middle C's strongest partial (dB) - a note's samples are relative to it
 *
 * @type {Object}
 */
export const electricGuitarModelData = {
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
spliceData('electricGuitarModel', text);
console.log('reference', reference, 'bytes', text.length, 'partials mf', notes.reduce((s, n) => s + n[2].length / 5, 0));
