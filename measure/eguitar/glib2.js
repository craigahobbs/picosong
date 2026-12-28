// Write lib/instruments/electricGuitar.js - the electric guitar's model (model.json - see ../gmodel.js) compacted for the
// library (see ../pluckedNotes.js): every note D2-E6
// usage: node glib2.js
import {compactNotes, evenNotes, modelKnocks, referenceLevel, writePlucked} from '../pluckedNotes.js';
import {runScript, scriptContext} from '../script.js';
import {readFileSync} from 'node:fs';
import {tableAt} from '../gmodel.js';

const LOW = 38;
const HIGH = 88;
const FLOOR = 45;

// The pick's knock, quieter than it's measured (dB): measured between the partials, the recording's attack - the pick, and
// the string's first moments, whose partials aren't yet steady - is as loud as the note at ff. Synthesized as noise that
// fades over a tenth of a second, it was a clap with each note. Lowered, it's as far below the notes as the piano's
// hammer is below its notes.
const KNOCK_CORRECTION = -20;

const DOC = `The electric guitar's data - measurements of a real electric guitar's notes (Karoryfer Samples' Black And Green
Guitars, which is in the public domain - CC0: a Gretsch Anniversary, a hollow-body electric guitar, played clean, each
note from E2 to D6, at p, mf, and f, as pp, mf, and ff), from which the library synthesizes its notes. Only the
measurements are here - not the recordings. A note is tuned to equal temperament.

- "low" - the lowest note's number
- "notes" - each note's, from D2 (38) to E6 (88): its tuning ("cents" from equal temperament - zero), its string's
  inharmonicity ("B" - a partial n is at n * f * sqrt(1 + B * n * n)), and its partials at mf and at ff - for each
  partial, its number, its level at the note's start (dB), its first fade (dB per second), the knee (seconds) where its
  second fade (dB per second) starts - and its partials' levels at pp (they fade as mf's do). The notes below E2 are
  E2's, and the notes above D6 are D6's.
- "knocks" - the pluck's noise at pp, mf, and ff: its level ([dB at middle C, dB per semitone higher]), its "shape" (each
  third-octave band's level, from 50 Hz, relative to its 300-1000 Hz level), and its "decay" (dB per second) - its
  level is 20 dB below what's measured (as noise, the measured pick was a clap)
- "reference" - the level of the mf middle C's strongest partial (dB) - a note's samples are relative to it`;


export function main(args, context) {
    const {root, log, ...rest} = scriptContext(context);
    const model = JSON.parse(readFileSync(`${root}/eguitar/model.json`, 'utf-8'));
    const notes = compactNotes((note, position) => tableAt(model, note, position), LOW, HIGH, FLOOR);
    evenNotes(notes, LOW, log);
    const data = {'low': LOW, 'reference': referenceLevel(notes, LOW), 'knocks': modelKnocks(model, KNOCK_CORRECTION), notes};
    writePlucked('electricGuitar', DOC, data, {...rest, log});
}
runScript(import.meta, main);
