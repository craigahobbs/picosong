// Write the mallets' data - lib/instruments/marimba.js, and so on, a file for each - each mallet's recorded notes: for each note and dynamic, its hit's tones (as ratios to the
// note's frequency) and its noise bands, rounded, its tones more than 60 dB and its bands more than 40 dB below the hit's loudest dropped, and each hit
// shifted to the same loudness (shifts.json - see normalize in this file: node mlib.js normalize [instrument ...] - the
// instruments named, or all of them)
import {existsSync, readFileSync, writeFileSync} from 'node:fs';
import {spectrum} from '../dsp.js';
import {spliceData} from '../splice.js';

const measured = JSON.parse(readFileSync(new URL('measured.json', import.meta.url), 'utf-8'));
const SHIFTS = new URL('shifts.json', import.meta.url);
const shifts = existsSync(SHIFTS) ? JSON.parse(readFileSync(SHIFTS, 'utf-8')) : {};
const r = (x, d = 1) => Math.round(x * 10 ** d) / 10 ** d;
const slope = (s) => Math.round(Math.min(Math.max(s, -30000), -0.5) * 10) / 10;
const key = (name, note, dynamic) => `${name}:${note}:${dynamic}`;

// Each instrument's data's description - whose it is, what's measured, and what's its own
const VCSL = "the Versilian Community Sample Library's, which is in the public domain - CC0";
const STEPS = 'recorded every few notes, at two or three dynamics';
const SOURCES = {
    'marimba': ["The marimba's", `a real marimba's notes (${VCSL} - ${STEPS})`, ''],
    'xylophone': ["The xylophone's", `a real xylophone's notes (${VCSL} - ${STEPS})`, ''],
    'vibraphone': ["The vibraphone's", `a real vibraphone's notes (${VCSL} - ${STEPS})`, ''],
    'glockenspiel': ["The glockenspiel's", `a real glockenspiel's notes (${VCSL} - ${STEPS})`, ''],
    'bell': ["The bell's", `real tubular bells' notes (${VCSL} - ${STEPS})`, " - a tubular bell's note is its strike note, an octave below its partial that's nearest"],
    'kalimba': ["The kalimba's", `a real Tanzanian kalimba's notes (${VCSL} - ${STEPS})`, " - a kalimba's tones are its tine's own, not the others' that ring with it"],
    'timpani': ["The timpani's", `real timpani's notes (${VCSL} - ${STEPS})`, " - a timpano's note is its principal tone"],
    'musicBox': ["The music box's", "a real music box's single notes (on Freesound, in the public domain - CC0 - at one dynamic)", " - a music box's tones are its tooth's own, not the others' that ring with it"],
    'celesta': ["The celesta's", "a real celesta's notes (Macsat-Rd's on Freesound, in the public domain - CC0 - one octave, A4 to G#5, at one dynamic)", " - a celesta's tones are its bar's own, not the notes' that ring on before it, and its notes are tuned to equal temperament"]
};

// The instruments whose hits' tap is no louder than this (dB) below their lasting tones - a hit's tap (its noise bands, and
// its click: its tones from its fifth harmonic up that fade faster than 500 dB per second) is lowered together, as it's
// shaped, until it is. The celesta's takes tap unevenly - a take's tap is 13 dB below its tone, another's 30 dB, and
// another has none - and its loud taps sounded like static on their notes alone.
const TAP_MAX = {'celesta': -30};
const isClick = ([ratio, , fadeFirst]) => ratio > 4.5 && fadeFirst < -500;

const write = () => {
    const instruments = {};
    for (const [name, takes] of Object.entries(measured)) {
        const seen = new Set();
        instruments[name] = [];
        for (const {note, dynamic, tones: measuredTones, bands: measuredBands} of takes.toSorted((a, b) => a.dynamic - b.dynamic || a.note - b.note)) {
            if (seen.has(key(name, note, dynamic))) { continue; }
            seen.add(key(name, note, dynamic));
            let [tones, bands] = [measuredTones, measuredBands];
            if (name in TAP_MAX) {
                const lastingTop = Math.max(...tones.filter((t) => !isClick(t)).map((t) => t[1]));
                const tapTop = Math.max(...tones.filter(isClick).map((t) => t[1]), ...bands.map((b) => b[0]));
                const excess = Math.max(0, tapTop - lastingTop - TAP_MAX[name]);
                tones = tones.map((t) => (isClick(t) ? [t[0], t[1] - excess, ...t.slice(2)] : t));
                bands = bands.map(([level, ...rest]) => [level - excess, ...rest]);
            }
            const shift = shifts[key(name, note, dynamic)] ?? 0;
            const top = Math.max(...tones.map((t) => t[1]), ...bands.map((b) => b[0]));
            instruments[name].push([
                note, dynamic,
                tones.filter((t) => t[1] >= top - 60).flatMap(([ratio, l, s1, k, s2]) => [r(ratio, 4), r(l + shift), slope(s1), r(Math.max(k, 0), 3), slope(s2)]),
                bands.flatMap((b, ix) => (b[0] >= top - 40 ? [ix, r(b[0] + shift), r(b[1], 4), slope(b[2]), r(Math.max(b[3], 0), 3), slope(b[4])] : []))
            ]);
        }
    }
    const json = (value) => JSON.stringify(value).replace(/"/g, "'");
    let bytes = 0;
    for (const [name, notes] of Object.entries(instruments)) {
        const text = `// Licensed under the MIT License
// https://github.com/craigahobbs/picosong/blob/main/LICENSE

/** @module lib/${name}Data */

/* simple-lint-disable max-len */


/**
 * ${SOURCES[name][0]} data - measurements of ${SOURCES[name][1]}, from
 * which the library synthesizes its notes. Only the measurements are here - not the recordings.
 *
 * Its recorded notes - for each, its note's number, its dynamic (0, soft - 1, medium - 2, hard), its tones, and its
 * noise, as a drum hit's (see lib/instruments/drums.js), but that a tone's frequency is its ratio to the note's (a note is tuned
 * to equal temperament)${SOURCES[name][2]}. A note's hits are as loud as each other, and every note is as loud as every
 * other.
 *
 * @type {Array[]}
 */
export const ${name}Data = [
${notes.map((n) => `    ${json(n)}`).join(',\n')}
];
`;
        spliceData(name, text);
        bytes += text.length;
    }
    console.log('bytes', bytes);
};

// The A-weighted loudness of each hit's first half second, synthesized - and the shift that brings it to -20 dB
const normalize = async (names) => {
    const {instrumentData, measuredSamples} = await import('../lib.js');
    const malletData = Object.fromEntries((names.length ? names : Object.keys(measured)).map((name) => [name, instrumentData(name)]));
    const SR = 44100;
    const aWeight = (f) => { const f2 = f * f; return (12194 ** 2 * f2 * f2) / ((f2 + 20.6 ** 2) * Math.sqrt((f2 + 107.7 ** 2) * (f2 + 737.9 ** 2)) * (f2 + 12194 ** 2)) * 1.2589; };
    const next = {...shifts};
    for (const [name, notes] of Object.entries(malletData)) {
        const levels = [];
        for (const [note, dynamic] of notes) {
            const samples = measuredSamples(name, note, dynamic, SR, {'seconds': 0.5});
            let energy = 0;
            for (let start = 0; start + 2048 <= samples.length; start += 1024) {
                const mag = spectrum(samples, start, 2048);
                for (let k = 1; k < mag.length; k++) { energy += (mag[k] * aWeight(k * SR / 2048)) ** 2; }
            }
            const level = 10 * Math.log10(energy + 1e-20);
            next[key(name, note, dynamic)] = r((next[key(name, note, dynamic)] ?? 0) + (-20 - level));
            levels.push(level.toFixed(1));
        }
        console.log(name.padEnd(12), levels.join(' '));
    }
    writeFileSync(SHIFTS, JSON.stringify(next));
};

if (process.argv[2] === 'normalize') { await normalize(process.argv.slice(3)); } else { write(); }
