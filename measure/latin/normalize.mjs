// The level shift of each hit (dB) - each sound's hits as loud as each other, and its medium hit's A-weighted energy over
// its first 0.3 seconds at -20 dB -> shifts.json (dlib.mjs applies them)
import {measuredHitSamples} from '/Users/craighobbs/src/plunk/lib/measured.js';
import {existsSync, readFileSync, writeFileSync} from 'node:fs';
import {spectrum} from '../drums/dsp.mjs';
const SR = 44100;
const aWeight = (f) => { const f2 = f * f; return (12194 ** 2 * f2 * f2) / ((f2 + 20.6 ** 2) * Math.sqrt((f2 + 107.7 ** 2) * (f2 + 737.9 ** 2)) * (f2 + 12194 ** 2)) * 1.2589; };
export function loudness(samples) {
    const size = 2048;
    let energy = 0;
    for (let start = 0; start < 0.3 * SR; start += size / 2) {
        const mag = spectrum(samples, start, size);
        for (let k = 1; k < mag.length; k++) { energy += mag[k] ** 2; }
    }
    return 10 * Math.log10(energy + 1e-20);
}
const old = existsSync('shifts.json') ? JSON.parse(readFileSync('shifts.json', 'utf-8')) : {};
const shifts = {};
for (const name of ['clap', 'cowbell', 'claves', 'woodblock', 'highConga', 'lowConga', 'highBongo', 'lowBongo', 'guiro', 'timbale']) {
    const levels = [0, 1, 2].map((dynamic) => loudness(measuredHitSamples(name, dynamic, SR)));
    const base = old[name] ?? [0, 0, 0];
    const target = levels[1] + (-20 - (levels[1] - 0)) ;
    shifts[name] = levels.map((level, ix) => Math.round((base[ix] + (levels[1] - level) + (-20 - levels[1]) + 0) * 10) / 10);
    console.log(name.padEnd(11), levels.map((l) => l.toFixed(1)).join(' '), '->', shifts[name].join(' '));
    void target;
}
writeFileSync('shifts.json', JSON.stringify(shifts));
