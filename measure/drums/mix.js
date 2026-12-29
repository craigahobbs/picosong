// Mix each hit's mics to mono - the close mics and the overheads (their channels averaged), at the mix's levels -> mix/, a
// .f32 to measure and a WAV to listen to
// usage: node mix.js
import {dB, peakOf} from '../dsp.js';
import {mkdirSync, readdirSync} from 'node:fs';
import {readMono, writeFloats, writeWav} from '../wav.js';
import {runScript, scriptContext} from '../script.js';


// The sounds - their folders and their mics' levels
export const SOUNDS = {
    'kick': ['kick_24__kick', {'kick': 1, 'oh': 0.5}],
    'snare': ['snare_14__center', {'top': 1, 'btm': 0.5, 'oh': 0.7}],
    'rim': ['snare_14__sidestick', {'top': 1, 'oh': 0.7}],
    'brushSnare': ['snare_14__brush', {'top': 1, 'btm': 0.5, 'oh': 0.7}],
    'hihat': ['hihat_14__tc', {'cl': 1, 'oh': 1}],
    'openHihat': ['hihat_14__open', {'cl': 1, 'oh': 1}],
    'lowTom': ['tom_18__center', {'cl': 1, 'oh': 0.7}],
    'midTom': ['tom_15__center', {'cl': 1, 'oh': 0.7}],
    'highTom': ['tom_14__center', {'cl': 1, 'oh': 0.7}],
    'crash': ['crash_17__cr', {'cl': 0.4, 'oh': 1}],
    'ride': ['ride_22__rd', {'cl': 0.4, 'oh': 1}],
    'rideBell': ['ride_22__bl', {'cl': 0.4, 'oh': 1}]
};


export function main(args, context) {
    const {root, log} = scriptContext(context);
    const folder = `${root}/drums`;
    mkdirSync(`${folder}/mix`, {'recursive': true});
    const files = readdirSync(`${folder}/wav`);
    for (const [name, [sound, mics]] of Object.entries(SOUNDS)) {
        const layersOf = files.filter((entry) => entry.startsWith(`${sound}__`)).map((entry) => Number(entry.match(/_vl(\d+)_/)[1]));
        const layers = [...new Set(layersOf)].sort((layer1, layer2) => layer1 - layer2);
        const peaks = [];
        for (const layer of layers) {
            const recorded = Object.entries(mics).map(([mic, level]) => {
                const file = files.find((entry) => entry.startsWith(`${sound}__${mic}__`) && entry.includes(`_vl${layer}_`));
                return [readMono(`${folder}/wav/${file}`), level];
            });
            const mix = recorded[0][0].map((unused, ix) => recorded.reduce((sum, [samples, level]) => sum + level * (samples[ix] ?? 0), 0));
            const peak = peakOf(mix);
            peaks.push(`${layer}:${dB(peak).toFixed(0)}`);
            writeFloats(`${folder}/mix/${name}.${layer}.f32`, mix);
            writeWav(`${folder}/mix/${name}.${layer}.wav`, mix.map((value) => value * 0.5 / Math.max(peak, 1e-9)));
        }
        log(name.padEnd(11), peaks.join(' '));
    }
}
runScript(import.meta, main);
