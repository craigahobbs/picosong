// The level shift of each hit (dB) - each sound's hits as loud as each other, their energy over their first 0.3 seconds at
// -20 dB -> <folder>/shifts.json (latin/dlib.js applies them). The hits are the library's, with the shifts they have, so
// write the drums' data (latin/dlib.js) before this, and again after.
// usage: node hitNormalize.js drums|perc|latin
import {SR, spectrum} from './dsp.js';
import {existsSync, readFileSync, writeFileSync} from 'node:fs';
import {runScript, scriptContext} from './script.js';
import {measuredHitSamples} from './lib.js';


// A hit's energy over its first 0.3 seconds (dB)
export function hitLevel(samples) {
    const size = 2048;
    let energy = 0;
    for (let start = 0; start < 0.3 * SR; start += size / 2) {
        for (const magnitude of spectrum(samples, start, size).slice(1)) { energy += magnitude ** 2; }
    }
    return 10 * Math.log10(energy + 1e-20);
}

export function main([folder], context) {
    const {root, log} = scriptContext(context);
    const path = `${root}/${folder}/shifts.json`;
    const shifts = existsSync(path) ? JSON.parse(readFileSync(path, 'utf-8')) : {};
    for (const name of Object.keys(JSON.parse(readFileSync(`${root}/${folder}/measured.json`, 'utf-8')))) {
        const levels = [0, 1, 2].map((dynamic) => hitLevel(measuredHitSamples(name, dynamic, SR)));
        const previous = shifts[name] ?? [0, 0, 0];
        shifts[name] = levels.map((level, ix) => Math.round((previous[ix] - 20 - level) * 10) / 10);
        log(name.padEnd(11), levels.map((level) => level.toFixed(1)).join(' '), '->', shifts[name].join(' '));
    }
    writeFileSync(path, JSON.stringify(shifts));
}
runScript(import.meta, main);
