// Write lib/instruments/uprightBass.js - the double bass's model (model.json - see ../gmodel.js) compacted for the library (see
// ../pluckedNotes.js): every note C1-C4
// usage: node glib.js
import {compactNotes, evenNotes, folderKnocks, referenceLevel, writePlucked} from '../pluckedNotes.js';
import {runScript, scriptContext} from '../script.js';
import {readFileSync} from 'node:fs';
import {tableAt} from '../gmodel.js';

const LOW = 24;
const HIGH = 60;
const FLOOR = 50;

const DOC = `The double bass's data - measurements of a real double bass's plucked notes (the University of Iowa Electronic Music
Studios' Musical Instrument Samples - a double bass, pizzicato, each string's notes in turn, at three dynamics: pp, mf,
and ff), from which the library synthesizes its notes. Only the measurements are here - not the recordings. A note
is measured on the string that it's played on in the first position (the highest string whose open note is at or
below it), and it's tuned to equal temperament.

- "low" - the lowest note's number
- "notes" - each note's, from C1 (24) to C4 (60): its tuning ("cents" from equal temperament - zero), its string's
  inharmonicity ("B" - a partial n is at n * f * sqrt(1 + B * n * n)), and its partials at mf and at ff - for each
  partial, its number, its level at the note's start (dB), its first fade (dB per second), the knee (seconds) where its
  second fade (dB per second) starts - and its partials' levels at pp (they fade as mf's do). The notes below E1 are
  E1's.
- "knocks" - the pluck's noise at pp, mf, and ff: each has the "notes" that it's measured from (the lowest and the
  highest), and its third-octave bands' (from 50 Hz) "levels" at middle C (dB), their "slopes" (dB per semitone
  higher), and their "fades" (dB per second)
- "reference" - the level of the mf middle C's strongest partial (dB) - a note's samples are relative to it`;


export function main(args, context) {
    const {root, log, ...rest} = scriptContext(context);
    const model = JSON.parse(readFileSync(`${root}/bass/model.json`, 'utf-8'));
    const notes = compactNotes((note, position) => tableAt(model, note, position), LOW, HIGH, FLOOR);
    evenNotes(notes, LOW, log);
    const data = {'low': LOW, 'reference': referenceLevel(notes, LOW), 'knocks': folderKnocks(root, 'bass'), notes};
    writePlucked('uprightBass', DOC, data, {...rest, log});
}
runScript(import.meta, main);
