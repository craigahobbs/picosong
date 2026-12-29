// Prototype a Rhodes-like note: a tine (a decaying sinusoid, and its bell mode) swinging across a pickup whose flux is a
// Lorentzian of the tine's offset from the pole - the output is the flux's change - and print its harmonics' levels
// usage: node proto.js [<the pole's offset>]
import {SR, noteFrequency, spectrum} from '../dsp.js';
import {runScript, scriptContext} from '../script.js';

const BELL_RATIO = 6.27, BELL = 0.02, BELL_TIME = 0.06, SECONDS = 2;


export function tineNote(note, amplitude, offset) {
    const turn = 2 * Math.PI * noteFrequency(note);
    const alpha = 6.91 / (16 * 2 ** ((40 - note) / 16));
    return Float32Array.from({'length': SECONDS * SR}, (unused, ix) => {
        const time = ix / SR;
        const tine = amplitude * Math.exp(-alpha * time), bell = amplitude * BELL * Math.exp(-time / BELL_TIME);
        const position = tine * Math.sin(turn * time) + bell * Math.sin(BELL_RATIO * turn * time);
        const velocity = tine * (turn * Math.cos(turn * time) - alpha * Math.sin(turn * time)) +
            bell * BELL_RATIO * turn * Math.cos(BELL_RATIO * turn * time);
        const distance = position - offset;
        return -2 * distance / (1 + distance * distance) ** 2 * velocity / turn;
    });
}

// A moment's first eight harmonics' levels (dB, of the first's), printed
export function harmonicsText(samples, f0, seconds) {
    const size = 8192, binHz = SR / size;
    const mag = spectrum(samples, Math.round(seconds * SR), size);
    const levels = [1, 2, 3, 4, 5, 6, 7, 8].map((number) => (
        20 * Math.log10(Math.max(0, ...mag.subarray(Math.floor(number * f0 / binHz) - 2, Math.ceil(number * f0 / binHz) + 3)) + 1e-12)
    ));
    return levels.map((level) => (level - levels[0]).toFixed(0).padStart(4)).join('');
}


export function main([offsetText = '0.5'], context) {
    const {log} = scriptContext(context);
    for (const note of [40, 60, 80]) {
        for (const [dynamic, amplitude] of [['pp', 0.1], ['mf', 0.4], ['ff', 1.0]]) {
            const samples = tineNote(note, amplitude, Number(offsetText));
            const [early, late] = [0.1, 1].map((at) => harmonicsText(samples, noteFrequency(note), at));
            log(note, dynamic, '@0.1s', early, ' @1s', late);
        }
    }
}
runScript(import.meta, main);
