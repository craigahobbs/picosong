// Write lib/instruments/piano.js - the compact model, the reference level, and the knock's band offsets
import {readFileSync, writeFileSync} from 'node:fs';
import {measureKnock} from './knock.js';
import {spliceData} from '../splice.js';
const data = JSON.parse(readFileSync('pianoData.50.json', 'utf-8'));
const SR = 44100;

// The reference level - the mf middle C's strongest partial
const c4 = data.notes[60 - 21][2];
let reference = -Infinity;
for (let ix = 0; ix < c4.length; ix += 5) { reference = Math.max(reference, c4[ix + 1]); }

// The knock's band offsets - unit-RMS band noise (as the library makes it), measured as the recordings' knocks were. They're
// the library's (lib/instruments/plucked.js's knockOffsets), for every plucked instrument - they're printed here, to set
// them there.
const bands = Array.from({'length': 25}, (u, ix) => 50 * 2 ** (ix / 3));
const knockOffsets = bands.map((center, ix) => {
    const length = SR;
    const width = center * (2 ** (1 / 6) - 2 ** (-1 / 6));
    const radius = Math.exp(-Math.PI * width / SR);
    const a1 = 2 * radius * Math.cos(2 * Math.PI * center / SR), a2 = -radius * radius;
    const samples = new Float32Array(length);
    let y1 = 0, y2 = 0, power = 0;
    for (let i = 0; i < length; i++) { const v = Math.random() * 2 - 1 + a1 * y1 + a2 * y2; y2 = y1; y1 = v; samples[i] = v; power += v * v; }
    const norm = Math.sqrt(power / length);
    for (let i = 0; i < length; i++) { samples[i] /= norm; }
    const frames = measureKnock(samples, {'partials': []}, 0, 4096, 2048, 0.8).slice(2, -2);
    const values = frames.map((f) => f.bands[ix]).filter((v) => v !== null && Number.isFinite(v));
    return Math.round(values.reduce((a, b) => a + b) / values.length * 10) / 10;
});
const knocks = ['pp', 'mf', 'ff'].map((dyn) => data.knocks[dyn]);
const json = (value) => JSON.stringify(value).replace(/"/g, "'");
const lines = data.notes.map((note) => `        ${json(note)}`).join(',\n');
const names = ['C', 'Db', 'D', 'Eb', 'E', 'F', 'Gb', 'G', 'Ab', 'A', 'Bb', 'B'];
void names;
const text = `// Licensed under the MIT License
// https://github.com/craigahobbs/picosong/blob/main/LICENSE

/** @module lib/pianoData */

/* simple-lint-disable max-len */


/**
 * The piano's data - measurements of a real piano's notes (the University of Iowa Electronic Music Studios' Musical
 * Instrument Samples - a Steinway & Sons model B, recorded close, at three dynamics: pp, mf, and ff), from which
 * the library synthesizes its notes. Only the measurements are here - not the recordings.
 *
 * - "low" - the lowest note's number
 * - "notes" - each note's, from A0 (21) to C8 (108): its tuning ("cents" from equal temperament - a piano's octaves are
 *   stretched), its strings' inharmonicity ("B" - a partial n is at n * f * sqrt(1 + B * n * n)), and its partials at mf and
 *   at ff - for each partial, its number, its level at the note's start (dB), its first fade (dB per second), the knee
 *   (seconds) where its second fade (dB per second) starts - and its partials' levels at pp (they fade as mf's do)
 * - "knocks" - the hammer's knock at pp, mf, and ff: its level ([dB at middle C, dB per semitone higher]), its "shape" (each
 *   third-octave band's level, from 50 Hz, relative to its 300-1000 Hz level), and its "decay" (dB per second)
 * - "reference" - the level of the mf middle C's strongest partial (dB) - a note's samples are relative to it
 *
 * @type {Object}
 */
export const pianoData = {
    'low': 21,
    'reference': ${reference},
    'knocks': [
${knocks.map((k) => `        ${json(k)}`).join(',\n')}
    ],
    'notes': [
${lines}
    ]
};
`;
spliceData('piano', text);
console.log('reference', reference, 'offsets', knockOffsets.join(' '), 'bytes', text.length);
