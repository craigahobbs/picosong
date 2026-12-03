// The muted trumpet's data (lib/mutedTrumpetData.js) - VSCO 2 Community Edition's trumpet with a Harmon mute (CC0),
// its held notes (measured by ../harmonica/each.mjs into notes.json - run it in this folder): Bb3 to A5, soft (v1) and
// loud (v3), as pp and ff - its mf is between them. Each note from E3 to C6 is interpolated by pitch between the recorded
// notes around it (a note beyond them is the nearest's).
import {readFileSync, writeFileSync} from 'node:fs';
import {noteName} from '../harmonica/dsp.mjs';

const LOW = 52, HIGH = 84, NOISE_BIAS = 4, BANDS = 30;
const all = JSON.parse(readFileSync('notes.json', 'utf8'));
const takes = {
    'pp': all.filter((n) => n.name.includes('_v1_')).toSorted((a, b) => a.note - b.note),
    'ff': all.filter((n) => n.name.includes('_v3_')).toSorted((a, b) => a.note - b.note)
};
const round = (value) => Math.round(value);

// A recorded note's measurements in the data's form, unrounded - the noise as all the bands (null for none)
const measure = (m) => {
    const levels = m.harmonics.map(([level]) => level);
    const attacks = m.harmonics.map(([, attack]) => 10 * Math.min(attack, 1.5 * m.attack) / Math.max(m.attack, 0.02));
    const fasts = m.harmonics.map(([, , , fast]) => Math.min(fast, 8));
    const noise = m.noise.map((v) => v === null ? null : v + NOISE_BIAS);
    const attackNoise = m.attackNoise.map((v, ix) => v === null ? noise[ix] : v + NOISE_BIAS);
    return {levels, attacks, fasts, noise, attackNoise};
};
const between = (a, b, fraction) => {
    const lerp = (x, y) => (x === null || x === undefined ? y : y === null || y === undefined ? x : x + (y - x) * fraction);
    const count = Math.max(a.levels.length, b.levels.length);
    const values = (key, pad) => Array.from({'length': count}, (unused, ix) => lerp(a[key][ix] ?? pad, b[key][ix] ?? pad));
    return {
        'levels': values('levels', -99), 'attacks': values('attacks', 10), 'fasts': values('fasts', 0),
        'noise': Array.from({'length': BANDS}, (unused, ix) => lerp(a.noise[ix], b.noise[ix])),
        'attackNoise': Array.from({'length': BANDS}, (unused, ix) => lerp(a.attackNoise[ix], b.attackNoise[ix]))
    };
};
const atNote = (recorded, note) => {
    const below = recorded.findLast((n) => n.note <= note) ?? recorded[0];
    const above = recorded.find((n) => n.note >= note) ?? recorded.at(-1);
    const fraction = above.note === below.note ? 0 : (note - below.note) / (above.note - below.note);
    return between(measure(below), measure(above), fraction);
};

const table = [];
for (let note = LOW; note <= HIGH; note++) {
    const pp = atNote(takes.pp, note), ff = atNote(takes.ff, note);
    const row = [pp, between(pp, ff, 0.5), ff].map((m) => {
        const count = Math.max(1, Math.min(48, Math.floor(12000 / (440 * 2 ** ((note - 69) / 12))), m.levels.length));
        const first = m.noise.findIndex((v, ix) => v !== null || m.attackNoise[ix] !== null);
        const band = (v) => v === null ? -99 : round(v);
        return [
            m.levels.slice(0, count).map((level) => round(Math.max(level, -99))), m.attacks.slice(0, count).map(round),
            m.fasts.slice(0, count).map(round), first, m.noise.slice(first).map(band), m.attackNoise.slice(first).map(band)
        ];
    });
    // a note's three dynamics have the same harmonics - the fewest's
    const count = Math.min(...row.map(([levels]) => levels.length));
    for (const entry of row) { for (const ix of [0, 1, 2]) { entry[ix] = entry[ix].slice(0, count); } }
    table.push(row);
}
console.log(`${noteName(LOW)}-${noteName(HIGH)} from`, takes.pp.map((n) => noteName(n.note)).join(' '));

const body = table.map((row) => `        ${JSON.stringify(row)}`).join(',\n');
const text = `// Licensed under the MIT License
// https://github.com/craigahobbs/plunk/blob/main/LICENSE

/** @module lib/mutedTrumpetData */

/* eslint-disable max-len */


/**
 * The muted trumpet's data - measurements of a real trumpet's held notes with a Harmon mute (VSCO 2 Community Edition's
 * recordings, which are in the public domain - CC0: its notes from Bb3 to A5, soft and loud, as pp and ff - its mf is
 * between them), from which lib/measured.js synthesizes its notes. Only the measurements are here - not the recordings.
 * A note between the recorded notes is interpolated by pitch between the recorded notes around it, and a note beyond them
 * is the nearest's.
 *
 * - "low" - the lowest note's number (E3)
 * - "notes" - each note's, from the lowest: its measurements at pp, mf, and ff (see
 *   [harmonicaData]{@link module:lib/harmonicaData.harmonicaData})
 *
 * @type {Object}
 */
export const mutedTrumpetData = {
    'low': ${LOW},
    'notes': [
${body}
    ]
};
`;
writeFileSync(new URL('../../lib/mutedTrumpetData.js', import.meta.url), text);
console.log('bytes', text.length);
