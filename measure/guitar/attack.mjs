// The mean signed band difference (synth - real, dB) at the first moments, across the mf notes
import {SR, findOnset, readWav} from './dsp.mjs';
import {BANDS, profile} from './ear.mjs';
import {synthesize, tableAt} from './gmodel.mjs';
import {readFileSync} from 'node:fs';
const model = JSON.parse(readFileSync('model.json', 'utf-8'));
const dyn = process.argv[2] ?? 'mf';
const sums = [0, 1, 2].map(() => BANDS.map(() => 0));
let count = 0;
for (const r of model.notes.filter((n) => n.dyn === dyn)) {
    const segment = readWav(`ref/${r.file}`).subarray(r.from, r.from + 6 * SR);
    const onset = findOnset(segment);
    const original = segment.slice(onset, onset + 5 * SR);
    const synth = synthesize(tableAt(model, r.note, ['pp', 'mf', 'ff'].indexOf(dyn), false), r.note + r.tuning / 100, 5);
    const [a, b] = [profile(synth), profile(original)];
    for (const m of [0, 1, 2]) { a[m].forEach((v, ix) => { sums[m][ix] += v - b[m][ix]; }); }
    count += 1;
}
for (const m of [0, 1, 2]) {
    console.log('moment', m, BANDS.map((band, ix) => `${Math.round(band.center ?? band)}:${(sums[m][ix] / count).toFixed(0)}`).join(' '));
}
