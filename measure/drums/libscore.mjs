// Score the library's drum hits against the recordings, and write a listening file
import {measuredDrums, measuredHitSamples} from '/Users/craighobbs/src/plunk/lib/measured.js';
import {distance, profile} from './ear.mjs';
import {original} from './synth.mjs';
import {readFileSync} from 'node:fs';
import {writeWav} from './dsp.mjs';
const measured = JSON.parse(readFileSync('measured.json', 'utf-8'));
const pairs = [];
for (const name of measuredDrums) {
    const row = [];
    for (const dynamic of [0, 1, 2]) {
        const t0 = performance.now();
        const synth = measuredHitSamples(name, dynamic, 44100);
        const ms = performance.now() - t0;
        const real = original(name, measured[name][dynamic].vl).slice(0, 4 * 44100);
        const padded = new Float32Array(4 * 44100); padded.set(synth.subarray(0, padded.length));
        row.push(`${distance(profile(padded), profile(real)).total.toFixed(1)} (${(synth.length / 44100).toFixed(1)}s ${ms.toFixed(0)}ms)`);
        if (dynamic === 2) pairs.push([real, synth]);
    }
    console.log(name.padEnd(11), row.join('  '));
}
const clip = Math.round(1.5 * 44100);
const all = new Float32Array(pairs.length * 2 * clip);
pairs.forEach(([real, synth], ix) => {
    let peak = 0; for (const v of real) peak = Math.max(peak, Math.abs(v));
    for (let i = 0; i < clip - 2000; i++) { all[2 * ix * clip + i] = (real[i] ?? 0) * 0.5 / peak; all[(2 * ix + 1) * clip + i] = (synth[i] ?? 0) * 0.5 / peak; }
});
writeWav('drums-ab.wav', all);
