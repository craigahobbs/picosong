// An A/B listening file - the first seconds of the old render, a pause, and the new render's
import {readFileSync, writeFileSync} from 'node:fs';
import {encodeWav} from '/Users/craighobbs/src/plunk/lib/wav.js';
const read = (file) => {
    const b = readFileSync(file);
    const n = (b.length - 44) / 4;
    const ch = [new Float32Array(n), new Float32Array(n)];
    for (let i = 0; i < n; i++) { ch[0][i] = b.readInt16LE(44 + 4 * i) / 32768; ch[1][i] = b.readInt16LE(46 + 4 * i) / 32768; }
    return ch;
};
const [name, seconds, from = 0] = [process.argv[2], Number(process.argv[3]), Number(process.argv[4] ?? 0)];
const [a, b] = [read(`guitar-old-${name}.wav`), read(`guitar-new-${name}.wav`)];
const len = seconds * 44100;
const out = [0, 1].map((c) => { const o = new Float32Array(2 * len + 44100); const at = Math.round(from * 44100); o.set(a[c].subarray(at, at + len), 0); o.set(b[c].subarray(at, at + len), len + 44100); return o; });
writeFileSync(`ab-${name}.wav`, Buffer.from(encodeWav(out, 44100)));
