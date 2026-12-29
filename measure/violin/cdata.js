// The violin's data (lib/instruments/violin.js) - for each note from G3 to E7, at pp, mf, and
// ff, the measurements of the recorded note that a player plays it as: on the string of the first position (see ../gmodel.js's
// stringOf), nearest in tune, and long enough (see ../heldData.js)
// usage: node cdata.js
import {recordedTable, writeHeld} from '../heldData.js';
import {runScript, scriptContext} from '../script.js';
import {STRINGS} from '../runs.js';
import {readFileSync} from 'node:fs';
import {stringOf} from '../gmodel.js';

const LOW = 55, HIGH = 100;

const DOC = `The violin's data - measurements of a real violin's bowed notes (the University of Iowa Electronic Music Studios'
Musical Instrument Samples - a violin, arco and without vibrato, each string's notes in turn, at three dynamics: pp, mf,
and ff), from which the library synthesizes its notes. Only the measurements are here - not the recordings. A note
is measured on the string that it's played on in the first position (the highest string whose open note is at or
below it).

- "low" - the lowest note's number (G3)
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
    const notes = JSON.parse(readFileSync(`${root}/violin/notes.json`, 'utf-8'));
    const table = recordedTable(notes, LOW, HIGH, log, (note) => STRINGS.violin[stringOf(note, STRINGS.violin)]);
    writeHeld('violin', DOC, LOW, table, {...rest, log});
}
runScript(import.meta, main);
