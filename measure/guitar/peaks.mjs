import {SR, dB, readWav, spectrum} from './dsp.mjs';
import {findNotes, runOf} from './notes.mjs';
const [file, wantText] = process.argv.slice(2);
const want = Number(wantText);
const samples = readWav(`ref/${file}`);
const found = findNotes(samples, runOf(file).notes);
const f = found.find((x) => x.note === want);
const size = 32768;
const mag = spectrum(samples, f.start + Math.round(0.05 * SR), size, 2);
const binHz = SR / (size * 2);
const peaks = [];
for (let b = 2; b < mag.length - 2 && b * binHz < 6000; b++) {
    if (mag[b] > mag[b - 1] && mag[b] >= mag[b + 1] && mag[b] > mag[b - 2] && mag[b] >= mag[b + 2]) { peaks.push([b * binHz, dB(mag[b])]); }
}
const top = Math.max(...peaks.map((p) => p[1]));
console.log(want, 'nominal', (440 * 2 ** ((want - 69) / 12)).toFixed(1), 'onset', (f.start / SR).toFixed(2));
console.log(peaks.filter((p) => p[1] > top - 45).map(([hz, level]) => `${hz.toFixed(1)}:${(level - top).toFixed(0)}`).join(' '));
