// Analyze every note of every run - its pitch, its inharmonicity, its partials' levels and fades, and its pluck's noise
// (the knock's measurement) -> raw.json
import {SR, findOnset, readWav} from '../../dsp.mjs';
import {findOnsetNotes} from '../onsets.mjs';
import {runOf} from './notes.mjs';
import {fitPitch, highPass, truePitch} from './prep.mjs';
import {readdirSync, writeFileSync} from 'node:fs';
import {analyzeNote} from './analyzePiano.mjs';
import {measureKnock} from './knock.mjs';

const rows = [];
for (const file of readdirSync('ref').filter((name) => name.endsWith('.wav')).sort()) {
    const run = runOf(file);
    const samples = readWav(`ref/${file}`);
    const {found} = findOnsetNotes(samples, run.notes);
    for (const [ix, {note, start}] of found.entries()) {
        const from = Math.max(0, start - Math.round(0.05 * SR));
        const to = Math.min(found[ix + 1]?.start ?? samples.length, from + Math.round(12 * SR));
        const segment = highPass(samples.subarray(from, to));
        const pitch = truePitch(segment, note, Math.round(0.1 * SR));
        const fixed = fitPitch(segment, pitch, Math.round(0.1 * SR));
        const analysis = analyzeNote(segment, pitch, fixed);
        if (!analysis.partials.length) { console.log('skip', file, note); continue; }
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
            note, 'dyn': run.dynamic, 'string': run.string, 'fret': note - run.open, 'seconds': (to - from) / SR, file, from, to,
            'cents': 0, 'B': fixed.B, 'tuning': r1(100 * (pitch - note)),
            'partials': analysis.partials.map((p) => [p.n, r1(p.level0), r1(p.slope1), Math.round(p.knee * 100) / 100, r1(p.slope2)]),
            'knock': decay !== null ? {'bands': frames[1].bands, decay} : null
        });
    }
    console.log(file, `${found.length}/${run.notes.length}`);
}
writeFileSync('raw.json', JSON.stringify(rows));
console.log('rows', rows.length);
