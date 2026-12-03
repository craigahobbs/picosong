// The RMS level of each WAV file (16-bit)
import {readFileSync} from 'node:fs';
for (const f of process.argv.slice(2)) {
    const b = readFileSync(f); const n = (b.length - 44) / 2; let p = 0;
    for (let i = 0; i < n; i++) { const v = b.readInt16LE(44 + 2 * i) / 32768; p += v * v; }
    console.log(f.split('/').at(-1).padEnd(44), 'rms', (10 * Math.log10(p / n)).toFixed(1));
}
