// The vibraphone solo's noise in a render - each 0.19 s window's noise share (third-octave bands' medians, above about
// 280 Hz), and its level, over a stretch of seconds. node solo.mjs file.wav from to
import {readFileSync} from 'node:fs';
const [file, from, to] = [process.argv[2], Number(process.argv[3]), Number(process.argv[4])];
const b = readFileSync(file), n = (b.length - 44) / 4, x = new Float32Array(n);
for (let i = 0; i < n; i++) x[i] = (b.readInt16LE(44 + 4 * i) + b.readInt16LE(46 + 4 * i)) / 65536;
const SR = 44100, SIZE = 8192;
function power(start) {
    const re = new Float64Array(SIZE), im = new Float64Array(SIZE);
    for (let k = 0; k < SIZE; k++) re[k] = x[start + k] * (0.5 - 0.5 * Math.cos(2 * Math.PI * k / SIZE));
    for (let i = 1, j = 0; i < SIZE; i++) { let bit = SIZE >> 1; for (; j & bit; bit >>= 1) j ^= bit; j ^= bit; if (i < j) { [re[i], re[j]] = [re[j], re[i]]; } }
    for (let len = 2; len <= SIZE; len <<= 1) { const a = -2 * Math.PI / len, wr = Math.cos(a), wi = Math.sin(a);
        for (let i = 0; i < SIZE; i += len) { let cr = 1, ci = 0; for (let j = 0; j < len / 2; j++) { const ur = re[i + j], ui = im[i + j], vr = re[i + j + len / 2] * cr - im[i + j + len / 2] * ci, vi = re[i + j + len / 2] * ci + im[i + j + len / 2] * cr; re[i + j] = ur + vr; im[i + j] = ui + vi; re[i + j + len / 2] = ur - vr; im[i + j + len / 2] = ui - vi; const t = cr * wr - ci * wi; ci = cr * wi + ci * wr; cr = t; } } }
    return Array.from({'length': SIZE / 2}, (u, k) => re[k] ** 2 + im[k] ** 2);
}
const shares = [], levels = [], floors = [];
for (let t = from; t + SIZE / SR < to; t += 0.1) {
    const p = power(Math.round(t * SR)); let total = 0, noise = 0;
    for (let k = 1; k < p.length; k++) total += p[k];
    for (let band = 0; ; band++) { const c = 100 * 2 ** (band / 3); if (c > 16000) break; const lo = Math.ceil(c * 2 ** (-1 / 6) * SIZE / SR), hi = Math.floor(c * 2 ** (1 / 6) * SIZE / SR); if (hi - lo + 1 < 12) continue; const bins = p.slice(lo, hi + 1).sort((u, v) => u - v); noise += bins[Math.floor(bins.length / 2)] / Math.LN2 * bins.length; }
    // the floor between the tones from 250 Hz to 2 kHz - the bins' 10th percentile, relative to their mean
    const mid = p.slice(Math.ceil(250 * SIZE / SR), Math.floor(2000 * SIZE / SR)).sort((u, v) => u - v);
    floors.push(10 * Math.log10(mid[Math.floor(0.1 * mid.length)] / (mid.reduce((s, v) => s + v, 0) / mid.length)));
    shares.push(10 * Math.log10(noise / total)); levels.push(10 * Math.log10(total));
}
const mean = (a) => a.reduce((s, v) => s + v, 0) / a.length;
console.log(file.split('/').pop().padEnd(44), 'noise share mean', mean(shares).toFixed(1), 'dB, worst', Math.max(...shares).toFixed(1), 'dB; floor between tones', mean(floors).toFixed(1), 'dB; level', mean(levels).toFixed(1));
