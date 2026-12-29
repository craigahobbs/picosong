// Each downloaded percussion hit's loudness (the RMS of its loudest 50 ms), its brightness (spectral centroid), its length
// (to 50 dB below its loudest), and how many onsets it has - and its samples, mono, to measure: <folder>/dl/*.wav ->
// <folder>/mono/*.f32
// usage: node hitSurvey.js perc|latin
import {SR, spectrum} from './dsp.js';
import {mkdirSync, readdirSync} from 'node:fs';
import {readMono, writeFloats} from './wav.js';
import {runScript, scriptContext} from './script.js';


// The levels (dB) of samples' 10 ms frames
const FRAME = Math.round(0.01 * SR);
export function frameLevels(samples) {
    const levels = [];
    for (let start = 0; start + FRAME < samples.length; start += FRAME) {
        const power = samples.subarray(start, start + FRAME).reduce((sum, value) => sum + value * value, 0);
        levels.push(10 * Math.log10(power / FRAME + 1e-20));
    }
    return levels;
}

// A moment's spectral centroid (Hz)
export function centroid(samples, start, size) {
    let sum = 0, weights = 0;
    spectrum(samples, start, size).forEach((magnitude, bin) => {
        sum += bin * SR / size * magnitude ** 2;
        weights += bin ? magnitude ** 2 : 0;
    });
    return sum / weights;
}


export function main([folder], context) {
    const {root, log} = scriptContext(context);
    mkdirSync(`${root}/${folder}/mono`, {'recursive': true});
    for (const file of readdirSync(`${root}/${folder}/dl`).filter((name) => name.endsWith('.wav')).sort()) {
        const name = file.replace('.wav', '');
        const samples = readMono(`${root}/${folder}/dl/${file}`);
        writeFloats(`${root}/${folder}/mono/${name}.f32`, samples);
        const levels = frameLevels(samples);
        const top = Math.max(...levels);
        const ixTop = levels.indexOf(top);
        const loud = 10 * Math.log10(levels.slice(ixTop, ixTop + 5).reduce((sum, level) => sum + 10 ** (level / 10), 0) / 5);
        const last = levels.findLastIndex((level) => level > top - 50);
        const onsets = levels.filter((level, ix) => level > levels[ix - 1] + 10 && level > top - 25).length;
        const center = centroid(samples, Math.max(0, ixTop * FRAME - 512), 4096);
        log(name.padEnd(36), 'loud', loud.toFixed(1).padStart(6), 'centroid', center.toFixed(0).padStart(6),
            'length', ((last - ixTop) * 0.01).toFixed(2).padStart(5), 'onsets', onsets);
    }
}
runScript(import.meta, main);
