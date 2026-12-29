// The pipe organ's synthesized notes against their recordings - each third-octave band's level (dB, of the note's whole)
// in the sustain (from a second after the onset), and the floor between the harmonics (the 10th percentile of the bins from
// the note's 16' pitch to 4 kHz, of their mean)
// usage: node compare.js
import {SR, findHit, mean, noteFrequency, noteName, spectrum} from '../dsp.js';
import {runScript, scriptContext} from '../script.js';
import {measuredSamples} from '../lib.js';
import {readWav} from '../wav.js';

const SIZE = 16384;
const HEARD = -40;
const TAKES = [['loud', 'Rode_Man3Open', ''], ['quiet', 'NT5_Man3Quiet', '_rr1']];


export function sustainBands(samples, lowest) {
    const binHz = SR / SIZE;
    const power = spectrum(samples, findHit(samples) + SR, SIZE).map((magnitude) => magnitude ** 2);
    const sum = (values) => values.reduce((total, value) => total + value, 0);
    const bands = [];
    for (let center = 63; center < 9000; center *= 2 ** (1 / 3)) {
        const band = power.subarray(Math.ceil(center * 2 ** (-1 / 6) / binHz), Math.ceil(center * 2 ** (1 / 6) / binHz));
        bands.push(10 * Math.log10(sum(band) / sum(power) + 1e-12));
    }
    const bins = power.slice(Math.ceil(lowest / binHz), Math.floor(4000 / binHz)).sort();
    return {bands, 'floor': 10 * Math.log10(bins[Math.floor(0.1 * bins.length)] / mean(bins))};
}

export function main(args, context) {
    const {root, log} = scriptContext(context);
    for (const note of [48, 60, 69, 84]) {
        for (const [registration, prefix, suffix] of TAKES) {
            // (a recording is named an octave below its note)
            const [recorded, synth] = [
                readWav(`${root}/porgan/mono/${prefix}_${noteName(note - 12)}${suffix}.wav`),
                measuredSamples('pipeOrgan', note, registration === 'quiet' ? 0 : 1, SR, {'seconds': 3})
            ].map((samples) => sustainBands(samples, 0.9 * noteFrequency(note - 12)));
            const differences = recorded.bands.map((level, ix) => (level > HEARD || synth.bands[ix] > HEARD ? synth.bands[ix] - level : 0));
            const heard = differences.filter((value) => value !== 0).length;
            const rms = Math.sqrt(differences.reduce((sum, value) => sum + value * value, 0) / heard);
            log(String(note).padEnd(3), registration.padEnd(5), 'floor rec', recorded.floor.toFixed(0), 'syn', synth.floor.toFixed(0),
                ' band diffs (syn-rec, dB, where either is within 40 dB):',
                differences.map((value) => value.toFixed(0)).join(' '), ' rms', rms.toFixed(1));
        }
    }
}
runScript(import.meta, main);
