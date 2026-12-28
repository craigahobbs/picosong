// Convert a plucked instrument's downloaded recordings to mono 32-bit float WAVs (the pipeline's), in <folder>/ref - the
// harp's and the harpsichord's named by their named note's number and dynamic (028_mf.wav). The electric bass's and the
// electric guitar's pitches are printed - a layer of their notes' - to check their names.
//
// usage: node convert.js <folder> [<the recordings' directory - <folder>/dl, if it's not given>]

import {SR, noteNumber, pitchNumber, spectrum} from './dsp.js';
import {mkdirSync, readdirSync} from 'node:fs';
import {readMono, writeFloatWav} from './wav.js';
import {runScript, scriptContext} from './script.js';

const PRINTED = {'ebass': '_f_', 'eguitar': '_mf_'};

// A recording's name by its note's number and its dynamic
export function numberedName(file) {
    const note = pitchNumber(file.match(/_([A-G]#?\d)_/)[1]);
    const [, dynamic] = file.match(/_([a-z]+)\d\.wav$/) ?? [null, 'mf'];
    return `${String(note).padStart(3, '0')}_${dynamic}.wav`;
}

// The fundamental - the lowest peak within 20 dB of the strongest below 1 kHz
export function lowestPeak(samples) {
    const size = 65536;
    const mag = spectrum(samples, Math.round(0.1 * SR), size);
    const last = Math.ceil(1000 * size / SR);
    const top = Math.max(...mag.subarray(20, last));
    let bin = 20;
    while (!(mag[bin] > top / 10 && mag[bin] >= mag[bin - 1] && mag[bin] >= mag[bin + 1])) { bin++; }
    return bin * SR / size;
}


export function main([folder, from = null], context) {
    const {root, log} = scriptContext(context);
    const directory = from ?? `${root}/${folder}/dl`;
    mkdirSync(`${root}/${folder}/ref`, {'recursive': true});
    for (const file of readdirSync(directory).filter((name) => name.endsWith('.wav')).sort()) {
        const samples = readMono(`${directory}/${file}`);
        writeFloatWav(`${root}/${folder}/ref/${folder in PRINTED ? file : numberedName(file)}`, samples);
        if (folder in PRINTED && file.includes(PRINTED[folder])) {
            const f0 = lowestPeak(samples);
            log(file.padEnd(16), `${(samples.length / SR).toFixed(1)}s`, `${f0.toFixed(1)}Hz`, 'note', noteNumber(f0).toFixed(2));
        }
    }
}
runScript(import.meta, main);
