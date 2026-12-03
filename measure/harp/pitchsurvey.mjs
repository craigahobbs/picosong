// Each converted recording's named note and its measured pitch (YIN), its length, and its peak
import {readdirSync} from 'node:fs';
import {SR, readWav} from './dsp.mjs';
import {f0Of} from '../winds/pitches.mjs';
for (const file of readdirSync('ref').filter((f) => f.endsWith('.wav')).sort()) {
    const named = Number(file.slice(0, 3));
    const x = readWav(`ref/${file}`);
    let peak = 0; for (const v of x) peak = Math.max(peak, Math.abs(v));
    const f0 = f0Of(x, Math.round(0.1 * SR), Math.min(x.length, Math.round(0.6 * SR)));
    const pitch = 69 + 12 * Math.log2(f0 / 440);
    console.log(file.padEnd(12), 'pitch', pitch.toFixed(2), 'diff', (pitch - named).toFixed(2), 'len', (x.length / SR).toFixed(1), 'peak', (20 * Math.log10(peak)).toFixed(0));
}
