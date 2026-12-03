// The pitch at each onset of a run - the fundamental, by the harmonic sum of the spectrum 0.15 s after the onset
import {SR, noteName, readWav, spectrum} from './dsp.mjs';
import {segment} from './segment.mjs';

export function notePitch(samples, start) {
    const size = 16384;
    const mag = spectrum(samples, start + Math.round(0.15 * SR), size, 2);
    const binHz = SR / (size * 2);
    let best = null;
    for (let note = 38; note <= 90; note += 1) {
        const f0 = 440 * 2 ** ((note - 69) / 12);
        let score = 0;
        for (let n = 1; n <= 6; n++) {
            const bin = Math.round(n * f0 / binHz);
            let peak = 0;
            for (let b = Math.floor(bin * 0.985); b <= Math.ceil(bin * 1.015); b++) { peak = Math.max(peak, mag[b] ?? 0); }
            score += Math.log(peak + 1e-9) / n;
        }
        if (best === null || score > best.score) { best = {note, score}; }
    }
    return best.note;
}

if (process.argv[1] === new URL(import.meta.url).pathname) {
    for (const path of process.argv.slice(2)) {
        const samples = readWav(path);
        const {notes} = segment(samples);
        console.log(path.split('/').pop().replace('.mono.wav', ''), notes.map((note) => `${(note.start / SR).toFixed(1)}:${noteName(notePitch(samples, note.start))}`).join(' '));
    }
}
