import {SR, findOnset, readWav} from './dsp.mjs';
import {distance, profile} from './ear.mjs';
import {synthesize, tableAt} from './model.mjs';
import {readFileSync} from 'node:fs';
const model = JSON.parse(readFileSync('model.json', 'utf-8'));
for (const [file, note, pos] of [['Piano.mf.C4', 60, 1], ['Piano.mf.C6', 84, 1], ['Piano.ff.C6', 84, 2], ['Piano.mf.C3', 48, 1], ['Piano.ff.A4', 69, 2]]) {
    const s = readWav(`ref/${file}.wav`); const o = findOnset(s); const orig = s.slice(o, o + 5 * SR);
    const t = tableAt(model, note, pos, false);
    const row = [];
    for (const knock of [false, true]) {
        const d = distance(profile(synthesize(t, note, 5, {knock})), profile(orig));
        row.push(`${knock ? 'knock' : 'none '} ${d.total.toFixed(1)} [${d.perMoment.map((x) => x.toFixed(0)).join(' ')}]`);
    }
    console.log(file.padEnd(13), row.join('   '));
}
