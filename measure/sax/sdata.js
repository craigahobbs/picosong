// The saxophone's data (lib/instruments/saxophone.js) - for each note from Db3 to Ab5, at pp, mf, and ff, the measurements of
// the recorded note nearest in tune and long enough (see ../heldData.js)
// usage: node sdata.js
import {recordedTable, writeHeld} from '../heldData.js';
import {runScript, scriptContext} from '../script.js';
import {readFileSync} from 'node:fs';

const LOW = 49, HIGH = 80;

const DOC = `The saxophone's data - measurements of a real saxophone's notes (the University of Iowa Electronic Music Studios'
Musical Instrument Samples - an alto saxophone, without vibrato, its notes in turn, at three dynamics: pp, mf, and
ff), from which the library synthesizes its notes. Only the measurements are here - not the recordings.

- "low" - the lowest note's number (Db3)
- "notes" - each note's, from the lowest: its measurements at pp, mf, and ff (a note that wasn't recorded at a dynamic
  is between the notes around it):
  - its harmonics' levels (dB, of the note's level) while it's blown
  - its harmonics' attacks - when each harmonic is within 3 dB of its level (tenths of the note's attack)
  - its harmonics' fluctuations - how much each harmonic's level wavers (dB RMS)
  - its noise's first third-octave band (from 50 Hz)
  - its noise - the breath's - in each third-octave band from the first (dB RMS, of the note's level), while it's
    blown, and at the note's attack`;


export function main(args, context) {
    const {root, log, ...rest} = scriptContext(context);
    const notes = JSON.parse(readFileSync(`${root}/sax/notes.json`, 'utf-8'));
    writeHeld('saxophone', DOC, LOW, recordedTable(notes, LOW, HIGH, log), {...rest, log});
}
runScript(import.meta, main);
