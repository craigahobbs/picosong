// A guitar measured as the library's are - for a guitar that none of the library's instruments was measured from, so that the goal's
// measure (../takes.js) has a measured guitar to judge the learned one by. It's measured from the notes that the learned guitar is
// fitted to, and no others, by the library's own pipeline (../../pluckedNote.js, gmodel.js, and knocks.js) - a note at each dynamic,
// its first take - and a note between them is between them (the library's pluckedData).
//
// usage: node fit/measuredGuitar.js <name>   -> fit/<name>Measured.json, a model for pluckedData (the guitar's file says which of its
// dynamics are pp, mf, and ff - its "measured")

import {DYNS, buildModel, modelRows, tableAt} from '../../gmodel.js';
import {fitKnock, notePoints} from '../../knocks.js';
import {highPass, measurePluck, pluckOnset} from '../../pluckedNote.js';
import {runScript, scriptContext} from '../../script.js';
import {SR} from '../../dsp.js';
import {pluckedData} from '../../../lib/instruments/plucked.js';
import {readGuitar} from './guitar.js';
import {recordingNote} from './recording.js';
import {referenceLevel} from '../../pluckedNotes.js';
import {writeFileSync} from 'node:fs';

// The partials that are kept (dB below a note's strongest - the library's), and how much of a recording has its knock (s)
const FLOOR = 45, KNOCK_SECONDS = 4;

export function main([name], context) {
    const {root, log} = scriptContext(context), folder = `${root}/strat/`, {guitar, notes} = readGuitar(folder, name, null);
    const recordings = new Map(), dynOf = (dynamic) => DYNS[guitar.measured.dynamics[dynamic]];
    const first = notes.filter(({take, dynamic}) => take === 1 && dynOf(dynamic) !== undefined);
    const raw = first.map(({path, cache, note, dynamic}) => {
        const samples = recordingNote(path, cache);
        recordings.set(path, samples);
        return {note, 'dyn': dynOf(dynamic), 'file': path, ...measurePluck(samples, note)};
    });
    const model = buildModel(modelRows(raw, name)), measured = DYNS.map((dyn) => model.notes.filter((row) => row.dyn === dyn));
    const knocks = measured.map((rows, dx) => {
        const {cost, ...knock} = fitKnock(rows.map((row) => {
            const segment = highPass(recordings.get(row.file)), onset = pluckOnset(segment);
            return notePoints({...row, ...tableAt(model, row.note, dx)}, segment.subarray(onset, onset + KNOCK_SECONDS * SR));
        }));
        log(DYNS[dx], `${rows.length} notes, their knock's cost ${cost.toFixed(2)}`);
        return {'notes': [rows[0].note, rows.at(-1).note], ...knock};
    });
    const all = notes.map(({note}) => note), low = Math.min(...all), high = Math.max(...all);
    const data = {
        low, high, 'floor': FLOOR, 'reference': 0, knocks, 'shifts': Array.from({'length': high - low + 1}, () => 0),
        'recorded': measured.map((rows) => rows.map(({note, 'B': stretch, partials}) => (
            [note, Number(stretch.toPrecision(6)), partials.flat()]
        )))
    };
    data.reference = referenceLevel(pluckedData(data).notes, low);
    writeFileSync(`${folder}fit/${name}Measured.json`, `${JSON.stringify(data)}\n`);
}

runScript(import.meta, main);
