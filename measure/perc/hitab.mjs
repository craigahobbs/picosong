// Each recorded percussion hit, and then the library's synthesized hit, at the same level - four of each in a row
import {readFileSync} from 'node:fs';
import {writeWav} from '../drums/dsp.mjs';
import {measuredHitSamples} from '/Users/craighobbs/src/plunk/lib/measured.js';
import {PERCUSSION} from './run.mjs';
const SR = 44100;
const rms = (x) => Math.sqrt(x.reduce((a, v) => a + v * v, 0) / x.length);
const parts = [];
for (const [name, files] of Object.entries(PERCUSSION)) {
    for (const [dynamic, file] of files.entries()) {
        const bytes = readFileSync(`mono/${file}.f32`);
        const rec = new Float32Array(bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.length)).slice(0, 2 * SR);
        const syn = measuredHitSamples(name, dynamic, SR);
        const g = rms(rec.slice(0, Math.round(0.3 * SR))) / rms(syn.slice(0, Math.round(0.3 * SR)));
        const gap = name === 'triangle' ? 1.2 : 0.35;
        for (const x of [rec, syn.map((v) => v * g)]) {
            for (let k = 0; k < 4; k++) { parts.push(x.slice(0, Math.round(gap * SR)), new Float32Array(Math.max(0, Math.round(gap * SR) - x.length))); }
            parts.push(new Float32Array(SR / 2));
        }
        parts.push(new Float32Array(SR / 2));
    }
}
const all = new Float32Array(parts.reduce((a, b) => a + b.length, 0));
let at = 0;
for (const p of parts) { all.set(p, at); at += p.length; }
let peak = 0;
for (const v of all) { peak = Math.max(peak, Math.abs(v)); }
writeWav(process.argv[2], all.map((v) => v * 0.8 / peak));
console.log('seconds', (all.length / SR).toFixed(1));
