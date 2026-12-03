// Recorded harmonica notes, each followed by the library's synthesized note at the same RMS
import {readFileSync} from 'node:fs';
import {SR, noteName, readWav, writeWav} from './dsp.mjs';
import {measuredSamples} from '/Users/craighobbs/src/plunk/lib/measured.js';

const notes = JSON.parse(readFileSync('notes.json', 'utf8'));
const rms = (x) => Math.sqrt(x.reduce((a, v) => a + v * v, 0) / x.length);
const parts = [];
for (const arg of process.argv.slice(2)) {
    const [harp, articulation, note, dynamic] = arg.split(':');
    const n = notes.find((x) => x.harp === harp && x.kind === 'Sustains' && x.articulation === articulation && x.note === Number(note));
    const samples = readWav(`ref/${n.name}.wav`);
    const rec = samples.slice(n.start, n.end);
    const syn = measuredSamples('harmonica', n.note, Number(dynamic), SR, {'seconds': rec.length / SR});
    const g = rms(rec.slice(rec.length >> 2, (rec.length * 3) >> 2)) / rms(syn.slice(syn.length >> 2, (syn.length * 3) >> 2));
    console.log(noteName(n.note), harp, articulation, 'gain', g.toFixed(2));
    parts.push(samples.slice(n.start, Math.min(samples.length, n.end + SR / 3)), new Float32Array(SR / 3), syn.map((v) => v * g), new Float32Array(SR));
}
const all = new Float32Array(parts.reduce((a, b) => a + b.length, 0));
let at = 0;
for (const p of parts) { all.set(p, at); at += p.length; }
let peak = 0;
for (const v of all) { peak = Math.max(peak, Math.abs(v)); }
for (let ix = 0; ix < all.length; ix++) { all[ix] *= 0.8 / peak; }
writeWav(process.env.OUT, all);
console.log('seconds', (all.length / SR).toFixed(1));
