// The harpsichord's pp and ff - its mf's (a harpsichord's pluck is the same however hard its key is pressed) -> raw.json
import {readFileSync, writeFileSync} from 'node:fs';
const mf = JSON.parse(readFileSync('raw.mf.json', 'utf-8'));
writeFileSync('raw.json', JSON.stringify(['pp', 'mf', 'ff'].flatMap((dyn) => mf.map((row) => ({...row, dyn})))));
