// Write lib/instruments/guitar.js - the guitar's model (model.json - see ../gmodel.js) compacted for the library (see
// ../pluckedNotes.js): every note D2-C6, and the ff partials of the notes whose ff recordings can't be used
// usage: node glib.js
import {compactNotes, evenNotes, folderKnocks, referenceLevel, writePlucked} from '../pluckedNotes.js';
import {runScript, scriptContext} from '../script.js';
import {mean} from '../dsp.js';
import {readFileSync} from 'node:fs';
import {tableAt} from '../gmodel.js';

const LOW = 38;
const HIGH = 84;
const FLOOR = 50;

// A note's mf partials, brightened as other notes' ff partials are brighter than their mf partials - each partial by the
// mean of its difference in those notes
const partialNumbers = (partials) => partials.filter((value, ix) => ix % 5 === 0);
function brightened(partials, others) {
    const differences = new Map(partialNumbers(partials).map((n) => [n, []]));
    for (const [, , mf, ff] of others) {
        const ffNumbers = partialNumbers(ff);
        partialNumbers(mf).forEach((n, ix) => {
            const ixFf = ffNumbers.indexOf(n);
            if (ixFf !== -1) { differences.get(n)?.push(ff[5 * ixFf + 1] - mf[5 * ix + 1]); }
        });
    }
    return partials.map((value, ix) => (
        ix % 5 === 1 && differences.get(partials[ix - 1]).length ? value + Math.round(mean(differences.get(partials[ix - 1]))) : value
    ));
}

// The ff recordings from A5 up are nearly pure tones (a fundamental, and little else - a loud high note is a beep), so
// those notes' ff partials are their mf partials, brightened as the ff notes from C5 to G#5 are.
//
// A few ff recordings are misread - far quieter than their notes' mf recordings (a loud pluck is never quieter), and
// mostly their high partials: G3's strongest partial is its seventeenth, a ting at the note's start. They're weak takes,
// which the model leaves out (see ../gmodel.js's modelRows) - a note that the model has at mf, and not at ff. Those notes'
// ff partials are their mf partials, brightened as the good ff notes within a fifth of them are.
const BEEP = 81, BRIGHT = [72, 80];
export function brightenNotes(notes, model, log) {
    const between = (from, to) => notes.slice(Math.max(from, LOW) - LOW, to - LOW + 1);
    for (const note of between(BEEP, HIGH)) { note[3] = brightened(note[2], between(...BRIGHT)); }
    const taken = (dyn) => model.notes.filter((row) => row.dyn === dyn).map((row) => row.note);
    const [mfTaken, ffTaken] = [taken('mf'), taken('ff')];
    const misread = between(LOW, BEEP - 1).filter((note) => {
        const number = notes.indexOf(note) + LOW;
        return mfTaken.includes(number) && !ffTaken.includes(number);
    });
    for (const note of misread) {
        const number = notes.indexOf(note) + LOW;
        const near = between(number - 7, Math.min(number + 7, BEEP - 1)).filter((other) => !misread.includes(other));
        note[3] = brightened(note[2], near);
        // The pp partials are those that have a fade - now only mf's
        const faded = partialNumbers(note[2]);
        note[4] = note[4].filter((value, ix) => faded.includes(note[4][ix - (ix % 2)]));
    }
    log('misread ff', misread.map((note) => notes.indexOf(note) + LOW).join(' '));
}

const DOC = `The guitar's data - measurements of a real guitar's notes (the University of Iowa Electronic Music Studios' Musical
Instrument Samples - a guitar, each string's notes in turn, recorded close, at three dynamics: pp, mf, and ff), from
which the library synthesizes its notes. Only the measurements are here - not the recordings. A note is measured on
the string that it's played on in the first position (the highest string whose open note is at or below it), and it's
tuned to equal temperament (the recordings' guitar was tuned a little flat).

- "low" - the lowest note's number
- "notes" - each note's, from D2 (38) to C6 (84): its tuning ("cents" from equal temperament - zero), its string's
  inharmonicity ("B" - a partial n is at n * f * sqrt(1 + B * n * n)), and its partials at mf and at ff - for each
  partial, its number, its level at the note's start (dB), its first fade (dB per second), the knee (seconds) where its
  second fade (dB per second) starts - and its partials' levels at pp (they fade as mf's do). The notes below E2 are
  E2's, and the notes above the measured ones are the highest's. The ff recordings from A5 up are nearly pure tones (a
  fundamental, and little else), so those notes' ff partials are their mf partials, brightened as the ff notes from C5
  to G#5 are brighter than their mf notes. So are the ff partials of the notes whose ff recordings are misread (C3,
  G3, A#3, and D#4 - far quieter than the ff notes around them), brightened as the ff notes near them are. A note
  whose recording is a weak take (far quieter than the notes around it, at its dynamic) is between the notes around it.
- "knocks" - the pluck's noise at pp, mf, and ff: each has the "notes" that it's measured from (the lowest and the
  highest), and its third-octave bands' (from 50 Hz) "levels" at middle C (dB), their "slopes" (dB per semitone
  higher), and their "fades" (dB per second)
- "reference" - the level of the mf middle C's strongest partial (dB) - a note's samples are relative to it`;


export function main(args, context) {
    const {root, log, ...rest} = scriptContext(context);
    const model = JSON.parse(readFileSync(`${root}/guitar/model.json`, 'utf-8'));
    const notes = compactNotes((note, position) => tableAt(model, note, position), LOW, HIGH, FLOOR);
    evenNotes(notes, LOW, log);
    brightenNotes(notes, model, log);
    const data = {'low': LOW, 'reference': referenceLevel(notes, LOW), 'knocks': folderKnocks(root, 'guitar'), notes};
    writePlucked('guitar', DOC, data, {...rest, log});
}
runScript(import.meta, main);
