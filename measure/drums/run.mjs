import {SOUNDS} from './mix.mjs';
import {analyzeHit, readMix} from './analyze.mjs';
import {readdirSync, writeFileSync} from 'node:fs';
const files = readdirSync('mix').filter((f) => f.endsWith('.f32'));
const result = {};
for (const name of Object.keys(SOUNDS)) {
    const layers = files.filter((f) => f.startsWith(name + '.')).map((f) => Number(f.split('.')[1])).sort((a, b) => a - b);
    const n = layers.length;
    const chosen = [layers[Math.round(0.2 * (n - 1))], layers[Math.round(0.6 * (n - 1))], layers[n - 1]];
    result[name] = chosen.map((vl) => ({vl, ...analyzeHit(readMix(name, vl), {'subtract': process.env.SUBTRACT === '1'})}));
    const r = result[name][1];
    console.log(name.padEnd(11), 'layers', chosen.join(','), 'tones', r.tones.map(([f, l, s1, k, s2]) => `${f.toFixed(0)}Hz ${l.toFixed(0)}dB ${s1.toFixed(0)}/${k.toFixed(2)}/${s2.toFixed(0)}`).slice(0, 4).join(', '));
}
writeFileSync('measured.json', JSON.stringify(result));
