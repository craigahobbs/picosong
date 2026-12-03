// Analyze the sitar's note - a Freesound recording (CC0) of a sitar's main string, Ma, open (F3), with some of its
// sympathetic strings ringing - as the banjo's notes are (see ../banjo/analyze.mjs): its pitch, inharmonicity, partials'
// levels and fades -> raw.mf.json. usage: node analyze.mjs <the note's 44.1 kHz mono WAV>
import {SR, readWav} from '../banjo/dsp.mjs';
import {fitPitch, highPass, truePitch} from '../banjo/prep.mjs';
import {analyzeNote} from '../banjo/analyzePiano.mjs';
import {writeFileSync} from 'node:fs';

const NOTE = 53;
const samples = readWav(process.argv[2]);
const segment = highPass(samples);
const pitch = truePitch(segment, NOTE, Math.round(0.1 * SR));
const fixed = fitPitch(segment, pitch, Math.round(0.1 * SR));
const analysis = analyzeNote(segment, pitch, fixed);
const r1 = (x) => Math.round(x * 10) / 10;
const row = {
    'note': NOTE, 'dyn': 'mf', 'B': fixed.B, 'tuning': r1(100 * (pitch - NOTE)),
    'partials': analysis.partials.map((p) => [p.n, r1(p.level0), r1(p.slope1), Math.round(p.knee * 100) / 100, r1(p.slope2)])
};
writeFileSync('raw.mf.json', JSON.stringify([row]));
console.log('tuning', row.tuning, 'B', fixed.B.toExponential(2), 'partials', row.partials.length);
for (const p of row.partials.slice(0, 40)) { console.log(' ', p.join(' ')); }
