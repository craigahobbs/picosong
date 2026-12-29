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
    const names = Object.keys(strings).sort((string1, string2) => strings[string1] - strings[string2]);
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
        const noteNumbers = [...new Set(raw.filter((row) => row.dyn === dyn).map((row) => row.note))].sort((note1, note2) => note1 - note2);
        for (const note of noteNumbers) {
            const candidates = raw.filter((take) => take.dyn === dyn && take.note === note).sort((take1, take2) => take1.fret - take2.fret);
            const row = candidates.find((take) => strings !== null && take.string === stringOf(note, strings)) ?? candidates[0];
            notes.push({...row, 'B': Math.max(row.B, 1e-6)});
        }
    }
    return folder === 'piano' ? notes : notes.filter((row) => !isWeak(row, notes));
}

// The model of an instrument's notes (one for each note and dynamic). A pp recording's fades are lost in the recording's hiss -
// its partials fade as the mf note's do (a piano's fades hardly change with its dynamic).
export function buildModel(rows) {
    const model = {'notes': rows.map(({note, dyn, cents, 'B': inharmonicity, partials, file, from, to, string, tuning}) => (
        {note, dyn, cents, 'B': inharmonicity, partials, file, from, to, string, tuning}
    ))};
    const r1 = (value) => Math.round(value * 10) / 10;
    for (const row of model.notes.filter((note) => note.dyn === 'pp')) {
        const byN = new Map(noteTable(model, row.note, 'mf').partials.map((partial) => [partial[0], partial]));
        row.partials = row.partials.map((partial) => {
            if (!byN.has(partial[0])) { return partial; }
            const [number, level, first, knee, second] = withFades(partial, byN.get(partial[0]));
            return [number, r1(level), r1(first), Math.round(knee * 100) / 100, r1(second)];
        });
    }
    return model;
}


// A note's table for one dynamic - interpolated (in dB, by partial number) between the nearest measured notes
function noteTable(model, note, dyn) {
    const rows = model.notes.filter((row) => row.dyn === dyn).sort((row1, row2) => row1.note - row2.note);
    let below = null, above = null;
    for (const row of rows) {
        if (row.note <= note) { below = row; }
        if (row.note >= note && above === null) { above = row; }
    }
    below ??= above; above ??= below;
    const span = above.note - below.note;
    const fraction = span ? (note - below.note) / span : 0;
    const lerp = (from, to) => from + (to - from) * fraction;
    const mapB = new Map(below.partials.map((partial) => [partial[0], partial]));
    const mapA = new Map(above.partials.map((partial) => [partial[0], partial]));
    const partials = [];
    const ns = new Set([...mapB.keys(), ...mapA.keys()]);
    for (const number of [...ns].sort((number1, number2) => number1 - number2)) {
        const pb = mapB.get(number) ?? null, pa = mapA.get(number) ?? null;
        // A partial that one of the two hasn't - it fades toward that note
        const missing = (partial) => [number, partial[1] - 15, partial[2], partial[3], partial[4]];
        const [partialBelow, partialAbove] = [pb ?? missing(pa), pa ?? missing(pb)];
        partials.push([number, ...[1, 2, 3, 4].map((ix) => lerp(partialBelow[ix], partialAbove[ix]))]);
    }
    return {'cents': lerp(below.cents, above.cents), 'B': Math.exp(lerp(Math.log(below.B), Math.log(above.B))), partials};
}

// A note's table at a dynamic position (0 pp, 1 mf, 2 ff)
export function tableAt(model, note, position) {
    const ix = Math.min(Math.floor(position), 1);
    const fraction = position - ix;
    const lo = noteTable(model, note, DYNS[ix]), hi = noteTable(model, note, DYNS[ix + 1]);
    const [mapLo, mapHi] = [lo, hi].map((table) => new Map(table.partials.map((partial) => [partial[0], partial])));
    const partials = [];
    for (const number of [...new Set([...mapLo.keys(), ...mapHi.keys()])].sort((number1, number2) => number1 - number2)) {
        const partialLo = mapLo.get(number) ?? [number, (mapHi.get(number)[1]) - 20, ...mapHi.get(number).slice(2)];
        const partialHi = mapHi.get(number) ?? [number, partialLo[1] - 3, ...partialLo.slice(2)];
        partials.push(partialLo.map((value, ixValue) => (ixValue === 0 ? number : value + (partialHi[ixValue] - value) * fraction)));
    }
    return {'cents': lo.cents + (hi.cents - lo.cents) * fraction, 'B': lo.B + (hi.B - lo.B) * fraction, partials};
}


export function main([folder], context) {
    const {root} = scriptContext(context);
    const raw = JSON.parse(readFileSync(`${root}/${folder}/raw.json`, 'utf-8'));
    writeFileSync(`${root}/${folder}/model.json`, JSON.stringify(buildModel(modelRows(raw, folder))));
}
runScript(import.meta, main);
