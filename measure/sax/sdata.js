// The saxophone's data (lib/instruments/saxophone.js) - for each note from Db3 to Ab5, at pp, mf, and ff, the measurements of
// the recorded note nearest in tune and long enough
import {readFileSync, writeFileSync} from 'node:fs';
import {noteName} from '../dsp.js';
import {spliceData} from '../splice.js';

const LOW = 49, HIGH = 80, NOISE_BIAS = 4;
const notes = JSON.parse(readFileSync('notes.json', 'utf8'));

const pick = (note, dynamic) => {
    const candidates = notes.filter((n) => n.dynamic === dynamic && n.note === note && n.seconds >= 0.7);
    if (candidates.length === 0) { return null; }
    return candidates.toSorted((a, b) => Math.abs(a.cents) - Math.abs(b.cents))[0];
};

const round = (value) => Math.round(value);
const encode = (m) => {
    // harmonic levels (dB), attacks (tenths of the note's attack), fast fluctuations (dB)
    const levels = m.harmonics.map(([level]) => round(level));
    const attacks = m.harmonics.map(([, attack]) => round(10 * Math.min(attack, 1.5 * m.attack) / Math.max(m.attack, 0.02)));
    const fasts = m.harmonics.map(([, , , fast]) => round(Math.min(fast, 8)));
    // noise bands from the first that has any - steady and attack (dB)
    const first = m.noise.findIndex((v, ix) => v !== null || m.attackNoise[ix] !== null);
    const band = (v) => v === null ? -99 : round(v + NOISE_BIAS);
    const noise = m.noise.slice(first).map(band);
    const attackNoise = m.attackNoise.slice(first).map((v, ix) => v === null ? noise[ix] : round(v + NOISE_BIAS));
    return [levels, attacks, fasts, first, noise, attackNoise];
};

const table = [];
const report = [];
for (let note = LOW; note <= HIGH; note++) {
    const row = [];
    for (const dynamic of ['pp', 'mf', 'ff']) {
        let m = pick(note, dynamic);
        let from = note;
        for (let away = 1; m === null && away < 4; away++) {
            m = pick(note - away, dynamic) ?? pick(note + away, dynamic);
            from = m === null ? from : m.note;
        }
        row.push(encode(m));
        report.push(`${noteName(note)}.${dynamic}${from === note ? '' : `<${noteName(from)}`}:${m.string}${m.cents >= 0 ? '+' : ''}${m.cents.toFixed(0)}`);
    }
    // a note's three dynamics have the same harmonics - the fewest's
    const count = Math.min(...row.map(([levels]) => levels.length));
    for (const entry of row) { for (const ix of [0, 1, 2]) { entry[ix] = entry[ix].slice(0, count); } }
    table.push(row);
}
console.log(report.join(' '));

const body = table.map((row) => `        ${JSON.stringify(row)}`).join(',\n');
const text = `// Licensed under the MIT License
// https://github.com/craigahobbs/picosong/blob/main/LICENSE

/** @module lib/saxophoneData */

/* simple-lint-disable max-len */


/**
 * The saxophone's data - measurements of a real saxophone's notes (the University of Iowa Electronic Music Studios'
 * Musical Instrument Samples - an alto saxophone, without vibrato, its notes in turn, at three dynamics: pp, mf, and
 * ff), from which the library synthesizes its notes. Only the measurements are here - not the recordings.
 *
 * - "low" - the lowest note's number (Db3)
 * - "notes" - each note's, from the lowest: its measurements at pp, mf, and ff (a note that wasn't recorded at a dynamic
 *   is the nearest note's):
 *   - its harmonics' levels (dB, of the note's level) while it's blown
 *   - its harmonics' attacks - when each harmonic is within 3 dB of its level (tenths of the note's attack)
 *   - its harmonics' fluctuations - how much each harmonic's level wavers (dB RMS)
 *   - its noise's first third-octave band (from 50 Hz)
 *   - its noise - the breath's - in each third-octave band from the first (dB RMS, of the note's level), while it's
 *     blown, and at the note's attack
 *
 * @type {Object}
 */
export const saxophoneData = {
    'low': ${LOW},
    'notes': [
${body}
    ]
};
`;
spliceData('saxophone', text);
console.log('bytes', text.length);
