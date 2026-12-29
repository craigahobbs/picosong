// Each recording's named note, and its spectrum's strongest peaks after the hit (as fractional MIDI notes, with dB)
// usage: node survey.js <a mallet's folder>
import {SR, dB, noteNumber, peakNear, pitchNumber, spectrum} from '../dsp.js';
import {runScript, scriptContext} from '../script.js';
import {readMono} from '../wav.js';
import {readdirSync} from 'node:fs';


// The note's number that's in a file's name (the timpani's have none)
export const namedNote = (file) => {
    const match = file.match(/_([A-G]#?\d)_/);
    return match ? pitchNumber(match[1]) : null;
};

export function main([name], context) {
    const {root, log} = scriptContext(context);
    const folder = `${root}/mallets/${name}/dl`;
    for (const file of readdirSync(folder).filter((entry) => entry.endsWith('.wav')).sort()) {
        const samples = readMono(`${folder}/${file}`);
        const magnitudes = samples.map(Math.abs);
        const at = magnitudes.indexOf(magnitudes.reduce((most, value) => Math.max(most, value), 0));
        const size = 32768, binHz = SR / size;
        const mag = spectrum(samples, at + Math.round(0.05 * SR), size);
        const peaks = [];
        for (let bin = Math.ceil(30 / binHz); bin < mag.length - 3; bin++) {
            if (mag[bin] > mag[bin - 1] && mag[bin] >= mag[bin + 1] && mag[bin] > mag[bin - 2] && mag[bin] > mag[bin + 2]) {
                peaks.push([noteNumber(peakNear(mag, binHz, bin * binHz, 0).frequency), dB(mag[bin])]);
            }
        }
        const strongest = peaks.sort((peak1, peak2) => peak2[1] - peak1[1]).slice(0, 5).map(
            ([note, level]) => `${note.toFixed(2)}/${level.toFixed(0)}`
        );
        log(
            file.padEnd(42), 'named', String(namedNote(file)).padStart(3), 'len', (samples.length / SR).toFixed(1).padStart(5),
            'peaks', strongest.join(' ')
        );
    }
}
runScript(import.meta, main);
