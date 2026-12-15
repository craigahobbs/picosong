// The harmonica's data (lib/instruments/harmonica.js) - for each note from C3 to C7, at pp, mf, and ff, its measurements: the
// Hohner Special 20s' (C and F) held notes - soft (pp), normal (mf), and accented (ff) - interpolated by pitch between the
// recorded notes around it. A note below the Special 20s' lowest (C4 - F4 at ff, whose accented takes are the F harp's)
// is that lowest note changed as the Hohner Super 64's (a chromatic harmonica, recorded from C3) changes from it to the
// note - its harmonics' levels and its noise - so that the two harmonicas join there.
import {readFileSync, writeFileSync} from 'node:fs';
import {noteName} from '../dsp.js';
import {spliceData} from '../splice.js';

const LOW = 48, HIGH = 96, NOISE_BIAS = 4, BANDS = 30;
const allNotes = JSON.parse(readFileSync('notes.json', 'utf8')).filter((n) => n.kind === 'Sustains');
const notes = allNotes.filter((n) => n.harp.startsWith('Special20'));
const lowNotes = allNotes.filter((n) => n.harp === 'Super64');
const LOW_ARTICULATIONS = {'pp': 'Normal', 'mf': 'Normal', 'ff': 'Accented'};
const ARTICULATIONS = {'pp': 'Soft', 'mf': 'Normal', 'ff': 'Accented'};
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

// A recorded run's measurements at a note - between the recorded notes around it
const atNote = (recorded, note) => {
    const below = recorded.findLast((n) => n.note <= note) ?? recorded[0];
    const above = recorded.find((n) => n.note >= note) ?? recorded.at(-1);
    const fraction = above.note === below.note ? 0 : (note - below.note) / (above.note - below.note);
    return {'m': between(measure(below), measure(above), fraction), below, above};
};

// A note below the Special 20's lowest - its lowest's measurements, with the Super 64's levels and noise as they change
// from the lowest note to the note (a level or a band that either doesn't have is the Special 20's). Its levels are of
// the note's, so they're shifted to sum as its lowest's do, and its noise with them.
const total = (levels) => 10 * Math.log10(levels.reduce((sum, level) => sum + 10 ** (level / 10), 0));
const lowered = (m, low, lowAtNote) => {
    const change = (values, from, to) => values.map((value, ix) => (
        value === null || from[ix] === null || to[ix] === null || from[ix] === undefined || to[ix] === undefined ||
            from[ix] <= -99 || to[ix] <= -99 ? value : value + to[ix] - from[ix]
    ));
    const levels = change(m.levels, low.levels, lowAtNote.levels);
    const shift = total(m.levels) - total(levels);
    const shifted = (values) => values.map((value) => (value === null || value <= -99 ? value : value + shift));
    return {...m, 'levels': shifted(levels), 'noise': shifted(change(m.noise, low.noise, lowAtNote.noise)),
        'attackNoise': shifted(change(m.attackNoise, low.attackNoise, lowAtNote.attackNoise))};
};

const table = [];
const report = [];
for (let note = LOW; note <= HIGH; note++) {
    const row = [];
    for (const [dynamic, articulation] of Object.entries(ARTICULATIONS)) {
        const recorded = notes.filter((n) => n.articulation === articulation).toSorted((a, b) => a.note - b.note);
        let {m, below, above} = atNote(recorded, note);
        if (note < recorded[0].note) {
            const lowRecorded = lowNotes.filter((n) => n.articulation === LOW_ARTICULATIONS[dynamic]).toSorted((a, b) => a.note - b.note);
            const lowAt = atNote(lowRecorded, note);
            m = lowered(m, atNote(lowRecorded, recorded[0].note).m, lowAt.m);
            ({below, above} = lowAt);
        }
        // the note's harmonics - below 12 kHz, at most 48
        const count = Math.max(1, Math.min(48, Math.floor(12000 / (440 * 2 ** ((note - 69) / 12)))));
        const first = m.noise.findIndex((v, ix) => v !== null || m.attackNoise[ix] !== null);
        const band = (v) => v === null ? -99 : round(v);
        row.push([
            m.levels.slice(0, count).map(round), m.attacks.slice(0, count).map(round), m.fasts.slice(0, count).map(round),
            first, m.noise.slice(first).map(band), m.attackNoise.slice(first).map(band)
        ]);
        report.push(`${noteName(note)}.${dynamic}:${noteName(below.note)}${below.note === above.note ? '' : `-${noteName(above.note)}`}`);
    }
    // a note's three dynamics have the same harmonics - the fewest's (a level past a measured note's harmonics is -99)
    const count = Math.min(...row.map(([levels]) => levels.length));
    for (const entry of row) { for (const ix of [0, 1, 2]) { entry[ix] = entry[ix].slice(0, count); } }
    table.push(row);
}
console.log(report.join(' '));

const body = table.map((row) => `        ${JSON.stringify(row)}`).join(',\n');
const text = `// Licensed under the MIT License
// https://github.com/craigahobbs/picosong/blob/main/LICENSE

/** @module lib/harmonicaData */

/* simple-lint-disable max-len */


/**
 * The harmonica's data - measurements of a real harmonica's held notes (the Versilian Community Sample Library's
 * recordings of Hohner Special 20 diatonic harmonicas in C and in F, which are in the public domain - CC0: their blow
 * notes, soft, normal, and accented), from which the library synthesizes its notes. Only the measurements are here
 * - not the recordings. A note between the recorded notes is interpolated by pitch between the recorded notes around it,
 * and a note below the lowest recorded note (C4 - F4 at ff) is the lowest's, its harmonics' levels and its noise changed
 * as a Hohner Super 64's (a chromatic harmonica, recorded from C3) change from the lowest note to the note.
 *
 * - "low" - the lowest note's number (C3)
 * - "notes" - each note's, from the lowest: its measurements at pp (soft), mf (normal), and ff (accented):
 *   - its harmonics' levels (dB, of the note's level) while it's blown
 *   - its harmonics' attacks - when each harmonic is within 3 dB of its level (tenths of the note's attack)
 *   - its harmonics' fluctuations - how much each harmonic's level wavers (dB RMS)
 *   - its noise's first third-octave band (from 50 Hz)
 *   - its noise - the breath's - in each third-octave band from the first (dB RMS, of the note's level), while it's
 *     blown, and at the note's attack
 *
 * @type {Object}
 */
export const harmonicaData = {
    'low': ${LOW},
    'notes': [
${body}
    ]
};
`;
spliceData('harmonica', text);
console.log('bytes', text.length);
