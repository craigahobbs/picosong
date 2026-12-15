// The cello's data (lib/instruments/cello.js) - for each note from C2 to A5, at pp, mf, and ff, the measurements of the recorded
// note that a cellist plays it as: on the string of the first position (but for A3 to D#4 - see "playedOn"), nearest in
// tune, and long enough - each harmonic's level within a few decibels of its neighbors' (see "levelsEven")
import {readFileSync, writeFileSync} from 'node:fs';
import {noteName} from '../dsp.js';
import {spliceData} from '../splice.js';

const LOW = 36, HIGH = 81, NOISE_BIAS = 4;
const STRINGS = [36, 43, 50, 57];
const notes = JSON.parse(readFileSync('notes.json', 'utf8'));
const firstPosition = (note) => Math.max(...STRINGS.filter((open) => open <= note));

// A3 to D#4 are played on the D string, as a cellist plays a lyrical line: the A string's notes there, in the first
// position, are 5 to 11 dB brighter around 2 kHz than the D string's - a buzzy, louder register over the D string's notes
// below them. The D string's are as bright as the notes around them.
const D_STRING = 50, D_STRING_HIGH = 63;
const playedOn = (note) => (note > STRINGS[3] - 1 && note <= D_STRING_HIGH ? D_STRING : firstPosition(note));

const pick = (note, dynamic) => {
    const candidates = notes.filter((n) => n.dynamic === dynamic && n.note === note && n.seconds >= 0.7);
    if (candidates.length === 0) { return null; }
    const preferred = candidates.filter((n) => n.open === playedOn(note));
    const pool = preferred.length > 0 ? preferred : candidates.toSorted((a, b) => (a.note - a.open) - (b.note - b.open)).slice(0, 1);
    return pool.toSorted((a, b) => Math.abs(a.cents) - Math.abs(b.cents))[0];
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

// Each harmonic's level is within LEVEL_LIMIT dB of its neighbors' (the median of the notes' NEIGHBORS each side, at the
// same dynamic) at its frequency. A cello's body resonances are at fixed frequencies, so a note's levels are near its
// neighbors' at each frequency - a take that isn't (D4's ff is 25 dB duller than the notes around it, on every string;
// C#5 to D#5 have a fundamental 13 dB weaker, and buzz) is a take, not the cello.
const LEVEL_LIMIT = 8, NEIGHBORS = 3;
const frequency = (note) => 440 * 2 ** ((note - 69) / 12);
const levelsEven = (levelsTable) => {
    // A note's level at a frequency - between its harmonics' levels (in log frequency), within its harmonics
    const levelAt = (note, dyn, freq) => {
        const levels = levelsTable[note - LOW][dyn];
        const harmonic = freq / frequency(note);
        if (harmonic < 1 || harmonic > levels.length) { return null; }
        const lower = Math.floor(harmonic), upper = Math.min(lower + 1, levels.length);
        const fraction = lower === upper ? 0 : Math.log(harmonic / lower) / Math.log(upper / lower);
        return levels[lower - 1] * (1 - fraction) + levels[upper - 1] * fraction;
    };
    const median = (values) => {
        const sorted = values.toSorted((a, b) => a - b), mid = sorted.length / 2;
        return sorted.length % 2 ? sorted[Math.floor(mid)] : (sorted[mid - 1] + sorted[mid]) / 2;
    };
    let changed = 0;
    const evened = levelsTable.map((row, ix) => row.map((levels, dyn) => levels.map((level, ixHarmonic) => {
        const note = LOW + ix, freq = (ixHarmonic + 1) * frequency(note);
        const others = [];
        for (let away = 1; away <= NEIGHBORS; away++) {
            for (const other of [note - away, note + away]) {
                const otherLevel = other >= LOW && other <= HIGH ? levelAt(other, dyn, freq) : null;
                if (otherLevel !== null) { others.push(otherLevel); }
            }
        }
        if (others.length < NEIGHBORS) { return level; }
        const around = median(others);
        const limited = round(Math.min(Math.max(level, around - LEVEL_LIMIT), around + LEVEL_LIMIT));
        changed += limited !== level ? 1 : 0;
        return limited;
    })));
    console.log('levels limited', changed);
    return evened;
};
const evenLevels = levelsEven(table.map((row) => row.map(([levels]) => levels)));
table.forEach((row, ix) => row.forEach((entry, dyn) => { entry[0] = evenLevels[ix][dyn]; }));

// A high note's fundamental (from E4, the A string's) is at most FUNDAMENTAL_BELOW dB below its strongest harmonic - its
// tone is its fundamental's. The takes of A#4 to D#5 (both strings') have a fundamental 12 to 16 dB weaker, and they're
// hollow and buzzy - nasal, a note poorly played.
const FUNDAMENTAL_FROM = 64, FUNDAMENTAL_BELOW = 4;
let fundamentals = 0;
table.forEach((row, ix) => {
    if (LOW + ix >= FUNDAMENTAL_FROM) {
        for (const entry of row) {
            const [levels] = entry;
            const least = Math.max(...levels) - FUNDAMENTAL_BELOW;
            if (levels[0] < least) { levels[0] = least; fundamentals++; }
        }
    }
});
console.log('fundamentals raised', fundamentals);

const body = table.map((row) => `        ${JSON.stringify(row)}`).join(',\n');
const text = `// Licensed under the MIT License
// https://github.com/craigahobbs/picosong/blob/main/LICENSE

/** @module lib/celloData */

/* simple-lint-disable max-len */


/**
 * The cello's data - measurements of a real cello's bowed notes (the University of Iowa Electronic Music Studios'
 * Musical Instrument Samples - a cello, arco and without vibrato, each string's notes in turn, at three dynamics: pp, mf,
 * and ff), from which the library synthesizes its notes. Only the measurements are here - not the recordings. A note
 * is measured on the string that it's played on in the first position (the highest string whose open note is at or
 * below it) - but for A3 to D#4, which are the D string's, as a lyrical line is played. Each harmonic's level is within
 * 8 dB of its neighbors' at its frequency (where a body's resonances are), and a note's fundamental from E4 is within
 * 4 dB of its strongest harmonic.
 *
 * - "low" - the lowest note's number (C2)
 * - "notes" - each note's, from the lowest: its measurements at pp, mf, and ff (a note that wasn't recorded at a dynamic
 *   is the nearest note's):
 *   - its harmonics' levels (dB, of the note's level) while the bow is drawn
 *   - its harmonics' attacks - when each harmonic is within 3 dB of its level (tenths of the note's attack)
 *   - its harmonics' fluctuations - how much each harmonic's level wavers (dB RMS)
 *   - its noise's first third-octave band (from 50 Hz)
 *   - its noise - the bow's - in each third-octave band from the first (dB RMS, of the note's level), while the bow is
 *     drawn, and at the note's attack
 *
 * @type {Object}
 */
export const celloData = {
    'low': ${LOW},
    'notes': [
${body}
    ]
};
`;
spliceData('cello', text);
console.log('bytes', text.length);
