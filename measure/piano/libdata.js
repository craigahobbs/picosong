// Compact the model for the library (see ../pluckedNotes.js) -> pianoData.<floor>.json - every note A0-C8, its partials more
// than "floor" dB below the note's strongest dropped
// usage: node libdata.js [<floor - 50>]
import {compactNotes, evenNotes} from '../pluckedNotes.js';
import {readFileSync, writeFileSync} from 'node:fs';
import {runScript, scriptContext} from '../script.js';
import {tableAt} from './model.js';

const LOW = 21;
const HIGH = 108;


export function main([floorText = '50'], context) {
    const {root, log} = scriptContext(context);
    const model = JSON.parse(readFileSync(`${root}/piano/model.json`, 'utf-8'));
    const notes = compactNotes((note, position) => tableAt(model, note, position), LOW, HIGH, Number(floorText));
    evenNotes(notes, LOW, log);
    const text = JSON.stringify({notes, 'knocks': model.knocks});
    writeFileSync(`${root}/piano/pianoData.${floorText}.json`, text);
    const partials = (ix) => notes.reduce((sum, note) => sum + note[ix].length / 5, 0);
    log('floor', floorText, 'bytes', text.length, 'partials mf', partials(2), 'ff', partials(3));
}
runScript(import.meta, main);
