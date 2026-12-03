// Analyze every recorded note - its pitch, its inharmonicity, its partials' levels and fades, and its pluck's noise (the
// knock's measurement) -> raw.json. The files' names are an octave high ("a2" is A1).
import {SR, findOnset, readWav} from '../dsp.mjs';
import {fitPitch, highPass, truePitch} from './prep.mjs';
import {readdirSync, writeFileSync} from 'node:fs';
import {analyzeNote} from './analyzePiano.mjs';
import {measureKnock} from './knock.mjs';

const NAMES = {'c': 0, 'db': 1, 'd': 2, 'eb': 3, 'e': 4, 'f': 5, 'gb': 6, 'g': 7, 'ab': 8, 'a': 9, 'bb': 10, 'b': 11};
const rows = [];
for (const file of readdirSync('ref').filter((name) => name.endsWith('.wav')).sort()) {
    const [, name, octave, dyn] = file.match(/^twang_([a-g]b?)(\d)_(pp|p|mf|f|ff)_/);
    const note = 12 * Number(octave) + NAMES[name];
    const samples = readWav(`ref/${file}`);
    const segment = highPass(samples);
    const pitch = truePitch(segment, note, Math.round(0.1 * SR));
    const fixed = fitPitch(segment, pitch, Math.round(0.1 * SR));
    const analysis = analyzeNote(segment, pitch, fixed);
    if (!analysis.partials.length) { console.log('skip', file); continue; }
    const frameSize = Math.min(4096, Math.max(1024, 2 ** Math.ceil(Math.log2(8 * SR / fixed.f0))));
    const frames = measureKnock(segment, analysis, findOnset(segment), frameSize, 256, 0.2);
    const mid = (frame) => {
        const values = [8, 9, 10, 11, 12].map((k) => frame.bands[k]).filter((x) => x !== null);
        return values.length ? values.reduce((a, b) => a + b) / values.length : null;
    };
    const later = frames.reduce((best, f) => (Math.abs(f.time - 0.1) < Math.abs(best.time - 0.1) ? f : best));
    const [l0, l1] = [mid(frames[1]), mid(later)];
    const decay = l0 !== null && l1 !== null ? (l1 - l0) / (later.time - frames[1].time) : null;
    const r1 = (x) => Math.round(x * 10) / 10;
    rows.push({
        note, dyn, 'string': 'any', 'fret': 0, 'seconds': samples.length / SR, file, 'from': 0, 'to': samples.length,
        'cents': 0, 'B': fixed.B, 'tuning': r1(100 * (pitch - note)),
        'partials': analysis.partials.map((p) => [p.n, r1(p.level0), r1(p.slope1), Math.round(p.knee * 100) / 100, r1(p.slope2)]),
        'knock': decay !== null ? {'bands': frames[1].bands, decay} : null
    });
    const p = analysis.partials;
    console.log(file.padEnd(16), 'note', note, 'tuning', r1(100 * (pitch - note)), 'B', fixed.B.toExponential(1), 'partials', p.length,
        'levels', p.slice(0, 8).map((q) => `${q.n}:${Math.round(q.level0)}/${Math.round(q.slope1)}`).join(' '));
}
writeFileSync('raw.json', JSON.stringify(rows));
console.log('rows', rows.length);
