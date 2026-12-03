// Drop an instrument's misread plucks (raw.all.json -> raw.json): a segment shorter than half a second (a spurious onset
// cut it short), or a note whose strongest partial is more than 12 dB below its neighbors' (the median of the same
// dynamic's notes within four semitones)
import {copyFileSync, existsSync, readFileSync, writeFileSync} from 'node:fs';
for (const name of process.argv.slice(2)) {
    if (!existsSync(`${name}/raw.all.json`)) { copyFileSync(`${name}/raw.json`, `${name}/raw.all.json`); }
    const rows = JSON.parse(readFileSync(`${name}/raw.all.json`, 'utf-8'));
    const top = (row) => Math.max(...row.partials.map((p) => p[1]));
    const median = (values) => [...values].sort((a, b) => a - b)[Math.floor(values.length / 2)];
    const kept = rows.filter((row) => {
        if (row.seconds < 0.5) { return false; }
        const near = rows.filter((other) => other !== row && other.dyn === row.dyn && Math.abs(other.note - row.note) <= 4 && other.seconds >= 0.5);
        return near.length < 2 || top(row) >= median(near.map(top)) - 12;
    });
    writeFileSync(`${name}/raw.json`, JSON.stringify(kept));
    console.log(name, 'kept', kept.length, 'of', rows.length, 'dropped', rows.filter((r) => !kept.includes(r)).map((r) => `${r.dyn}.${r.note}`).join(' '));
}
