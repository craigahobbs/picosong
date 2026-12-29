// The viola's data (lib/instruments/strings.js - the string section's violas) - for each note from C3 to C6, at pp, mf, and
// ff, the measurements of the recorded note that a player plays it as: on the string of the first position (see ../gmodel.js's
// stringOf), nearest in tune, and long enough (see ../heldData.js)
// usage: node cdata.js
import {recordedTable, writeHeld} from '../heldData.js';
import {runScript, scriptContext} from '../script.js';
import {STRINGS} from '../runs.js';
import {readFileSync} from 'node:fs';
import {stringOf} from '../gmodel.js';

const LOW = 48, HIGH = 84;

const DOC = `The viola's data - measurements of a real viola's bowed notes (the University of Iowa Electronic Music Studios'
Musical Instrument Samples - a viola, arco and without vibrato, each string's notes in turn, at three dynamics: pp, mf,
and ff), from which the library synthesizes its notes. Only the measurements are here - not the recordings. A note
is measured on the string that it's played on in the first position (the highest string whose open note is at or
below it).

- "low" - the lowest note's number (C3)
- "notes" - each note's, from the lowest: its measurements at pp, mf, and ff (a note that wasn't recorded at a dynamic
  is between the notes around it):
  - its harmonics' levels (dB, of the note's level) while the bow is drawn
  - its harmonics' attacks - when each harmonic is within 3 dB of its level (tenths of the note's attack)
  - its harmonics' fluctuations - how much each harmonic's level wavers (dB RMS)
  - its noise's first third-octave band (from 50 Hz)
  - its noise - the bow's - in each third-octave band from the first (dB RMS, of the note's level), while the bow is
    drawn, and at the note's attack`;


export function main(args, context) {
    const {root, log, ...rest} = scriptContext(context);
    const notes = JSON.parse(readFileSync(`${root}/viola/notes.json`, 'utf-8'));
    const table = recordedTable(notes, LOW, HIGH, log, (note) => STRINGS.viola[stringOf(note, STRINGS.viola)]);
    writeHeld('strings', DOC, LOW, table, {...rest, log}, 'violaData');
}
runScript(import.meta, main);
