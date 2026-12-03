// Write lib/instruments/sitar.js - the sitar's one measured note (raw.mf.json, from analyze.mjs) as mf, its pp and ff its mf with
// each partial's level shifted by the measured electric guitar's mean difference between the dynamics at its partial
// number (as the banjo's are - see ../banjo/dynamics.mjs), partials more than "floor" dB below the strongest dropped. Its
// knocks are the banjo's (a pick's), at the same level relative to the note's.
import {readFileSync, writeFileSync} from 'node:fs';
import {banjo} from '../../lib/instruments/banjo.js';
const banjoData = banjo.data;
import {spliceData} from '../splice.mjs';

const floor = 45;
const guitar = JSON.parse(readFileSync(new URL('../eguitar/raw.json', import.meta.url), 'utf-8'));
const [sitar] = JSON.parse(readFileSync('raw.mf.json', 'utf-8'));
const r1 = (x) => Math.round(x * 10) / 10;

// The electric guitar's mean difference between a dynamic and mf, by partial number
function shifts(dyn) {
    const sums = new Map();
    for (const row of guitar.filter((r) => r.dyn === dyn)) {
        const mf = guitar.find((r) => r.dyn === 'mf' && r.note === row.note);
        if (!mf) { continue; }
        const mfLevels = new Map(mf.partials.map(([n, level]) => [n, level]));
        const top = Math.max(...row.partials.map((p) => p[1])), mfTop = Math.max(...mf.partials.map((p) => p[1]));
        for (const [n, level] of row.partials) {
            if (!mfLevels.has(n)) { continue; }
            const [s, c] = sums.get(n) ?? [0, 0];
            sums.set(n, [s + (level - top) - (mfLevels.get(n) - mfTop), c + 1]);
        }
    }
    const ns = [...sums.keys()].filter((k) => sums.get(k)[1] >= 3).sort((a, b) => a - b);
    return (n) => {
        const k = ns.reduce((best, x) => (Math.abs(x - n) < Math.abs(best - n) ? x : best), ns[0]);
        return sums.get(k)[0] / sums.get(k)[1];
    };
}

const top = Math.max(...sitar.partials.map((p) => p[1]));
const kept = sitar.partials.filter((p) => p[1] >= top - floor);
const [ppShift, ffShift] = [shifts('pp'), shifts('ff')];
const full = (shift) => kept.flatMap(([n, level, s1, knee, s2]) => [n, r1(level + shift(n)), s1, knee, s2]);
const note = [0, Number(sitar.B.toPrecision(3)), full(() => 0), full(ffShift), kept.flatMap(([n, level]) => [n, r1(level + ppShift(n))])];
const reference = Math.round(top);
const knocks = banjoData.knocks.map(({level: [level, slope], shape, decay}) => ({
    'level': [r1(level - banjoData.reference + reference), slope], shape, decay
}));
const quote = (value) => JSON.stringify(value).replaceAll('"', "'");
const text = `// Licensed under the MIT License
// https://github.com/craigahobbs/plunk/blob/main/LICENSE

/** @module lib/sitarData */

/* eslint-disable max-len */


/**
 * The sitar's data - measurements of a real sitar's note (a Freesound recording, which is in the public domain - CC0: its
 * main string, Ma, open - F3 - with some of its sympathetic strings ringing), from which the library synthesizes its
 * notes, in the measured plucked instruments' form (see the guitar's (lib/instruments/guitar.js)). Only the
 * measurements are here - not the recording. A sitar's melody is played on its main string, over its jawari (its broad,
 * curved bridge - the buzz of its many partials), so each of its notes is the one measured note, transposed. The note
 * is mf; its pp and ff are its mf with each partial's level moved by the measured electric guitar's difference between
 * the dynamics. Its knocks are the banjo's (a pick's).
 *
 * @type {Object}
 */
export const sitarData = {
    'reference': ${reference},
    'knockOffsets': ${JSON.stringify(banjoData.knockOffsets)},
    'knocks': [
${knocks.map((knock) => `        ${quote(knock)}`).join(',\n')}
    ],
    'notes': [
        ${JSON.stringify(note)}
    ]
};
`;
spliceData('sitar', text);
console.log('partials', kept.length, 'reference', reference, 'bytes', text.length);
