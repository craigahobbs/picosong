// Measure the drum kit's mixed hits (see mix.js) - of each sound's layers, a soft, a medium, and the hardest ->
// measured.json. In the environment, SUBTRACT=1 subtracts the tones to measure the noise (see analyze.js).
// usage: node run.js
import {readdirSync, writeFileSync} from 'node:fs';
import {runScript, scriptContext} from '../script.js';
import {SOUNDS} from './mix.js';
import {analyzeHit} from './analyze.js';
import {readFloats} from '../wav.js';


// A hit's tones, printed
export const tonesText = (tones, count) => tones.slice(0, count).map(([frequency, level, s1, knee, s2]) => (
    `${frequency.toFixed(0)}Hz ${level.toFixed(0)}dB ${s1.toFixed(0)}/${knee.toFixed(2)}/${s2.toFixed(0)}`
)).join(', ');

export function main(args, context) {
    const {root, env, log} = scriptContext(context);
    const folder = `${root}/drums`;
    const files = readdirSync(`${folder}/mix`).filter((file) => file.endsWith('.f32'));
    const result = {};
    for (const name of Object.keys(SOUNDS)) {
        const layers = files.filter((file) => file.startsWith(`${name}.`)).map((file) => Number(file.split('.')[1])).sort(
            (layer1, layer2) => layer1 - layer2
        );
        const chosen = [0.2, 0.6, 1].map((fraction) => layers[Math.round(fraction * (layers.length - 1))]);
        result[name] = chosen.map((vl) => (
            {vl, ...analyzeHit(readFloats(`${folder}/mix/${name}.${vl}.f32`), {'subtract': env.SUBTRACT === '1'})}
        ));
        log(name.padEnd(11), 'layers', chosen.join(','), 'tones', tonesText(result[name][1].tones, 4));
    }
    writeFileSync(`${folder}/measured.json`, JSON.stringify(result));
}
runScript(import.meta, main);
