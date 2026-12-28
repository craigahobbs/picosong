// The piano model - tables built from the analyzed recordings, and a note's synthesis from them (see ../gmodel.js), for any
// note and dynamic.
//
// usage: node model.js build                -> model.json (from the recordings)
//        node model.js score [self]         -> the ear model's distance of each recording's note from the model's
//                                              (leave-one-out, or with the note itself)
//        node model.js listen Piano.mf.C4   -> out/Piano.mf.C4.model.wav (the recording, then the model's note)

import {DYNS, buildModel, listenNote, tableAt as pluckedTableAt, scoreNotes, synthesize} from '../gmodel.js';
import {SR, findOnset, noteName, noteNumber, pitchNumber} from '../dsp.js';
import {analyzeNote, keptPartials, measureNoteKnock} from '../pluckedNote.js';
import {existsSync, mkdirSync, readFileSync, readdirSync, writeFileSync} from 'node:fs';
import {runScript, scriptContext} from '../script.js';
import {readWav} from '../wav.js';


// A note's table at a dynamic position (see ../gmodel.js) - the knock is measured from C3 up
export const tableAt = (model, note, position, options) => pluckedTableAt(model, note, position, {...options, 'knockLow': 48});

// Measure a recording's note - or null, if it's not its named note, nor a neighbor
export function measureNote(samples, dyn, labeled) {
    const analysis = analyzeNote(samples, labeled);
    // The note is the measured pitch's (a recording may be mislabeled), if it was measured
    const measured = noteNumber(analysis.f0);
    const away = Math.abs(measured - labeled);
    const note = away > 0.5 && away < 1.5 ? Math.round(measured) : labeled;
    if (Math.abs(measured - note) > 0.4 || analysis.partials.length === 0) { return {measured, 'row': null}; }
    const knock = note >= 48 ? measureNoteKnock(samples, analysis, analysis.f0) : null;
    return {measured, 'row': {
        note, dyn, 'cents': Math.round(1200 * Math.log2(analysis.f0 / (440 * 2 ** ((note - 69) / 12))) * 10) / 10, 'B': analysis.B,
        'partials': keptPartials(analysis.partials), 'knock': knock !== null && knock.decay < -80 ? knock : null
    }};
}


export function main([command, ...rest], context) {
    const {root, log} = scriptContext(context);
    const directory = `${root}/piano`;
    if (command === 'build') {
        const notes = [];
        for (const file of readdirSync(`${directory}/ref`).filter((n) => n.endsWith('.wav')).sort()) {
            const [, dyn, name] = file.split('.');
            const {measured, row} = measureNote(readWav(`${directory}/ref/${file}`), dyn, pitchNumber(name));
            if (row === null) { log('skip', file, measured.toFixed(2)); } else { notes.push(row); }
        }
        writeFileSync(`${directory}/model.json`, JSON.stringify(buildModel(notes, log)));
        return;
    }

    const model = JSON.parse(readFileSync(`${directory}/model.json`, 'utf-8'));
    // (a mislabeled recording's note has none of its own name)
    const recordingOf = ({note, dyn}, seconds) => {
        const path = `${directory}/ref/Piano.${dyn}.${noteName(note)}.wav`;
        if (!existsSync(path)) { return null; }
        const samples = readWav(path);
        const onset = findOnset(samples);
        return samples.slice(onset, onset + seconds * SR);
    };
    const synthesizeNote = ({note, dyn}, seconds, exclude) => synthesize(tableAt(model, note, DYNS.indexOf(dyn), {exclude}), note, seconds);
    if (command === 'score') { scoreNotes(model, recordingOf, (row, seconds) => synthesizeNote(row, seconds, rest[0] !== 'self'), 0, log); }
    if (command === 'listen') {
        mkdirSync(`${directory}/out`, {'recursive': true});
        for (const name of rest) {
            const [, dyn, pitch] = name.split('.');
            const row = {'note': pitchNumber(pitch), dyn};
            listenNote(`${directory}/out/${name}.model.wav`, recordingOf(row, 4), synthesizeNote(row, 4, true));
        }
    }
}
runScript(import.meta, main);
