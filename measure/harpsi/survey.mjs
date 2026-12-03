// Each sample's pitch (YIN), its length, and its level at its end (dB of its peak's 50 ms)
import {readdirSync} from 'node:fs';
import {SR, readWav} from '../dsp.mjs';
import {f0Of} from '../winds/pitches.mjs';
const NAMES = {'C': 0, 'Cs': 1, 'D': 2, 'Ds': 3, 'E': 4, 'F': 5, 'Fs': 6, 'G': 7, 'Gs': 8, 'A': 9, 'As': 10, 'B': 11};
const db = (x) => 20 * Math.log10(x + 1e-12);
for (const file of readdirSync('ref').sort()) {
    const x = readWav(`ref/${file}`);
    const rms = (s, n) => { let p = 0; for (let i = s; i < s + n && i < x.length; i++) p += x[i] * x[i]; return Math.sqrt(p / n); };
    let peak = 0; for (let s = 0; s + 2205 < x.length; s += 512) peak = Math.max(peak, rms(s, 2205));
    const end = rms(x.length - 2205, 2205);
    const f0 = f0Of(x, Math.round(0.08 * SR), Math.min(x.length, Math.round(0.5 * SR)));
    const exact = 69 + 12 * Math.log2(f0 / 440);
    const [, name, oct] = file.match(/^([A-G]s?)(\d)/);
    console.log(file.padEnd(14), 'named', 12 * (Number(oct) + 1) + NAMES[name], 'pitch', exact.toFixed(2), 'len', (x.length / SR).toFixed(2), 'end', (db(end) - db(peak)).toFixed(0), 'dB');
}
