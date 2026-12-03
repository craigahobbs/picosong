import {SR, findOnset, readWav} from './dsp.mjs';
import {distance, profile} from './ear.mjs';
import {readFileSync} from 'node:fs';
const model = JSON.parse(readFileSync('model.json', 'utf-8'));
const r = model.notes.find((x) => x.note === 46 && x.dyn === 'mf');
const segment = readWav(`ref/${r.file}`).subarray(r.from, r.from + 6 * SR);
const onset = findOnset(segment);
let peak = 0; for (const v of segment) peak = Math.max(peak, Math.abs(v));
console.log('onset', onset, 'peak', peak, 'len', segment.length);
const p = profile(segment.slice(onset, onset + 5 * SR));
console.log(JSON.stringify(p).slice(0, 300));
import {synthesize, tableAt} from './gmodel.mjs';
const table = tableAt(model, 46, 1, true);
console.log('table partials', table.partials.length, JSON.stringify(table.partials.slice(0, 3)), 'knock', JSON.stringify(table.knock).slice(0, 120));
const synth = synthesize(table, 46 + r.tuning / 100, 5);
let sp = 0, nan = 0; for (const v of synth) { if (Number.isNaN(v)) nan++; else sp = Math.max(sp, Math.abs(v)); }
console.log('synth peak', sp, 'nan', nan);
console.log(distance(profile(synth), p));
