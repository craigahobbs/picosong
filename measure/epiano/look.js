// The library's electric piano's notes, soft to loud - each one's length, its time to make, its peak, its harmonics' levels
// at 20 ms and at a second (dB, of the first's), and its junk
// usage: node look.js
import {SR, noteFrequency, peakOf, spectrum} from '../dsp.js';
import {runScript, scriptContext} from '../script.js';
import {electricPianoSamples} from '../../lib/instruments/electricPiano.js';
import {harmonicsText} from './proto.js';


// The energy that's not near a harmonic, or the bell's, of the total (dB) - aliasing and junk
const BELL_RATIO = 6.27;
export function junkLevel(samples, f0, seconds) {
    const size = 8192, binHz = SR / size;
    const mag = spectrum(samples, Math.round(seconds * SR), size);
    const isNear = (ratio, step) => Math.abs(ratio - Math.round(ratio)) * step <= 4 * binHz;
    let total = 0, junk = 0;
    for (let bin = 2; bin < mag.length; bin++) {
        const ratio = bin * binHz / f0;
        total += mag[bin] ** 2;
        if (!isNear(ratio, f0) && !isNear(ratio / BELL_RATIO, BELL_RATIO * f0) && !isNear(ratio - BELL_RATIO, f0)) {
            junk += mag[bin] ** 2;
        }
    }
    return 10 * Math.log10(junk / total);
}

export function main(args, context) {
    const {log} = scriptContext(context);
    for (const note of [28, 40, 52, 64, 76, 88, 96]) {
        const f0 = noteFrequency(note);
        for (const dynamic of [0.25, 1, 2]) {
            const start = performance.now();
            const samples = electricPianoSamples(note, dynamic, SR, 8);
            const ms = performance.now() - start;
            log(
                String(note).padStart(3), String(dynamic).padEnd(4), `${(samples.length / SR).toFixed(1).padStart(5)}s`,
                `${ms.toFixed(0).padStart(3)}ms pk`, peakOf(samples).toFixed(2), '@20ms', harmonicsText(samples, f0, 0.02),
                ' @1s', harmonicsText(samples, f0, 1), ' junk', junkLevel(samples, f0, 0.02).toFixed(0)
            );
        }
    }
}
runScript(import.meta, main);
