// Each of the banjo's samples' pitch (YIN), its length, and its level at its end (dB of its peak's 50 ms)
// usage: node survey.js
import {LOW_PITCHES, f0Of} from '../runs.js';
import {SR, dB, noteNumber, pitchNumber, rmsOf} from '../dsp.js';
import {runScript, scriptContext} from '../script.js';
import {readWav} from '../wav.js';
import {readdirSync} from 'node:fs';


export function main(args, context) {
    const {root, log} = scriptContext(context);
    const directory = `${root}/banjo/ref`;
    const size = 2205;
    for (const file of readdirSync(directory).sort()) {
        const samples = readWav(`${directory}/${file}`);
        let peak = 0;
        for (let start = 0; start + size < samples.length; start += 512) { peak = Math.max(peak, rmsOf(samples, start, start + size)); }
        const end = rmsOf(samples, samples.length - size);
        const f0 = f0Of(samples, Math.round(0.08 * SR), Math.min(samples.length, Math.round(0.5 * SR)), LOW_PITCHES);
        log(file.padEnd(14), 'named', pitchNumber(file.match(/^[A-G]s?\d/)[0]), 'pitch', noteNumber(f0).toFixed(2),
            'len', (samples.length / SR).toFixed(2), 'end', (dB(end) - dB(peak)).toFixed(0), 'dB');
    }
}
runScript(import.meta, main);
