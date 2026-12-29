// Write lib/instruments/banjo.js - the banjo's model (model.json - see ../gmodel.js) compacted for the library (see
// ../pluckedNotes.js): every note C3-D6, its damped notes' fades as its other notes'
// usage: node blib.js
import {compactNotes, evenNotes, folderKnocks, referenceLevel, writePlucked} from '../pluckedNotes.js';
import {runScript, scriptContext} from '../script.js';
import {levelAt} from '../fades.js';
import {median} from '../dsp.js';
import {readFileSync} from 'node:fs';
import {tableAt} from '../gmodel.js';

const LOW = 48;
const HIGH = 86;
const FLOOR = 45;

// A note whose partials fade far faster than the banjo's notes do is a damped string's (the recording's B3 to G4 fade in
// a fifth of a second, between notes that ring for a second or more): its fades are scaled to the notes' typical fade
// (the median of the measured notes' - B4's and below - that aren't damped), and its knees the other way (as the
// instrument's "decay" is)
const MEASURED_HIGH = 71;
const DAMPED_RATIO = 1.25;
const FADE_SECONDS = 0.3;
const loudestFade = ([, , flat]) => {
    const partials = [];
    for (let k = 0; k < flat.length; k += 5) { partials.push(flat.slice(k, k + 5)); }
    return median(partials.sort((p, q) => q[1] - p[1]).slice(0, 3).map((p) => (levelAt(p, FADE_SECONDS) - p[1]) / FADE_SECONDS));
};
function evenFades(notes, log) {
    const measuredFades = notes.slice(0, MEASURED_HIGH - LOW + 1).map(loudestFade);
    const allFade = median(measuredFades);
    const typicalFade = median(measuredFades.filter((fade) => fade >= DAMPED_RATIO * allFade));
    const damped = [];
    notes.forEach((note, ix) => {
        const fade = loudestFade(note);
        if (fade < DAMPED_RATIO * typicalFade) {
            const scale = typicalFade / fade;
            damped.push(ix + LOW);
            for (const flat of [note[2], note[3]]) {
                for (let j = 0; j < flat.length; j += 5) {
                    flat[j + 2] = Math.round(flat[j + 2] * scale * 10) / 10;
                    flat[j + 3] = Math.round(flat[j + 3] / scale * 100) / 100;
                    flat[j + 4] = Math.round(flat[j + 4] * scale * 10) / 10;
                }
            }
        }
    });
    log('typical fade', typicalFade, 'damped notes', damped.join(' '));
}

const DOC = `The banjo's data - measurements of a real banjo's notes (itsclipping's guitar banjo, which is in the public domain -
CC0: an SX six-string banjo - a banjo's head and body, with a guitar's neck - each note from D#2 to B4, at one dynamic,
as mf), from which the library synthesizes its notes. Only the measurements are here - not the recordings. A note
is tuned to equal temperament. Its pp and ff are its mf, each partial's level moved by a measured guitar's difference
between the dynamics (see lib/instruments/electricGuitar.js).

- "low" - the lowest note's number
- "notes" - each note's, from C3 (48) to D6 (86): its tuning ("cents" from equal temperament - zero), its string's
  inharmonicity ("B" - a partial n is at n * f * sqrt(1 + B * n * n)), and its partials at mf and at ff - for each
  partial, its number, its level at the note's start (dB), its first fade (dB per second), the knee (seconds) where its
  second fade (dB per second) starts - and its partials' levels at pp (they fade as mf's do). The notes above B4 are
  B4's.
- "knocks" - the pluck's noise at pp, mf, and ff: each has the "notes" that it's measured from (the lowest and the
  highest), and its third-octave bands' (from 50 Hz) "levels" at middle C (dB), their "slopes" (dB per semitone
  higher), and their "fades" (dB per second)
- "reference" - the level of the mf middle C's strongest partial (dB) - a note's samples are relative to it`;


export function main(args, context) {
    const {root, log, ...rest} = scriptContext(context);
    const model = JSON.parse(readFileSync(`${root}/banjo/model.json`, 'utf-8'));
    const notes = compactNotes((note, position) => tableAt(model, note, position), LOW, HIGH, FLOOR);
    evenFades(notes, log);
    evenNotes(notes, LOW, log);
    const data = {'low': LOW, 'reference': referenceLevel(notes, LOW), 'knocks': folderKnocks(root, 'banjo'), notes};
    writePlucked('banjo', DOC, data, {...rest, log});
}
runScript(import.meta, main);
