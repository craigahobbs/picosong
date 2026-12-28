// The whistle's data (lib/instruments/whistle.js) - the Versilian Community Sample Library's baroque soprano recorder's held
// notes (measured by ../heldTakes.js into notes.json), at one dynamic, as mf: each note from C4 to D7, interpolated by pitch
// between the recorded notes around it (a note below the lowest recorded note, C5, is the lowest's). Its pp and ff are its
// mf, moved by the measured flute's difference between the dynamics (see ../heldData.js's oneDynamicTable).
// usage: node wdata.js
import {oneDynamicTable, writeHeld} from '../heldData.js';
import {runScript, scriptContext} from '../script.js';
import {flute} from '../../lib/instruments/flute.js';
import {readFileSync} from 'node:fs';

const LOW = 60, HIGH = 98;

const DOC = `The whistle's data - measurements of a real fipple flute's held notes (the Versilian Community Sample Library's
recordings of a baroque soprano recorder, which are in the public domain - CC0: its notes from C5 to C7, at one
dynamic, as mf), from which the library synthesizes its notes. Only the measurements are here - not the
recordings. A note between the recorded notes is interpolated by pitch between the recorded notes around it, and a note
below the lowest recorded note (C5) is the lowest's. Its pp and ff are its mf with each harmonic's level, and its
noise, moved by the measured flute's difference between the dynamics.

- "low" - the lowest note's number (C4)
- "notes" - each note's, from the lowest: its measurements at pp, mf, and ff (see
  the harmonica's (lib/instruments/harmonica.js))`;


export function main(args, context) {
    const {root, log, ...rest} = scriptContext(context);
    const notes = JSON.parse(readFileSync(`${root}/whistle/notes.json`, 'utf-8'));
    writeHeld('whistle', DOC, LOW, oneDynamicTable(notes, LOW, HIGH, flute.data, log), {...rest, log});
}
runScript(import.meta, main);
