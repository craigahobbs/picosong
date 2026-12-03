// Write lib/malletData.js - each mallet's recorded notes: for each note and dynamic, its hit's tones (as ratios to the
// note's frequency) and its noise bands, rounded, its tones more than 60 dB and its bands more than 40 dB below the hit's loudest dropped, and each hit
// shifted to the same loudness (shifts.json - see normalize in this file: node mlib.mjs normalize)
import {existsSync, readFileSync, writeFileSync} from 'node:fs';
import {spectrum} from '../drums/dsp.mjs';

const measured = JSON.parse(readFileSync('measured.json', 'utf-8'));
const shifts = existsSync('shifts.json') ? JSON.parse(readFileSync('shifts.json', 'utf-8')) : {};
const r = (x, d = 1) => Math.round(x * 10 ** d) / 10 ** d;
const slope = (s) => Math.round(Math.min(Math.max(s, -30000), -0.5) * 10) / 10;
const key = (name, note, dynamic) => `${name}:${note}:${dynamic}`;

const write = () => {
    const instruments = {};
    for (const [name, takes] of Object.entries(measured)) {
        const seen = new Set();
        instruments[name] = [];
        for (const {note, dynamic, tones, bands} of takes.toSorted((a, b) => a.dynamic - b.dynamic || a.note - b.note)) {
            if (seen.has(key(name, note, dynamic))) { continue; }
            seen.add(key(name, note, dynamic));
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
    const text = `// Licensed under the MIT License
// https://github.com/craigahobbs/plunk/blob/main/LICENSE

/** @module lib/malletData */

/* eslint-disable max-len */


/**
 * The mallets' data - measurements of real struck instruments' notes (the Versilian Community Sample Library's, which is
 * in the public domain - CC0: a marimba, a xylophone, a vibraphone, a glockenspiel, tubular bells, a Tanzanian kalimba, and
 * timpani, each recorded every few notes, at two or three dynamics - and a music box's single notes, on Freesound, CC0
 * too, at one dynamic), from which lib/measured.js synthesizes their notes. Only the measurements are here - not the
 * recordings.
 *
 * Each instrument's recorded notes - for each, its note's number, its dynamic (0, soft - 1, medium - 2, hard), its tones,
 * and its noise, as a drum hit's (see lib/drumData.js), but that a tone's frequency is its ratio to the note's (a note is
 * tuned to equal temperament - a tubular bell's note is its strike note, an octave below its partial that's nearest, and a
 * kalimba's and a music box's tones are its tine's or its tooth's own, not the others' that ring with it). A note's hits are as loud as each other,
 * and every note is as loud as every other.
 *
 * @type {Object}
 */
export const malletData = {
${Object.entries(instruments).map(([name, notes]) => `    '${name}': [\n${notes.map((n) => `        ${json(n)}`).join(',\n')}\n    ]`).join(',\n')}
};
`;
    writeFileSync('/Users/craighobbs/src/plunk/lib/malletData.js', text);
    console.log('bytes', text.length);
};

// The A-weighted loudness of each hit's first half second, synthesized - and the shift that brings it to -20 dB
const normalize = async () => {
    const {measuredSamples} = await import(`/Users/craighobbs/src/plunk/lib/measured.js?${Date.now()}`);
    const {malletData} = await import(`/Users/craighobbs/src/plunk/lib/malletData.js?${Date.now()}`);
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
    writeFileSync('shifts.json', JSON.stringify(next));
};

if (process.argv[2] === 'normalize') { await normalize(); } else { write(); }
