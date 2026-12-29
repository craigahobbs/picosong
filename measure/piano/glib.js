// Write lib/instruments/piano.js's data - the piano's model (model.json - see ../gmodel.js) compacted for the library (see
// ../pluckedNotes.js): every note A0-C8
// usage: node glib.js
import {compactNotes, evenNotes, folderKnocks, referenceLevel, writePlucked} from '../pluckedNotes.js';
import {runScript, scriptContext} from '../script.js';
import {readFileSync} from 'node:fs';
import {tableAt} from '../gmodel.js';

const LOW = 21;
const HIGH = 108;
const FLOOR = 50;

const DOC = `The piano's data - measurements of a real piano's notes (the University of Iowa Electronic Music Studios' Musical
Instrument Samples - a Steinway & Sons model B, recorded close, at three dynamics: pp, mf, and ff), from which
the library synthesizes its notes. Only the measurements are here - not the recordings.

- "low" - the lowest note's number
- "notes" - each note's, from A0 (21) to C8 (108): its tuning ("cents" from equal temperament - a piano's octaves are
  stretched), its strings' inharmonicity ("B" - a partial n is at n * f * sqrt(1 + B * n * n)), and its partials at mf and
  at ff - for each partial, its number, its level at the note's start (dB), its first fade (dB per second), the knee
  (seconds) where its second fade (dB per second) starts - and its partials' levels at pp (they fade as mf's do)
- "knocks" - the hammer's knock at pp, mf, and ff: each has the "notes" that it's measured from (the lowest and the
  highest), and its third-octave bands' (from 50 Hz) "levels" at middle C (dB), their "slopes" (dB per semitone
  higher), and their "fades" (dB per second)
- "reference" - the level of the mf middle C's strongest partial (dB) - a note's samples are relative to it`;


export function main(args, context) {
    const {root, log, ...rest} = scriptContext(context);
    const model = JSON.parse(readFileSync(`${root}/piano/model.json`, 'utf-8'));
    const notes = compactNotes((note, position) => tableAt(model, note, position), LOW, HIGH, FLOOR);
    evenNotes(notes, LOW, log);
    const data = {'low': LOW, 'reference': referenceLevel(notes, LOW), 'knocks': folderKnocks(root, 'piano'), notes};
    writePlucked('piano', DOC, data, {...rest, log});
}
runScript(import.meta, main);
