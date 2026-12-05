// The construction experiments: each a one-change instrument file (instruments/experiments/*.json - the change, and
// what it's expected to do, written before it was run, and what was found - each result against its expectation,
// explained), its notes against the instrument's, in hearing's units (the
// largest attribute's change, audibility.mjs), and each expected quantity's change - and whether it went the expected way.
//
// usage: node experiments.mjs [name ...]  -> experiments.md

import {fretObstacles, renderNote} from '../../lib/instruments/stringModel.js';
import {instrumentPath, readInstrument} from './instrument.mjs';
import {noteDistance, readThresholds} from './audibility.mjs';
import {readFileSync, readdirSync, writeFileSync} from 'node:fs';
import {describe} from './describe.mjs';
import {fft} from '../dsp.mjs';

const HERE = new URL('.', import.meta.url).pathname;
const NOTES = [[5, 0], [5, 5], [2, 0], [0, 0], [0, 7]];
const DYNAMICS = ['mf', 'ff'];
const NAMES = ['E4', 'B3', 'G3', 'D3', 'A2', 'E2'];
const thr = readThresholds();
const base = readInstrument(instrumentPath('strat'));

// The spectral centroid over the first half second (Hz - the energy's mean frequency)
function brightness(samples) {
    const span = samples.slice(0, 22050), size = 32768;
    const re = new Float64Array(size), im = new Float64Array(size);
    re.set(span);
    fft(re, im);
    let num = 0, den = 0;
    for (let k = 1; k < size / 2; k++) {
        const power = re[k] ** 2 + im[k] ** 2;
        num += power * k * 44100 / size;
        den += power;
    }
    return num / den;
}

function measure(inst, ix, fret, dynamic) {
    const note = renderNote(inst, ix, fret, dynamic, {'seconds': 2.6});
    const d = describe(note.samples, note.modes);
    return {d, 'quantities': {
        'brightness': brightness(note.samples),
        'level': d.level,
        'inharmonicity': d.B,
        'glide': Math.max(...d.glide.map(Math.abs)),
        'contacts': note.contacts ? note.contacts.reduce((sum, count) => sum + count, 0) : 0
    }};
}
const UNITS = {'brightness': 'Hz', 'level': 'dB', 'inharmonicity': '', 'glide': 'cents', 'contacts': ''};

const wanted = process.argv.slice(2);
const files = readdirSync(`${HERE}instruments/experiments`).filter((file) => file.endsWith('.json')).sort();
const lines = ['# Construction experiments', '',
    `Each changes one thing of the instrument (instruments/experiments/), its expected direction written first; its notes (${NOTES.map(([ix, fret]) => `${NAMES[ix]} fret ${fret}`).join(', ')}; ${DYNAMICS.join(', ')}) against the instrument's.`, ''];
const baseline = new Map();
for (const [ix, fret] of NOTES) { for (const dynamic of DYNAMICS) { baseline.set(`${ix} ${fret} ${dynamic}`, measure(base, ix, fret, dynamic)); } }
for (const file of files) {
    const ex = JSON.parse(readFileSync(`${HERE}instruments/experiments/${file}`, 'utf8'));
    if (wanted.length && !wanted.includes(ex.name)) { continue; }
    const variant = base.with({'overrides': ex.overrides});
    let worst = {'units': 0};
    const changes = Object.fromEntries(ex.expected.map((e) => [e.quantity, []]));
    for (const [ix, fret] of NOTES) {
        for (const dynamic of DYNAMICS) {
            const a = baseline.get(`${ix} ${fret} ${dynamic}`), b = measure(variant, ix, fret, dynamic);
            const dist = noteDistance(a.d, b.d, thr);
            for (const [attribute, units] of Object.entries(dist)) {
                if (typeof units === 'number' && units > worst.units) { worst = {units, attribute, 'note': `${NAMES[ix]} fret ${fret} ${dynamic}`}; }
            }
            for (const e of ex.expected) {
                const [x, y] = [a.quantities[e.quantity], b.quantities[e.quantity]];
                changes[e.quantity].push({'note': `${NAMES[ix]} ${fret} ${dynamic}`, 'from': x, 'to': y, 'change': e.quantity === 'level' ? y - x : (y - x) / Math.abs(x || 1)});
            }
        }
    }
    lines.push(`## ${ex.name} - ${ex.change}`, '', `Audible: the largest change ${worst.units.toFixed(1)} thresholds (${worst.attribute}, ${worst.note}).`, '');
    lines.push('| expected | why | went that way | the notes (before -> after) |', '|---|---|---|---|');
    for (const e of ex.expected) {
        const list = changes[e.quantity];
        const sign = (c) => (Math.abs(c.change) < 1e-9 ? 0 : Math.sign(c.change));
        // Unchanged: within its threshold (a level's, 1 dB; another's, 1%)
        const within = (c) => Math.abs(c.change) < (e.quantity === 'level' ? thr.level.value : 0.01);
        const want = e.direction === 'up' ? 1 : -1;
        const agree = list.filter((c) => (e.direction === 'unchanged' ? within(c) : sign(c) === want)).length;
        const flat = e.direction === 'unchanged' ? 0 : list.filter((c) => sign(c) === 0).length;
        const fmt = (v) => (e.quantity === 'inharmonicity' ? v.toExponential(2) : e.quantity === 'contacts' ? String(v) : v.toFixed(1));
        lines.push(`| ${e.quantity} ${e.direction} | ${e.why} | ${agree} of ${list.length}${flat ? ` (${flat} unchanged)` : ''} | ${list.map((c) => `${c.note}: ${fmt(c.from)} -> ${fmt(c.to)}${UNITS[e.quantity] ? ` ${UNITS[e.quantity]}` : ''}`).join('; ')} |`);
    }
    lines.push('');
    // What was learned of it, after it was run - each change against its expectation, explained
    if (ex.found) { lines.push(`Found: ${ex.found}`, ''); }
    console.log(lines.slice(-ex.expected.length - 8).join('\n'));
}
if (!wanted.length) { writeFileSync(`${HERE}experiments.md`, lines.join('\n') + '\n'); }
