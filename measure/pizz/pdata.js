// Write lib/instruments/pizzicato.js - the pizzicato strings' models (<name>/model.json - see ../gmodel.js) compacted for the
// library (see ../pluckedNotes.js): every note C2-C6 - the cello's below G3, the viola's below G4, and the violin's from G4
// (as the string section's) - its loudness evened out across the three instruments' joins, too. Each instrument's
// knock is its own, fitted to the plucks that the library plays of it - its measured notes (<name>/raw.json) in its range
// (the cello's, alone, was far too loud for the violin's notes, and the three's, fitted together, too quiet for the viola's).
// usage: node pdata.js
import {buildModel, modelRows, tableAt} from '../gmodel.js';
import {compactNotes, evenNotes, modelKnocks, referenceLevel, writePlucked} from '../pluckedNotes.js';
import {runScript, scriptContext} from '../script.js';
import {readFileSync} from 'node:fs';

const LOW = 36;
const HIGH = 84;
const FLOOR = 50;
const NAMES = ['cello', 'viola', 'violin'];

const DOC = `The pizzicato strings' data - measurements of real string instruments' plucked notes (the University of Iowa
Electronic Music Studios' Musical Instrument Samples - a cello, a viola, and a violin, pizzicato, each string's notes
in turn, at three dynamics: pp, mf, and ff), from which the library synthesizes its notes. Only the measurements
are here - not the recordings. A note is the cello's below G3, the viola's below G4, and the violin's from G4, measured
on the string that it's played on in the first position (the highest string whose open note is at or below it), and
tuned to equal temperament; a note that wasn't recorded is between the recorded notes around it.

- "low" - the lowest note's number
- "notes" - each note's, from C2 (36) to C6 (84): its tuning ("cents" from equal temperament - zero), its string's
  inharmonicity ("B" - a partial n is at n * f * sqrt(1 + B * n * n)), and its partials at mf and at ff - for each
  partial, its number, its level at the note's start (dB), its first fade (dB per second), the knee (seconds) where its
  second fade (dB per second) starts - and its partials' levels at pp (they fade as mf's do)
- "knocks" - each instrument's pluck's noise (the cello's, the viola's, and the violin's), at pp, mf, and ff: its level
  ([dB at middle C, dB per semitone higher]), its "shape" (each third-octave band's level, from 50 Hz, relative to its
  300-1000 Hz level), and its "decay" (dB per second)
- "reference" - the level of the mf middle C's strongest partial (dB) - a note's samples are relative to it`;


export function main(args, context) {
    const {root, log, ...rest} = scriptContext(context);
    const readJSON = (name, file) => JSON.parse(readFileSync(`${root}/pizz/${name}/${file}`, 'utf-8'));
    const instrumentOf = (note) => (note < 55 ? 'cello' : note < 67 ? 'viola' : 'violin');
    // The takes above the library's highest note aren't used - at the top of a violin's E string a pluck hardly rings, and
    // few of its takes are kept, so a note that's missing below them is its nearest note below
    const played = (model) => ({...model, 'notes': model.notes.filter(({note}) => note <= HIGH)});
    const models = Object.fromEntries(NAMES.map((name) => [name, played(readJSON(name, 'model.json'))]));
    const notes = compactNotes((note, position) => tableAt(models[instrumentOf(note)], note, position), LOW, HIGH, FLOOR);
    evenNotes(notes, LOW, log);
    const knocks = NAMES.map((name) => {
        const plucks = modelRows(readJSON(name, 'raw.json'), `pizz/${name}`).filter(({note}) => (
            note >= LOW && note <= HIGH && instrumentOf(note) === name
        ));
        return modelKnocks(buildModel(plucks, log));
    });
    const data = {'low': LOW, 'reference': referenceLevel(notes, LOW), knocks, notes};
    writePlucked('pizzicato', DOC, data, {...rest, log});
}
runScript(import.meta, main);
