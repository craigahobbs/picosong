// Each recorded take against its synthesized note - brightness (centroid over 50 ms), and the times (ms) to fall 20 and 40 dB
// usage: node compare.js <instrument> ...
import {centroid, frameLevels} from '../hitSurvey.js';
import {runScript, scriptContext} from '../script.js';
import {SR} from '../dsp.js';
import {measuredSamples} from '../lib.js';
import {readFileSync} from 'node:fs';
import {readMono} from '../wav.js';


// Samples' brightness, and their fall
export function fallText(samples) {
    const levels = frameLevels(samples);
    const top = Math.max(...levels), ixTop = levels.indexOf(top);
    const fall = (drop) => {
        const ix = levels.findIndex((level, ixLevel) => ixLevel > ixTop && level < top - drop);
        return (ix < 0 ? '>' : String((ix - ixTop) * 10)).padStart(5);
    };
    return `c${centroid(samples, ixTop * Math.round(0.01 * SR), 2048).toFixed(0).padStart(5)} -20@${fall(20)} -40@${fall(40)}`;
}

export function main(names, context) {
    const {root, log} = scriptContext(context);
    const measured = JSON.parse(readFileSync(`${root}/mallets/measured.json`, 'utf-8'));
    for (const name of names) {
        for (const {file, note, dynamic} of measured[name]) {
            const recorded = readMono(`${root}/mallets/${name}/dl/${file}`).slice(0, 8 * SR);
            const synthesized = measuredSamples(name, note, dynamic, SR);
            log(name.padEnd(10), String(note).padStart(3), dynamic, 'rec', fallText(recorded), ' syn', fallText(synthesized));
        }
    }
}
runScript(import.meta, main);
