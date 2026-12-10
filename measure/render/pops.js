// Find clicks - samples whose second difference stands far above its neighborhood's
import {readFileSync} from 'node:fs';
const b = readFileSync(process.argv[2]);
const channels = b.readUInt16LE(22);
const n = (b.length - 44) / 2 / channels;
const x = new Float32Array(n);
for (let i = 0; i < n; i++) { x[i] = b.readInt16LE(44 + 2 * channels * i) / 32768; }
const d = new Float32Array(n);
for (let i = 2; i < n; i++) { d[i] = x[i] - 2 * x[i - 1] + x[i - 2]; }
const half = 441;
const sq = new Float64Array(n + 1);
for (let i = 0; i < n; i++) { sq[i + 1] = sq[i] + d[i] * d[i]; }
const pops = [];
for (let i = half; i < n - half; i++) {
    const a = Math.abs(d[i]);
    if (a < 0.02) { continue; }
    const local = Math.sqrt((sq[i + half] - sq[i - half] - a * a) / (2 * half));
    const ratio = a / Math.max(local, 1e-6);
    if (ratio > Number(process.argv[3] ?? 8)) {
        if (pops.length && i - pops.at(-1).i < 2205) { if (ratio > pops.at(-1).ratio) { pops[pops.length - 1] = {i, ratio, a}; } continue; }
        pops.push({i, ratio, a});
    }
}
console.log(pops.length, 'pops');
console.log(pops.slice(0, 40).map((p) => `${(p.i / 44100).toFixed(3)}s x${p.ratio.toFixed(0)} ${p.a.toFixed(3)}`).join('\n'));
