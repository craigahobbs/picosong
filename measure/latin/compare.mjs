// Each sound's recorded hit against its synthesized hit - brightness (centroid over 50 ms), and the times to fall 20 and 40 dB
import {readFileSync} from 'node:fs';
import {measuredHitSamples} from '/Users/craighobbs/src/plunk/lib/measured.js';
import {spectrum} from '../drums/dsp.mjs';
import {PERCUSSION} from './run.mjs';
const SR = 44100;
const env = (x) => { const w = Math.round(0.005 * SR); const e = []; for (let s = 0; s + w < x.length; s += w) { let p = 0; for (let i = s; i < s + w; i++) p += x[i] * x[i]; e.push(10 * Math.log10(p / w + 1e-20)); } return e; };
const stats = (x) => {
    const e = env(x); const top = Math.max(...e); const it = e.indexOf(top);
    const fall = (d) => { const k = e.findIndex((v, i) => i > it && v < top - d); return k < 0 ? NaN : (k - it) * 5; };
    const mag = spectrum(x, it * Math.round(0.005 * SR), 2048); let n = 0, d = 0; for (let k = 1; k < mag.length; k++) { n += k * SR / 2048 * mag[k] ** 2; d += mag[k] ** 2; }
    return `c${(n / d).toFixed(0).padStart(5)} -20@${String(fall(20)).padStart(4)}ms -40@${String(fall(40)).padStart(4)}ms`;
};
for (const [name, files] of Object.entries(PERCUSSION)) {
    for (const [dynamic, file] of files.entries()) {
        const b = readFileSync(`mono/${file}.f32`); const rec = new Float32Array(b.buffer.slice(b.byteOffset, b.byteOffset + b.length));
        console.log(name.padEnd(10), dynamic, 'rec', stats(rec), ' syn', stats(measuredHitSamples(name, dynamic, SR)));
    }
}
