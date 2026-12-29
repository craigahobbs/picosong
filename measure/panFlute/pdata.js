// The pan flute's data (lib/instruments/panFlute.js) - timohanes' pan pipe's held notes on Freesound (fetched by ../fetch.js,
// measured by ../heldTakes.js into notes.json: node ../heldTakes.js panFlute dl/*.wav), at one dynamic, as mf: each note from
// G3 to G6, interpolated by pitch between the recorded notes around it (a note below the lowest recorded note, G4, is the
// lowest's, and a note above the highest, C6, the highest's). Its pp and ff are its mf, moved by the measured flute's
// difference between the dynamics (see ../heldData.js's oneDynamicTable).
// usage: node pdata.js
import {oneDynamicTable, writeHeld} from '../heldData.js';
import {runScript, scriptContext} from '../script.js';
import {flute} from '../../lib/instruments/flute.js';
import {readFileSync} from 'node:fs';

const LOW = 55, HIGH = 91;

const DOC = `The pan flute's data - measurements of a real pan pipe's held notes (timohanes' recordings on Freesound, which are
in the public domain - CC0: a diatonic pan pipe's long tones, G4 to C6, at one dynamic, as mf), from which the library
synthesizes its notes. Only the measurements are here - not the recordings. A note between the recorded notes is
interpolated by pitch between the recorded notes around it, a note below the lowest recorded note (G4) is the
lowest's, and a note above the highest (C6) is the highest's. A pan pipe is stopped, so its odd harmonics are its
strongest. Its pp and ff are its mf with each harmonic's level, and its noise, moved by the measured flute's
difference between the dynamics.

- "low" - the lowest note's number (G3)
- "notes" - each note's, from the lowest: its measurements at pp, mf, and ff (see
  the harmonica's (lib/instruments/harmonica.js))`;


export function main(args, context) {
    const {root, log, ...rest} = scriptContext(context);
    const notes = JSON.parse(readFileSync(`${root}/panFlute/notes.json`, 'utf-8'));
    writeHeld('panFlute', DOC, LOW, oneDynamicTable(notes, LOW, HIGH, flute.data, log), {...rest, log});
}
runScript(import.meta, main);
