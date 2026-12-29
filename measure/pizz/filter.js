// Drop an instrument's misread plucks (raw.all.json -> raw.json): a segment shorter than half a second (a spurious onset
// cut it short), or a note whose strongest partial is more than 12 dB below its neighbors' (the median of the same
// dynamic's notes within four semitones)
// usage: node filter.js cello ...
import {copyFileSync, existsSync, readFileSync, writeFileSync} from 'node:fs';
import {runScript, scriptContext} from '../script.js';
import {median} from '../dsp.js';


export function keepPlucks(rows) {
    const top = (row) => Math.max(...row.partials.map((partial) => partial[1]));
    return rows.filter((row) => {
        if (row.seconds < 0.5) { return false; }
        const near = rows.filter((other) => (
            other !== row && other.dyn === row.dyn && Math.abs(other.note - row.note) <= 4 && other.seconds >= 0.5
        ));
        return near.length < 2 || top(row) >= median(near.map(top)) - 12;
    });
}

export function main(names, context) {
    const {root, log} = scriptContext(context);
    for (const name of names) {
        const [all, raw] = ['raw.all.json', 'raw.json'].map((file) => `${root}/pizz/${name}/${file}`);
        if (!existsSync(all)) { copyFileSync(raw, all); }
        const rows = JSON.parse(readFileSync(all, 'utf-8'));
        const kept = keepPlucks(rows);
        writeFileSync(raw, JSON.stringify(kept));
        const dropped = rows.filter((row) => !kept.includes(row)).map((row) => `${row.dyn}.${row.note}`);
        log(name, 'kept', kept.length, 'of', rows.length, 'dropped', dropped.join(' '));
    }
}
runScript(import.meta, main);
