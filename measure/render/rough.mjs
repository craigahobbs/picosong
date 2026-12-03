// Roughness by second - how much a render's loudness flutters at 20-150 Hz (its 2 ms envelope's modulation, dB of its
// mean) - for the worst seconds
import {readFileSync} from 'node:fs';
import {spectrum} from '../drums/dsp.mjs';
const b = readFileSync(process.argv[2]);
const n = (b.length - 44) / 4;
const x = new Float32Array(n);
for (let i = 0; i < n; i++) { x[i] = (b.readInt16LE(44 + 4 * i) + b.readInt16LE(46 + 4 * i)) / 65536; }
const hop = 88; // 500 Hz envelope
const env = [];
for (let s = 0; s + hop < n; s += hop) { let p = 0; for (let i = s; i < s + hop; i++) { p += x[i] * x[i]; } env.push(Math.sqrt(p / hop)); }
const rows = [];
for (let sec = 0; sec + 1 < n / 44100; sec++) {
    const e = Float32Array.from(env.slice(sec * 500, sec * 500 + 512));
    const mean = e.reduce((a, v) => a + v, 0) / e.length;
    if (mean < 0.005) { continue; }
    for (let i = 0; i < e.length; i++) { e[i] -= mean; }
    const mag = spectrum(e, 0, 512);
    let rough = 0;
    for (let k = 1; k < mag.length; k++) { const f = k * 500 / 512; if (f >= 20 && f <= 150) { rough += mag[k] ** 2; } }
    rows.push([sec, 10 * Math.log10(rough + 1e-20) - 20 * Math.log10(mean)]);
}
rows.sort((a, c) => c[1] - a[1]);
const median = rows.map((r) => r[1]).sort((a, c) => a - c)[rows.length >> 1];
console.log('median', median.toFixed(1), '| worst', rows.slice(0, Number(process.argv[3] ?? 12)).map(([s, r]) => `${s}s:${(r - median).toFixed(1)}`).join(' '));
