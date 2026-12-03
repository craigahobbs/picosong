// Each recording's named note, and its spectrum's strongest peaks after the hit (as fractional MIDI notes, with dB)
// usage: node survey.mjs <instrument dir>
import {readdirSync} from 'node:fs';
import {readMono} from '../perc/survey.mjs';
import {spectrum} from '../drums/dsp.mjs';
const SR = 44100;
const PC = {'C': 0, 'C#': 1, 'D': 2, 'D#': 3, 'E': 4, 'F': 5, 'F#': 6, 'G': 7, 'G#': 8, 'A': 9, 'A#': 10, 'B': 11};
export const named = (file) => { const m = file.match(/_([A-G]#?)(\d)_/); return m ? 12 * (Number(m[2]) + 1) + PC[m[1]] : null; };
if (process.argv[1] === new URL(import.meta.url).pathname) {
const dir = process.argv[2];
for (const file of readdirSync(`${dir}/dl`).filter((f) => f.endsWith('.wav')).sort()) {
    const x = readMono(`${dir}/dl/${file}`);
    let peak = 0, at = 0;
    for (let i = 0; i < x.length; i++) { if (Math.abs(x[i]) > peak) { peak = Math.abs(x[i]); at = i; } }
    const size = 32768;
    const mag = spectrum(x, at + Math.round(0.05 * SR), size);
    const binHz = SR / size;
    const peaks = [];
    for (let k = 3; k < mag.length - 3; k++) {
        if (k * binHz < 30) { continue; }
        if (mag[k] > mag[k - 1] && mag[k] >= mag[k + 1] && mag[k] > mag[k - 2] && mag[k] > mag[k + 2]) {
            const a = Math.log(mag[k - 1]), b = Math.log(mag[k]), c = Math.log(mag[k + 1]);
            const f = (k + 0.5 * (a - c) / (a - 2 * b + c)) * binHz;
            peaks.push([69 + 12 * Math.log2(f / 440), 20 * Math.log10(mag[k])]);
        }
    }
    peaks.sort((p, q) => q[1] - p[1]);
    const top = peaks.slice(0, 5).map(([n, l]) => `${n.toFixed(2)}/${l.toFixed(0)}`).join(' ');
    console.log(file.padEnd(42), 'named', String(named(file)).padStart(3), 'len', (x.length / SR).toFixed(1).padStart(5), 'peaks', top);
}
}
