// An Iowa wind instrument's data (lib/instruments/<name>.js) - for each note from low to high, at pp, mf, and ff, the
// measurements of the recorded note nearest in tune and long enough
// usage: node wdata.js <dir> <name> <low> <high> <what it is - e.g. "a flute"> <how it's played - e.g. "blown, without vibrato">
import {readFileSync, writeFileSync} from 'node:fs';
import {noteName} from '../dsp.js';
import {spliceData} from '../splice.js';

const [DIR, NAME, LOW_TEXT, HIGH_TEXT, WHAT, HOW] = process.argv.slice(2);
const LOW = Number(LOW_TEXT), HIGH = Number(HIGH_TEXT), NOISE_BIAS = 4;
const notes = JSON.parse(readFileSync(`${DIR}/notes.json`, 'utf8'));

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

// A dynamic's harmonics' levels, less another's - the mean over the notes recorded at both (a note that's recorded at
// neither dynamic nearby is the same note at the other dynamic, so adjusted)
const dynamics = ['pp', 'mf', 'ff'];
const shift = (to, from) => {
    const sums = [], counts = [];
    for (let note = LOW; note <= HIGH; note++) {
        const [a, b] = [pick(note, to), pick(note, from)];
        if (a === null || b === null) { continue; }
        a.harmonics.forEach(([level], ix) => {
            if (ix < b.harmonics.length) { sums[ix] = (sums[ix] ?? 0) + level - b.harmonics[ix][0]; counts[ix] = (counts[ix] ?? 0) + 1; }
        });
    }
    return sums.map((sum, ix) => sum / counts[ix]);
};
const adjusted = (m, to, from) => {
    const deltas = shift(to, from);
    const last = deltas.length - 1;
    return {...m, 'harmonics': m.harmonics.map(([level, ...rest], ix) => [level + (deltas[Math.min(ix, last)] ?? 0), ...rest])};
};

const table = [];
const report = [];
for (let note = LOW; note <= HIGH; note++) {
    const row = [];
    for (const dynamic of ['pp', 'mf', 'ff']) {
        let m = pick(note, dynamic);
        let from = note;
        let fromDynamic = dynamic;
        for (let away = 1; m === null && away < 4; away++) {
            m = pick(note - away, dynamic) ?? pick(note + away, dynamic);
            from = m === null ? from : m.note;
        }
        for (const other of dynamics.toSorted((x, y) => Math.abs(dynamics.indexOf(x) - dynamics.indexOf(dynamic)) - Math.abs(dynamics.indexOf(y) - dynamics.indexOf(dynamic)))) {
            if (m !== null) { break; }
            const found = pick(note, other);
            if (found !== null) { m = adjusted(found, dynamic, other); fromDynamic = other; }
        }
        row.push(encode(m));
        report.push(`${noteName(note)}.${dynamic}${from === note ? '' : `<${noteName(from)}`}${fromDynamic === dynamic ? '' : `<${fromDynamic}`}:${m.string}${m.cents >= 0 ? '+' : ''}${m.cents.toFixed(0)}`);
    }
    // a note's three dynamics have the same harmonics - the fewest's
    const count = Math.min(...row.map(([levels]) => levels.length));
    for (const entry of row) { for (const ix of [0, 1, 2]) { entry[ix] = entry[ix].slice(0, count); } }
    table.push(row);
}
console.log(report.join(' '));

const TITLE = process.env.TITLE ?? NAME;
const wrap = (text) => {
    const lines = [];
    let line = '';
    for (const word of text.split(' ')) {
        if (line && line.length + 1 + word.length > 117) { lines.push(line); line = word; } else { line = line ? `${line} ${word}` : word; }
    }
    lines.push(line);
    return lines.map((l) => ` * ${l}`).join('\n');
};
const body = table.map((row) => `        ${JSON.stringify(row)}`).join(',\n');
const text = `// Licensed under the MIT License
// https://github.com/craigahobbs/picosong/blob/main/LICENSE

/** @module lib/${NAME}Data */

/* simple-lint-disable max-len */


/**
${wrap(`The ${TITLE}'s data - measurements of a real ${TITLE}'s notes (the University of Iowa Electronic Music Studios' Musical Instrument Samples - ${WHAT}, ${HOW}, its notes in turn, at three dynamics: pp, mf, and ff), from which the library synthesizes its notes. Only the measurements are here - not the recordings.`)}
 *
 * - "low" - the lowest note's number (${noteName(LOW)})
 * - "notes" - each note's, from the lowest: its measurements at pp, mf, and ff (a note that wasn't recorded at a dynamic
 *   is the nearest note's, or the note's at another dynamic - its harmonics' levels adjusted by the two dynamics'
 *   difference):
 *   - its harmonics' levels (dB, of the note's level) while it's played
 *   - its harmonics' attacks - when each harmonic is within 3 dB of its level (tenths of the note's attack)
 *   - its harmonics' fluctuations - how much each harmonic's level wavers (dB RMS)
 *   - its noise's first third-octave band (from 50 Hz)
 *   - its noise - the breath's - in each third-octave band from the first (dB RMS, of the note's level), while it's
 *     played, and at the note's attack
 *
 * @type {Object}
 */
export const ${NAME}Data = {
    'low': ${LOW},
    'notes': [
${body}
    ]
};
`;
spliceData(NAME, text);
console.log('bytes', text.length);
