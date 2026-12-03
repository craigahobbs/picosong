// Write a plucked instrument's model into its module (lib/instruments/<name>.js) - for an instrument that's recorded
// every few notes (or at one dynamic), the library keeps what's recorded and computes each note's measurements when the
// instrument is loaded (the library's pluckedData - lib/instruments/plucked.js), so they aren't written here. Run it in
// the instrument's folder - its model is model.json (see its gmodel.mjs's build):
//
//     FLOOR=<dB> DYNAMICS=<3 or 1> node ../pluckedModel.mjs <name> <low> <high> <the doc comment's first paragraph>
//
// What's written:
//
// - the recorded notes, at pp, mf, and ff (or at one dynamic - DYNAMICS=1 - for an instrument whose three are the same:
//   its module makes the three of it) - each note's number, its inharmonicity, and its partials. A partial that doesn't
//   change any note's measurements (it's below the floor wherever it's heard) is left out, and a note's values are
//   written as its measurements are rounded, where that changes none.
// - the notes' shifts - the notes' loudness evened out: each note's (its mf partials' A-weighted energy over their first
//   half second) is moved to a smooth curve of the notes' loudness (a running median, then a running mean)
// - the reference level (the mf middle C's strongest partial), the knocks, and the knock's band offsets (the piano's -
//   they're the library's noise's, not the instrument's)
import {piano} from '../lib/instruments/piano.js';
import {pluckedData} from '../lib/instruments/plucked.js';
import {readFileSync} from 'node:fs';
import {spliceData} from './splice.mjs';

const [NAME, LOW_TEXT, HIGH_TEXT, ABOUT] = process.argv.slice(2);
const LOW = Number(LOW_TEXT);
const HIGH = Number(HIGH_TEXT);
const FLOOR = Number(process.env.FLOOR ?? 45);
const DYNAMICS = Number(process.env.DYNAMICS ?? 3);
const source = JSON.parse(readFileSync('model.json', 'utf-8'));

// The recorded notes - an instrument of one dynamic has its mf notes, three times (the same arrays)
const recordedAt = (dyn) => source.notes.filter((n) => n.dyn === dyn).sort((a, b) => a.note - b.note).map(
    ({note, B, partials}) => [note, Number(B.toPrecision(6)), partials.flat()]
);
const recorded = DYNAMICS === 1 ? [recordedAt('mf')] : ['pp', 'mf', 'ff'].map(recordedAt);
const knocks = (DYNAMICS === 1 ? ['mf'] : ['pp', 'mf', 'ff']).map((dyn) => source.knocks[dyn]);
const three = (values) => (values.length === 1 ? [values[0], values[0], values[0]] : values);
const model = {
    'low': LOW, 'high': HIGH, 'floor': FLOOR, 'reference': 0, 'knockOffsets': piano.data.knockOffsets,
    knocks, 'shifts': Array.from({'length': HIGH - LOW + 1}, () => 0), recorded
};
const expand = () => pluckedData({...model, 'recorded': three(model.recorded), 'knocks': three(model.knocks)});

// Even out the notes' loudness
const aWeight = (frequency) => {
    const f2 = frequency * frequency;
    return (12194 ** 2 * f2 * f2) / ((f2 + 20.6 ** 2) * Math.sqrt((f2 + 107.7 ** 2) * (f2 + 737.9 ** 2)) * (f2 + 12194 ** 2)) * 1.2589;
};
const loudness = expand().notes.map(([, B, mf], ix) => {
    const f0 = 440 * 2 ** ((ix + LOW - 69) / 12);
    let energy = 0;
    for (let k = 0; k < mf.length; k += 5) {
        const [n, level, s1] = mf.slice(k, k + 5);
        const rate = Math.max(-s1, 0.5) * Math.LN10 / 20;
        const f = n * f0 * Math.sqrt(1 + B * n * n);
        energy += (10 ** (level / 20) * aWeight(f)) ** 2 * (1 - Math.exp(-2 * rate * 0.5)) / (2 * rate);
    }
    return 10 * Math.log10(energy);
});
const windowed = (values, half, reduce) => values.map((v, ix) => reduce(values.slice(Math.max(0, ix - half), ix + half + 1)));
const median = (vs) => [...vs].sort((x, y) => x - y)[Math.floor(vs.length / 2)];
const mean = (vs) => vs.reduce((x, y) => x + y) / vs.length;
const curve = windowed(windowed(loudness, 4, median), 4, mean);
model.shifts = loudness.map((value, ix) => Math.round(curve[ix] - value));
console.log('shifts', model.shifts.join(' '));

// The reference level - the mf middle C's strongest partial
const c4 = expand().notes[60 - LOW][2];
model.reference = -Infinity;
for (let ix = 0; ix < c4.length; ix += 5) { model.reference = Math.max(model.reference, c4[ix + 1]); }

// Leave out the partials that change nothing - the weakest first
const want = JSON.stringify(expand());
let removed = 0, total = 0;
for (const recordedNote of new Set(model.recorded.flat())) {
    const order = [];
    for (let ix = 0; ix < recordedNote[2].length; ix += 5) { order.push([recordedNote[2][ix], recordedNote[2][ix + 1]]); }
    total += order.length;
    for (const [n] of order.sort((a, b) => a[1] - b[1])) {
        const flat = recordedNote[2];
        const ix = flat.findIndex((value, k) => k % 5 === 0 && value === n);
        recordedNote[2] = [...flat.slice(0, ix), ...flat.slice(ix + 5)];
        if (JSON.stringify(expand()) === want) { removed++; } else { recordedNote[2] = flat; }
    }
}
console.log('partials', total, 'left out', removed);

// Write a recorded note's values no more precisely than its measurements are, if that changes nothing (a note that's
// recorded is its own measurements - a note between two isn't)
let rounded = 0;
for (const recordedNote of new Set(model.recorded.flat())) {
    const flat = recordedNote[2];
    recordedNote[2] = flat.map((value, ix) => (ix % 5 === 1 ? Math.round(value) : (ix % 5 === 3 ? Math.round(value * 100) / 100 : Math.round(value * 10) / 10)));
    if (JSON.stringify(expand()) === want) { rounded++; } else { recordedNote[2] = flat; }
}
console.log('recorded notes', new Set(model.recorded.flat()).size, 'rounded', rounded);

const json = (value) => JSON.stringify(value).replace(/"/g, "'");
const wrap = (text, first, rest) => {
    const lines = [];
    let line = '';
    for (const word of text.split(' ')) {
        const indent = lines.length === 0 ? first : rest;
        if (line && indent.length + line.length + 1 + word.length > 120) { lines.push(indent + line); line = word; } else { line = line ? `${line} ${word}` : word; }
    }
    lines.push((lines.length === 0 ? first : rest) + line);
    return lines.join('\n');
};
const dynamics = DYNAMICS === 1 ? 'at its one dynamic' : 'at pp, at mf, and at ff';
const text = `/**
${wrap(ABOUT, ' * ', ' * ')}
 *
 * It's the instrument's model - what's recorded of it - and not each note's measurements, which are computed from it
 * when the instrument is loaded (see lib/instruments/plucked.js's pluckedData):
 *
 * - "low", "high" - the lowest and the highest notes' numbers
 * - "floor" - a note's partials are those within it of the note's strongest (dB)
 * - "reference" - the level of the mf middle C's strongest partial (dB) - a note's samples are relative to it
 * - "knockOffsets" - each knock band's level, measured, of noise in the band whose RMS is 1 (dB)
 * - "knocks" - the pluck's noise ${dynamics}: its level ([dB at middle C, dB per semitone higher]), its "shape"
 *   (each third-octave band's level, from 50 Hz, relative to its 300-1000 Hz level), and its "decay" (dB per second)
 * - "shifts" - each note's level's change, from the lowest note (dB) - the notes' loudness, evened out
 * - "recorded" - the recorded notes ${dynamics}, in order: each note's number, its string's inharmonicity ("B" - a
 *   partial n is at n * f * sqrt(1 + B * n * n)), and its partials - for each partial, its number, its level at the
 *   note's start (dB), its first fade (dB per second), the knee (seconds) where its second fade (dB per second) starts.
 *   A partial that's in no note's measurements is left out.
 *
 * @type {Object}
 */
export const ${NAME}Data = {
    'low': ${model.low},
    'high': ${model.high},
    'floor': ${model.floor},
    'reference': ${model.reference},
    'knockOffsets': ${json(model.knockOffsets)},
    'knocks': [
${model.knocks.map((k) => `        ${json(k)}`).join(',\n')}
    ],
    'shifts': ${json(model.shifts)},
    'recorded': [
${model.recorded.map((notes) => `        [\n${notes.map((note) => `            ${json(note)}`).join(',\n')}\n        ]`).join(',\n')}
    ]
};
`;
console.log('reference', model.reference, 'bytes', spliceData(NAME, text), 'same', JSON.stringify(expand()) === want);
