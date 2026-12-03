// Score the library's piano (lib/piano.js) against the recordings with the ear model
import {SR, findOnset, readWav} from './dsp.mjs';
import {distance, profile} from './ear.mjs';
import {pianoSamples} from '/Users/craighobbs/src/plunk/lib/piano.js';
import {readdirSync} from 'node:fs';
const NAMES = {'C': 0, 'Db': 1, 'D': 2, 'Eb': 3, 'E': 4, 'F': 5, 'Gb': 6, 'G': 7, 'Ab': 8, 'A': 9, 'Bb': 10, 'B': 11};
const results = {'pp': [], 'mf': [], 'ff': []};
let ms = 0, count = 0;
for (const file of readdirSync('ref').filter((f) => f.endsWith('.wav'))) {
    const [, dyn, name] = file.match(/^Piano\.(\w+)\.(\w+)\.wav$/);
    const [, pitch, octave] = name.match(/^([A-G]b?)(\d)$/);
    const note = 12 * (Number(octave) + 1) + NAMES[pitch];
    if (note < 23) continue;
    const s = readWav(`ref/${file}`);
    const o = findOnset(s);
    const orig = s.slice(o, o + 5 * SR);
    const start = performance.now();
    const synth = pianoSamples(note, ['pp', 'mf', 'ff'].indexOf(dyn), SR);
    ms += performance.now() - start; count++;
    const full = new Float32Array(5 * SR); full.set(synth.subarray(0, full.length));
    results[dyn].push([note, distance(profile(full), profile(orig))]);
}
for (const [dyn, rows] of Object.entries(results)) {
    rows.sort((a, b) => a[0] - b[0]);
    const mean = (f) => (rows.reduce((s, r) => s + f(r[1]), 0) / rows.length).toFixed(1);
    console.log(dyn, 'n', rows.length, 'mean', mean((d) => d.total), 'moments', [0, 1, 2, 3, 4, 5, 6].map((m) => mean((d) => d.perMoment[m])).join(' '));
    console.log('   worst', [...rows].sort((a, b) => b[1].total - a[1].total).slice(0, 6).map(([n, d]) => `${n}:${d.total.toFixed(1)}`).join(' '));
}
console.log('mean synthesis', (ms / count).toFixed(1), 'ms per note');
