// Each recorded take against its synthesized note - brightness (centroid over 50 ms), and the times to fall 20 and 40 dB
import {readFileSync} from 'node:fs';
import {measuredSamples} from '/Users/craighobbs/src/plunk/lib/measured.js';
import {spectrum} from '../drums/dsp.mjs';
import {readMono} from '../perc/survey.mjs';
const SR = 44100;
const measured = JSON.parse(readFileSync('measured.json', 'utf-8'));
const env = (x) => { const w = Math.round(0.01 * SR); const e = []; for (let s = 0; s + w < x.length; s += w) { let p = 0; for (let i = s; i < s + w; i++) p += x[i] * x[i]; e.push(10 * Math.log10(p / w + 1e-20)); } return e; };
const stats = (x) => {
    const e = env(x); const top = Math.max(...e); const it = e.indexOf(top);
    const fall = (d) => { const k = e.findIndex((v, i) => i > it && v < top - d); return k < 0 ? '  >' : String((k - it) * 10); };
    const mag = spectrum(x, it * Math.round(0.01 * SR), 2048); let n = 0, d = 0; for (let k = 1; k < mag.length; k++) { n += k * SR / 2048 * mag[k] ** 2; d += mag[k] ** 2; }
    return `c${(n / d).toFixed(0).padStart(5)} -20@${fall(20).padStart(5)} -40@${fall(40).padStart(5)}`;
};
for (const name of process.argv.slice(2)) {
    for (const {file, note, dynamic} of measured[name]) {
        const rec = readMono(`${name}/dl/${file}`).slice(0, 8 * SR);
        console.log(name.padEnd(10), String(note).padStart(3), dynamic, 'rec', stats(rec), ' syn', stats(measuredSamples(name, note, dynamic, SR)));
    }
}
