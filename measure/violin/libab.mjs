// The recorded notes, each followed by the library's synthesized note - each pair at the same RMS
import {SR, noteName, writeWav} from './dsp.mjs';
import {runNotes} from './pitches.mjs';
import {measuredSamples} from '/Users/craighobbs/src/plunk/lib/measured.js';

const parts = [];
const rms = (x) => Math.sqrt(x.reduce((a, v) => a + v * v, 0) / x.length);
for (const arg of process.argv.slice(2)) {
    const [path, which, dyn] = arg.split(':');
    const {samples, notes} = runNotes(path);
    const pick = notes[Number(which)];
    const rec = samples.slice(pick.start, pick.end);
    const seconds = rec.length / SR;
    const syn = measuredSamples(process.env.INSTRUMENT ?? 'cello', pick.note, Number(dyn), SR, {seconds});
    // the synthesized note gets a quick release, as the synthesizer's envelope would
    const g = rms(rec.slice(Math.floor(rec.length * 0.3), Math.floor(rec.length * 0.8))) / rms(syn.slice(Math.floor(syn.length * 0.3), Math.floor(syn.length * 0.8)));
    console.log(noteName(pick.note), path.split('/').pop(), 'gain', g.toFixed(2));
    const recTail = samples.slice(pick.start, pick.end + SR / 2);
    parts.push(recTail, new Float32Array(SR / 3), syn.map((v) => v * g), new Float32Array(SR));
}
const all = new Float32Array(parts.reduce((a, b) => a + b.length, 0));
let at = 0;
for (const p of parts) { all.set(p, at); at += p.length; }
let peak = 0;
for (const v of all) { peak = Math.max(peak, Math.abs(v)); }
for (let ix = 0; ix < all.length; ix++) { all[ix] *= 0.8 / peak; }
writeWav(process.env.OUT ?? 'out-libab.wav', all);
console.log('seconds', (all.length / SR).toFixed(1));
