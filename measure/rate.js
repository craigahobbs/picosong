// Write a folder's recordings whose audio isn't at their files' rate (<folder>/dl/*.wav - mono float WAVs, converted as the
// other recordings are) at their own speed (<folder>/ref/*.wav). The University of Iowa's viola's pizzicato files are such:
// 96 kHz audio in 44.1 kHz files, so they play at less than half speed, more than an octave low - its open strings, ringing
// in sympathy, and its notes are in tune at 96 kHz. A file's samples are resampled from the rate to the files'.
//
// usage: node rate.js <folder> <the audio's rate>

import {mkdirSync, readdirSync} from 'node:fs';
import {readWav, writeFloatWav} from './wav.js';
import {runScript, scriptContext} from './script.js';
import {SR} from './dsp.js';


// Samples at another rate - each is the samples around its time, weighted by a low-pass filter's (a windowed sinc - a
// Blackman window, WIDTH of the slower rate's samples to a side - at the lower rate's half)
const WIDTH = 64;
export function resampled(samples, from, to) {
    const divisor = (a, b) => (b ? divisor(b, a % b) : a);
    const [up, down] = [to / divisor(from, to), from / divisor(from, to)];
    const cutoff = Math.min(1, up / down);
    const reach = Math.ceil(WIDTH / cutoff);

    // A phase's weights - a sample that's "phase" of "up" past an input sample's time
    const phases = Array.from({'length': up}, (unused, phase) => {
        const weights = new Float64Array(2 * reach + 1);
        let sum = 0;
        for (let k = -reach; k <= reach; k++) {
            const x = (k - phase / up) * cutoff;
            const window = Math.abs(x) < WIDTH ? 0.42 + 0.5 * Math.cos(Math.PI * x / WIDTH) + 0.08 * Math.cos(2 * Math.PI * x / WIDTH) : 0;
            weights[k + reach] = (x === 0 ? 1 : Math.sin(Math.PI * x) / (Math.PI * x)) * window;
            sum += weights[k + reach];
        }
        return weights.map((weight) => weight / sum);
    });
    const out = new Float32Array(Math.floor(samples.length * up / down));
    for (let ix = 0; ix < out.length; ix++) {
        const at = Math.floor(ix * down / up);
        const weights = phases[(ix * down) % up];
        let value = 0;
        for (let k = Math.max(-reach, -at); k <= Math.min(reach, samples.length - 1 - at); k++) { value += weights[k + reach] * samples[at + k]; }
        out[ix] = value;
    }
    return out;
}


export function main([folder, rate], context) {
    const {root, log} = scriptContext(context);
    mkdirSync(`${root}/${folder}/ref`, {'recursive': true});
    for (const file of readdirSync(`${root}/${folder}/dl`).filter((name) => name.endsWith('.wav')).sort()) {
        const samples = resampled(readWav(`${root}/${folder}/dl/${file}`), Number(rate), SR);
        writeFloatWav(`${root}/${folder}/ref/${file}`, samples);
        log(file, `${(samples.length / SR).toFixed(1)}s`);
    }
}
runScript(import.meta, main);
