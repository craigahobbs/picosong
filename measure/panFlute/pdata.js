// The pan flute's data (lib/instruments/panFlute.js) - timohanes' pan pipe's held notes on Freesound (fetched by fetch.sh,
// measured by ../harmonica/each.js into notes.json - run it in this folder: node ../harmonica/each.js dl/*.wav), at one
// dynamic, as mf: each note from G3 to G6, interpolated by pitch between the recorded notes around it (a note below the
// lowest recorded note, G4, is the lowest's, and a note above the highest, C6, the highest's). Its pp and ff are its mf with each harmonic's level, and its noise, moved by the measured flute's
// difference between the dynamics (averaged over the flute's notes near it).
import {readFileSync, writeFileSync} from 'node:fs';
import {flute} from '../../lib/instruments/flute.js';
const fluteData = flute.data;
import {noteName} from '../dsp.js';
import {spliceData} from '../splice.js';

const LOW = 55, HIGH = 91, NOISE_BIAS = 4, BANDS = 30, NEAR = 3;
const notes = JSON.parse(readFileSync('notes.json', 'utf8')).toSorted((a, b) => a.note - b.note);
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

// The flute's difference between a dynamic and mf, near a note - each harmonic's (dB), and its noise's (dB, all bands)
const fluteLow = fluteData.low, fluteHigh = fluteData.low + fluteData.notes.length - 1;
function fluteDifference(note, dynamic) {
    const harmonics = [], noise = [];
    for (let near = note - NEAR; near <= note + NEAR; near++) {
        const row = fluteData.notes[Math.min(Math.max(near, fluteLow), fluteHigh) - fluteLow];
        const [levels, , , first, bands] = row[dynamic];
        const [mfLevels, , , mfFirst, mfBands] = row[1];
        levels.forEach((level, ix) => {
            if (level > -99 && mfLevels[ix] > -99) { (harmonics[ix] ??= []).push(level - mfLevels[ix]); }
        });
        bands.forEach((level, ix) => {
            const mfLevel = mfBands[ix + first - mfFirst];
            if (level > -99 && mfLevel !== undefined && mfLevel > -99) { noise.push(level - mfLevel); }
        });
    }
    const mean = (values) => values.reduce((sum, value) => sum + value, 0) / values.length;
    const levels = harmonics.map((values) => (values === undefined ? 0 : mean(values)));
    return {levels, 'noise': noise.length === 0 ? 0 : mean(noise)};
}

const table = [];
const report = [];
for (let note = LOW; note <= HIGH; note++) {
    const below = notes.findLast((n) => n.note <= note) ?? notes[0];
    const above = notes.find((n) => n.note >= note) ?? notes.at(-1);
    const fraction = above.note === below.note ? 0 : (note - below.note) / (above.note - below.note);
    const m = between(measure(below), measure(above), fraction);
    const count = Math.max(1, Math.min(48, Math.floor(12000 / (440 * 2 ** ((note - 69) / 12))), m.levels.length));
    const first = m.noise.findIndex((v, ix) => v !== null || m.attackNoise[ix] !== null);
    const band = (v) => v === null ? -99 : round(v);
    const row = [0, 1, 2].map((dynamic) => {
        const {levels, noise} = dynamic === 1 ? {'levels': [], 'noise': 0} : fluteDifference(note, dynamic);
        const moved = (v) => (v === null ? null : v + noise);
        return [
            m.levels.slice(0, count).map((level, ix) => round(level <= -99 ? -99 : level + (levels[ix] ?? levels.at(-1) ?? 0))),
            m.attacks.slice(0, count).map(round), m.fasts.slice(0, count).map(round),
            first, m.noise.slice(first).map(moved).map(band), m.attackNoise.slice(first).map(moved).map(band)
        ];
    });
    table.push(row);
    report.push(`${noteName(note)}:${noteName(below.note)}${below.note === above.note ? '' : `-${noteName(above.note)}`}`);
}
console.log(report.join(' '));

const body = table.map((row) => `        ${JSON.stringify(row)}`).join(',\n');
const text = `// Licensed under the MIT License
// https://github.com/craigahobbs/picosong/blob/main/LICENSE

/** @module lib/panFluteData */

/* simple-lint-disable max-len */


/**
 * The pan flute's data - measurements of a real pan pipe's held notes (timohanes' recordings on Freesound, which are
 * in the public domain - CC0: a diatonic pan pipe's long tones, G4 to C6, at one dynamic, as mf), from which the library
 * synthesizes its notes. Only the measurements are here - not the recordings. A note between the recorded notes is
 * interpolated by pitch between the recorded notes around it, a note below the lowest recorded note (G4) is the
 * lowest's, and a note above the highest (C6) is the highest's. A pan pipe is stopped, so its odd harmonics are its
 * strongest. Its pp and ff are its mf with each harmonic's level, and its noise, moved by the measured flute's
 * difference between the dynamics.
 *
 * - "low" - the lowest note's number (G3)
 * - "notes" - each note's, from the lowest: its measurements at pp, mf, and ff (see
 *   the harmonica's (lib/instruments/harmonica.js))
 *
 * @type {Object}
 */
export const panFluteData = {
    'low': ${LOW},
    'notes': [
${body}
    ]
};
`;
spliceData('panFlute', text);
console.log('bytes', text.length);
