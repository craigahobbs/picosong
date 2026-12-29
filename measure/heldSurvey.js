// Measure every in-range note of an instrument's runs (see runs.js) -> <folder>/notes.json - and print the spread of its
// attacks, levels, and pitch wander
// usage: node heldSurvey.js <folder> <a run's WAV> ...

import {analyzeNote, keptNote} from './heldNote.js';
import {runScript, scriptContext} from './script.js';
import {noteName} from './dsp.js';
import {runNotes} from './runs.js';
import {writeFileSync} from 'node:fs';


// A note that's in its string's first two octaves, and - but for the cello's, whose highest pitch is low enough (see
// runs.js) - isn't an octave error, a note well outside its file's range
const isInRange = (folder, note, {open, notes}) => (
    note >= open && note <= open + 26 && (folder === 'cello' || (note >= notes[0] - 2 && note <= notes.at(-1) + 2))
);

export function main([folder, ...paths], context) {
    const {root, log} = scriptContext(context);
    const all = [];
    for (const path of paths) {
        const {name, run, samples, notes} = runNotes(folder, path);
        for (const {start, end, f0, note} of notes.filter((n) => isInRange(folder, n.note, run))) {
            all.push({'file': name, 'dynamic': run.dynamic, 'string': run.string, 'open': run.open, f0, ...keptNote(analyzeNote(samples, start, end, note))});
        }
    }
    writeFileSync(`${root}/${folder}/notes.json`, JSON.stringify(all));

    for (const dynamic of ['pp', 'mf', 'ff']) {
        const picked = all.filter((a) => a.dynamic === dynamic);
        if (picked.length === 0) { log(dynamic, 'no notes'); continue; }
        const quantile = (key, fraction) => picked.map((a) => a[key]).toSorted((x, y) => x - y)[Math.floor(fraction * (picked.length - 1))].toFixed(2);
        const spread = (key) => [0.1, 0.5, 0.9].map((fraction) => quantile(key, fraction)).join(' ');
        log(dynamic, picked.length, 'notes;', 'attack q10/50/90', spread('attack'), '| level', spread('level'),
            '| pitch wander (cents rms)', quantile('devRms', 0.5), '| seconds', quantile('seconds', 0.5));
        log('   notes', [...new Set(picked.map((a) => a.note))].sort((x, y) => x - y).map(noteName).join(' '));
    }
}
runScript(import.meta, main);
