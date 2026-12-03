import {synthesize, tableAt} from './model.mjs';
import {readFileSync} from 'node:fs';
const model = JSON.parse(readFileSync('model.json', 'utf-8'));
synthesize(tableAt(model, 60, 1), 60, 0.5);
for (const [note, seconds] of [[24, 8], [36, 6], [48, 5], [60, 4], [72, 3], [84, 2], [96, 1.5]]) {
    const t = tableAt(model, note, 1);
    const start = performance.now();
    synthesize(t, note, seconds);
    console.log(note, seconds + 's', 'partials', t.partials.length, (performance.now() - start).toFixed(0) + ' ms');
}
