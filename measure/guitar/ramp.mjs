import {SR, dB, findOnset, readWav} from './dsp.mjs';
import {readFileSync} from 'node:fs';
const model = JSON.parse(readFileSync('model.json', 'utf-8'));
for (const note of [40, 45, 52, 57, 62, 67, 72, 77]) {
    const r = model.notes.find((n) => n.note === note && n.dyn === 'mf');
    const segment = readWav(`ref/${r.file}`).subarray(r.from, r.from + 2 * SR);
    const onset = findOnset(segment);
    const w = Math.round(0.002 * SR);
    const levels = [];
    for (let k = -2; k < 25; k++) {
        let p = 0;
        for (let i = onset + k * w; i < onset + (k + 1) * w; i++) { p += segment[i] * segment[i]; }
        levels.push(dB(Math.sqrt(p / w)));
    }
    const top = Math.max(...levels);
    console.log(note, levels.map((v) => (v - top).toFixed(0).padStart(3)).join(''));
}
