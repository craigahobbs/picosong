// A plucked instrument's model (or a struck one's - the piano's) - its measured notes, each at each dynamic, and a note's table
// between them, for any note and dynamic. Its knocks are knocks.js's.
//
// usage: node gmodel.js <folder>   -> model.json (from raw.json - see pluckedAnalyze.js)

import {readFileSync, writeFileSync} from 'node:fs';
import {runScript, scriptContext} from './script.js';
import {median} from './dsp.js';
import {stringsOf} from './runs.js';
import {top} from './dynamics.js';
import {withFades} from './fades.js';

export const DYNS = ['pp', 'mf', 'ff'];


// The string that a note is played on - in the first position: the highest string whose open note is at or below it (the
// lowest string, below them all)
export function stringOf(note, strings) {
    const names = Object.keys(strings).sort((a, b) => strings[a] - strings[b]);
    return names.findLast((name) => strings[name] <= note) ?? names[0];
}

// A weak take - a misread note, or a pluck that's softer than its dynamic's - is far quieter than its neighbors': its
// strongest partial is more than WEAK dB below the median of its dynamic's other notes' within WEAK_NEAR semitones (two, at
// least)
const WEAK = 12;
const WEAK_NEAR = 5;
function isWeak(row, rows) {
    const near = rows.filter((other) => other !== row && other.dyn === row.dyn && Math.abs(other.note - row.note) <= WEAK_NEAR);
    return near.length >= 2 && top(row) < median(near.map(top)) - WEAK;
}

// A model's rows, of an instrument's measured notes - a note's row at each dynamic (on its string, in the first position). A
// weak take is left out - its note is between the notes around it (see noteTable): a note is played as loud as its neighbors,
// so a weak take's recording's noise would be far too loud. (The piano's aren't - its soft notes at its ends are weak, and its
// notes measure nearer their recordings with them.)
export function modelRows(raw, folder) {
    const strings = stringsOf(folder);
    const notes = [];
    for (const dyn of DYNS) {
        const noteNumbers = [...new Set(raw.filter((r) => r.dyn === dyn).map((r) => r.note))].sort((a, b) => a - b);
        for (const note of noteNumbers) {
            const candidates = raw.filter((r) => r.dyn === dyn && r.note === note).sort((a, b) => a.fret - b.fret);
            const row = candidates.find((r) => strings !== null && r.string === stringOf(note, strings)) ?? candidates[0];
            notes.push({...row, 'B': Math.max(row.B, 1e-6)});
        }
    }
    return folder === 'piano' ? notes : notes.filter((row) => !isWeak(row, notes));
}

// The model of an instrument's notes (one for each note and dynamic). A pp recording's fades are lost in the recording's hiss -
// its partials fade as the mf note's do (a piano's fades hardly change with its dynamic).
export function buildModel(rows) {
    const model = {'notes': rows.map(({note, dyn, cents, B, partials, file, from, to, string, tuning}) => (
        {note, dyn, cents, B, partials, file, from, to, string, tuning}
    ))};
    const r1 = (x) => Math.round(x * 10) / 10;
    for (const row of model.notes.filter((n) => n.dyn === 'pp')) {
        const byN = new Map(noteTable(model, row.note, 'mf').partials.map((p) => [p[0], p]));
        row.partials = row.partials.map((partial) => {
            if (!byN.has(partial[0])) { return partial; }
            const [n, level, first, knee, second] = withFades(partial, byN.get(partial[0]));
            return [n, r1(level), r1(first), Math.round(knee * 100) / 100, r1(second)];
        });
    }
    return model;
}


// A note's table for one dynamic - interpolated (in dB, by partial number) between the nearest measured notes
function noteTable(model, note, dyn) {
    const rows = model.notes.filter((n) => n.dyn === dyn).sort((a, b) => a.note - b.note);
    let below = null, above = null;
    for (const row of rows) {
        if (row.note <= note) { below = row; }
        if (row.note >= note && above === null) { above = row; }
    }
    below ??= above; above ??= below;
    const span = above.note - below.note;
    const t = span ? (note - below.note) / span : 0;
    const lerp = (a, b) => a + (b - a) * t;
    const mapB = new Map(below.partials.map((p) => [p[0], p]));
    const mapA = new Map(above.partials.map((p) => [p[0], p]));
    const partials = [];
    const ns = new Set([...mapB.keys(), ...mapA.keys()]);
    for (const n of [...ns].sort((a, b) => a - b)) {
        const pb = mapB.get(n) ?? null, pa = mapA.get(n) ?? null;
        // A partial that one of the two hasn't - it fades toward that note
        const missing = (p) => [n, p[1] - 15, p[2], p[3], p[4]];
        const [b, a] = [pb ?? missing(pa), pa ?? missing(pb)];
        partials.push([n, lerp(b[1], a[1]), lerp(b[2], a[2]), lerp(b[3], a[3]), lerp(b[4], a[4])]);
    }
    return {'cents': lerp(below.cents, above.cents), 'B': Math.exp(lerp(Math.log(below.B), Math.log(above.B))), partials};
}

// A note's table at a dynamic position (0 pp, 1 mf, 2 ff)
export function tableAt(model, note, position) {
    const ix = Math.min(Math.floor(position), 1);
    const t = position - ix;
    const lo = noteTable(model, note, DYNS[ix]), hi = noteTable(model, note, DYNS[ix + 1]);
    const mapLo = new Map(lo.partials.map((p) => [p[0], p])), mapHi = new Map(hi.partials.map((p) => [p[0], p]));
    const partials = [];
    for (const n of [...new Set([...mapLo.keys(), ...mapHi.keys()])].sort((a, b) => a - b)) {
        const a = mapLo.get(n) ?? [n, (mapHi.get(n)[1]) - 20, ...mapHi.get(n).slice(2)];
        const b = mapHi.get(n) ?? [n, a[1] - 3, ...a.slice(2)];
        partials.push(a.map((v, k) => (k === 0 ? n : v + (b[k] - v) * t)));
    }
    return {'cents': lo.cents + (hi.cents - lo.cents) * t, 'B': lo.B + (hi.B - lo.B) * t, partials};
}


export function main([folder], context) {
    const {root} = scriptContext(context);
    const raw = JSON.parse(readFileSync(`${root}/${folder}/raw.json`, 'utf-8'));
    writeFileSync(`${root}/${folder}/model.json`, JSON.stringify(buildModel(modelRows(raw, folder))));
}
runScript(import.meta, main);
