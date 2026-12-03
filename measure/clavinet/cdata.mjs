// The clavinet's data - computed, not measured (no free clavinet is recorded): a Hohner D6's notes, in the measured
// plucked instruments' form (see lib/guitarData.js), written to lib/clavinetData.js.
//
// A key's tangent strikes its string and holds it against an anvil - the string is pushed up at its end, so it starts as
// a ramp from its new rest, each mode's displacement 1/n. Its two magnetic pickups, near the bridge, hear the string's
// velocity (n times its displacement) where they are (each mode's sin(n pi q) - q is the pickup's place, as a fraction of
// the string's length, larger for a shorter, higher string), both in phase; a harder strike is brighter (the tangent's
// contact is shorter - a low-pass of the strike's spectrum); and the pickups' coils resonate (a resonant low-pass). A
// partial fades faster as it's higher, and as its note is higher; each fades faster at first (the string's two
// polarizations). The knock is the electric guitar's pick's, quieter - the pickups hear the tangent's strike as a
// guitar's hear a pick.
import {writeFileSync} from 'node:fs';
import {electricGuitarData} from '../../lib/electricGuitarData.js';

const LOW = 29;
const HIGH = 88;
const dynamics = {'pp': 700, 'mf': 1400, 'ff': 3000};
const pickups = [[1, 1], [1.8, 0.8]];
const coil = {'frequency': 3000, 'q': 1.4};
const maxFrequency = 12000;
const floor = 50;
const r1 = (x) => Math.round(x * 10) / 10;
const db = (x) => 20 * Math.log10(x);

// The coil's resonant low-pass's magnitude
function coilGain(f) {
    const x = f / coil.frequency;
    return 1 / Math.sqrt((1 - x * x) ** 2 + (x / coil.q) ** 2);
}

// A note's partials' amplitudes at a dynamic's strike
function amplitudes(note, cutoff) {
    const f0 = 440 * 2 ** ((note - 69) / 12);
    const B = 2e-5 * 2 ** ((note - LOW) / 15);
    const q = 0.035 * 2 ** ((note - LOW) / 24);
    const out = [];
    for (let n = 1; n <= 60; n++) {
        const f = n * f0 * Math.sqrt(1 + B * n * n);
        if (f > maxFrequency) {
            break;
        }
        const comb = Math.abs(pickups.reduce((sum, [ratio, gain]) => sum + gain * Math.sin(n * Math.PI * q * ratio), 0));
        out.push([n, f, comb / Math.sqrt(1 + (f / cutoff) ** 2) * coilGain(f)]);
    }
    return {f0, B, 'partials': out};
}

// A partial's fades (dB per second) and its knee (seconds)
function fades(f0, f) {
    const rate = 7.5 * Math.sqrt(f0 / 44) + 0.008 * f;
    return [-1.6 * rate, 0.25, -rate];
}

// Each note - its partials at mf and ff (with their fades), and at pp (levels), as loud as each other at mf
const notes = [];
const power = (levels) => levels.reduce((sum, level) => sum + 10 ** (level / 10), 0);
for (let note = LOW; note <= HIGH; note++) {
    const {f0, B, partials} = amplitudes(note, dynamics.mf);
    const peak = Math.max(...partials.map(([, , a]) => a));
    const kept = partials.filter(([, , a]) => db(a / peak) > -floor).map(([n]) => n);
    const levels = (cutoff) => {
        const {partials: ps} = amplitudes(note, cutoff);
        return ps.filter(([n]) => kept.includes(n)).map(([n, f, a]) => [n, f, db(a)]);
    };
    const [pp, mf, ff] = ['pp', 'mf', 'ff'].map((name) => levels(dynamics[name]));
    const shift = -10 * Math.log10(power(mf.map(([, , l]) => l)));
    const full = (ps) => ps.flatMap(([n, f, l]) => {
        const [fade1, knee, fade2] = fades(f0, f);
        return [n, r1(l + shift), r1(fade1), knee, r1(fade2)];
    });
    notes.push([0, Number(B.toPrecision(3)), full(mf), full(ff), pp.flatMap(([n, , l]) => [n, r1(l + shift)])]);
}

// The reference - mf middle C's strongest partial
const middle = notes[60 - LOW][2];
let reference = -Infinity;
for (let ix = 1; ix < middle.length; ix += 5) {
    reference = Math.max(reference, middle[ix]);
}
reference = Math.round(reference);

// The knocks - the electric guitar's, 6 dB quieter relative to the reference
const knocks = electricGuitarData.knocks.map(({level: [level, slope], shape, decay}) => ({
    'level': [r1(level - electricGuitarData.reference + reference - 6), slope], shape, decay
}));

const lines = notes.map((note) => `        ${JSON.stringify(note)}`).join(',\n');
writeFileSync(new URL('../../lib/clavinetData.js', import.meta.url), `// Licensed under the MIT License
// https://github.com/craigahobbs/plunk/blob/main/LICENSE

/** @module lib/clavinetData */

/* eslint-disable max-len */


/**
 * The clavinet's data - computed, not measured (no free clavinet is recorded; see measure/clavinet/cdata.mjs), in the
 * measured plucked instruments' form (see [guitarData]{@link module:lib/guitarData.guitarData}), from which
 * lib/measured.js synthesizes its notes. A Hohner D6's key's tangent strikes its string and holds it - the string starts
 * as a ramp, each mode's displacement 1/n - and its two pickups, near the bridge, hear the string's velocity where they
 * are, through their coils' resonance; a harder strike is brighter. A partial fades faster as it's higher.
 *
 * - "notes" - each note's, from F1 (29) to E6 (88): its tuning ("cents" - zero), its string's inharmonicity ("B"), and its
 *   partials at mf and at ff - each partial's number, its level (dB), its first fade (dB per second), its knee (seconds),
 *   and its second fade - and its partials' levels at pp
 * - "knocks" - the tangent's strike at pp, mf, and ff - the electric guitar's pick's, quieter
 * - "knockOffsets" - the electric guitar's
 * - "reference" - the level of the mf middle C's strongest partial (dB)
 *
 * @type {Object}
 */
export const clavinetData = {
    'reference': ${reference},
    'knockOffsets': ${JSON.stringify(electricGuitarData.knockOffsets)},
    'knocks': [
${knocks.map((knock) => `        ${JSON.stringify(knock).replaceAll("\"", "'")}`).join(',\n')}
    ],
    'notes': [
${lines}
    ]
};
`);
console.log('notes', notes.length, 'reference', reference, 'partials at F1', notes[0][2].length / 5, 'at C4', middle.length / 5, 'at E6', notes.at(-1)[2].length / 5);
