// Prototype a Rhodes-like note: a tine (a decaying sinusoid, and its bell mode) swinging across a pickup whose flux is a
// Lorentzian of the tine's offset from the pole - the output is the flux's change - and print its harmonics' levels
// usage: node proto.js [<the pole's offset>]
import {SR, noteFrequency, spectrum} from '../dsp.js';
import {runScript, scriptContext} from '../script.js';

const BELL_RATIO = 6.27, BELL = 0.02, BELL_TIME = 0.06, SECONDS = 2;


export function tineNote(note, amplitude, offset) {
    const w = 2 * Math.PI * noteFrequency(note);
    const alpha = 6.91 / (16 * 2 ** ((40 - note) / 16));
    return Float32Array.from({'length': SECONDS * SR}, (unused, ix) => {
        const t = ix / SR;
        const tine = amplitude * Math.exp(-alpha * t), bell = amplitude * BELL * Math.exp(-t / BELL_TIME);
        const position = tine * Math.sin(w * t) + bell * Math.sin(BELL_RATIO * w * t);
        const velocity = tine * (w * Math.cos(w * t) - alpha * Math.sin(w * t)) + bell * BELL_RATIO * w * Math.cos(BELL_RATIO * w * t);
        const distance = position - offset;
        return -2 * distance / (1 + distance * distance) ** 2 * velocity / w;
    });
}

// A moment's first eight harmonics' levels (dB, of the first's), printed
export function harmonicsText(samples, f0, seconds) {
    const size = 8192, binHz = SR / size;
    const mag = spectrum(samples, Math.round(seconds * SR), size);
    const levels = [1, 2, 3, 4, 5, 6, 7, 8].map((n) => (
        20 * Math.log10(Math.max(0, ...mag.subarray(Math.floor(n * f0 / binHz) - 2, Math.ceil(n * f0 / binHz) + 3)) + 1e-12)
    ));
    return levels.map((level) => (level - levels[0]).toFixed(0).padStart(4)).join('');
}


export function main([offsetText = '0.5'], context) {
    const {log} = scriptContext(context);
    for (const note of [40, 60, 80]) {
        for (const [dynamic, amplitude] of [['pp', 0.1], ['mf', 0.4], ['ff', 1.0]]) {
            const samples = tineNote(note, amplitude, Number(offsetText));
            log(note, dynamic, '@0.1s', harmonicsText(samples, noteFrequency(note), 0.1), ' @1s', harmonicsText(samples, noteFrequency(note), 1));
        }
    }
}
runScript(import.meta, main);
