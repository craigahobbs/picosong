// The pipe organ's data (lib/instruments/pipeOrgan.js) - for each note from C2 to C7, at pp, mf, and ff, its measurements: the
// pipe organ's held notes - its quiet registration (a stopped flute) as pp, and its loud (a principal chorus, with a 16'
// from middle C) as mf and ff - interpolated by pitch between the recorded notes around it. Its harmonics are of half the
// note's frequency: the 8' tones are the even ones, and the 16' tones the odd. The quiet registration's lowest three
// notes are left out (two are 15-25 dB quieter than the others, and the third is its third harmonic's) - its lowest
// recorded note below them is its lowest.
import {readFileSync, writeFileSync} from 'node:fs';
import {noteName} from '../dsp.js';
import {spliceData} from '../splice.js';

// a harmonic's fluctuation is at most a decibel - the loud registration's harmonics waver 1 to 5 dB in their recordings,
// as its ranks' pipes beat together slowly (and the church with them), which the synthesizer's fast random wavering would
// spread around each harmonic
const LOW = 36, HIGH = 96, NOISE_BIAS = 0, BANDS = 30, FAST_MAX = 1;
const notes = JSON.parse(readFileSync('notes.json', 'utf8')).filter((n) => !n.pedal && !(n.registration === 'quiet' && n.note < 45));
const REGISTRATIONS = {'pp': 'quiet', 'mf': 'loud', 'ff': 'loud'};
const round = (value) => Math.round(value);

// A recorded note's measurements in the data's form, unrounded - the noise as all the bands (null for none)
const measure = (m) => {
    const levels = m.harmonics.map(([level]) => level);
    const attacks = m.harmonics.map(([, attack]) => 10 * Math.min(attack, 1.5 * m.attack) / Math.max(m.attack, 0.02));
    const fasts = m.harmonics.map(([, , , fast]) => Math.min(fast, FAST_MAX));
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

const table = [];
const report = [];
for (let note = LOW; note <= HIGH; note++) {
    const row = [];
    for (const [dynamic, registration] of Object.entries(REGISTRATIONS)) {
        const recorded = notes.filter((n) => n.registration === registration).toSorted((a, b) => a.note - b.note);
        const below = recorded.findLast((n) => n.note <= note) ?? recorded[0];
        const above = recorded.find((n) => n.note >= note) ?? recorded.at(-1);
        const fraction = above.note === below.note ? 0 : (note - below.note) / (above.note - below.note);
        const m = between(measure(below), measure(above), fraction);
        // the note's harmonics - of half its frequency, below 12 kHz, at most 96
        const count = Math.max(1, Math.min(96, Math.floor(12000 / (220 * 2 ** ((note - 69) / 12)))));
        const first = m.noise.findIndex((v, ix) => v !== null || m.attackNoise[ix] !== null);
        const band = (v) => v === null ? -99 : round(v);
        row.push([
            m.levels.slice(0, count).map(round), m.attacks.slice(0, count).map(round), m.fasts.slice(0, count).map(round),
            first, m.noise.slice(first).map(band), m.attackNoise.slice(first).map(band)
        ]);
        report.push(`${noteName(note)}.${dynamic}:${noteName(below.note)}${below.note === above.note ? '' : `-${noteName(above.note)}`}`);
    }
    // a note's three dynamics have the same harmonics - the fewest's (a level past a measured note's harmonics is -99), to
    // the last that's within 60 dB of the note's level at any dynamic (the synthesizer leaves out those below)
    const fewest = Math.min(...row.map(([levels]) => levels.length));
    const count = Math.max(...row.map(([levels]) => levels.slice(0, fewest).findLastIndex((level) => level >= -60) + 1));
    for (const entry of row) { for (const ix of [0, 1, 2]) { entry[ix] = entry[ix].slice(0, count); } }
    table.push(row);
}
console.log(report.join(' '));

const body = table.map((row) => `        ${JSON.stringify(row)}`).join(',\n');
const text = `// Licensed under the MIT License
// https://github.com/craigahobbs/picosong/blob/main/LICENSE

/** @module lib/pipeOrganData */

/* simple-lint-disable max-len */


/**
 * The pipe organ's data - measurements of a real pipe organ's held notes (the Versilian Community Sample Library's
 * recordings of a pipe organ, sampled by Simon Dalzell of Ivy Audio, which are in the public domain - CC0: its third
 * manual's quiet registration, a stopped flute, and its loud, a principal chorus with a 16' from middle C), from which
 * the library synthesizes its notes. Only the measurements are here - not the recordings. The recordings are every
 * third note; a note between them is interpolated by pitch between the recorded notes around it, and a note below the
 * lowest recorded note (C2) is the lowest's. A note's harmonics are of half its frequency - its 8' pipes' tones are the
 * even harmonics, and its 16' pipes' (an octave below the note) the odd.
 *
 * - "low" - the lowest note's number (C2)
 * - "notes" - each note's, from the lowest: its measurements at pp (the quiet registration), mf, and ff (the loud):
 *   - its harmonics' levels (dB, of the note's level) while it's held
 *   - its harmonics' attacks - when each harmonic is within 3 dB of its level (tenths of the note's attack)
 *   - its harmonics' fluctuations - how much each harmonic's level wavers (dB RMS)
 *   - its noise's first third-octave band (from 50 Hz)
 *   - its noise - the wind's - in each third-octave band from the first (dB RMS, of the note's level), while it's
 *     held, and at the note's attack
 *
 * @type {Object}
 */
export const pipeOrganData = {
    'low': ${LOW},
    'notes': [
${body}
    ]
};
`;
spliceData('pipeOrgan', text);
console.log('bytes', text.length);
