// The harmonica's data (lib/instruments/harmonica.js) - for each note from C3 to C7, at pp, mf, and ff, its measurements: the
// Hohner Special 20s' (C and F) held notes (notes.json - see ../heldTakes.js) - soft (pp), normal (mf), and accented (ff) -
// interpolated by pitch between the recorded notes around it (see ../heldData.js). A note below the Special 20s' lowest (C4
// - F4 at ff, whose accented takes are the F harp's) is that lowest note changed as the Hohner Super 64's (a chromatic
// harmonica, recorded from C3) changes from it to the note - its harmonics' levels and its noise - so that the two
// harmonicas join there.
// usage: node hdata.js
import {atNote, encodeTake, harmonicCount, takeNames, takeRow, writeHeld} from '../heldData.js';
import {runScript, scriptContext} from '../script.js';
import {noteName} from '../dsp.js';
import {readFileSync} from 'node:fs';

const LOW = 48, HIGH = 96;

// The dynamics' takes - the Special 20s', and the Super 64's
const ARTICULATIONS = {'pp': ['Soft', 'Normal'], 'mf': ['Normal', 'Normal'], 'ff': ['Accented', 'Accented']};

const DOC = `The harmonica's data - measurements of a real harmonica's held notes (the Versilian Community Sample Library's
recordings of Hohner Special 20 diatonic harmonicas in C and in F, which are in the public domain - CC0: their blow
notes, soft, normal, and accented), from which the library synthesizes its notes. Only the measurements are here
- not the recordings. A note between the recorded notes is interpolated by pitch between the recorded notes around it,
and a note below the lowest recorded note (C4 - F4 at ff) is the lowest's, its harmonics' levels and its noise changed
as a Hohner Super 64's (a chromatic harmonica, recorded from C3) change from the lowest note to the note.

- "low" - the lowest note's number (C3)
- "notes" - each note's, from the lowest: its measurements at pp (soft), mf (normal), and ff (accented):
  - its harmonics' levels (dB, of the note's level) while it's blown
  - its harmonics' attacks - when each harmonic is within 3 dB of its level (tenths of the note's attack)
  - its harmonics' fluctuations - how much each harmonic's level wavers (dB RMS)
  - its noise's first third-octave band (from 50 Hz)
  - its noise - the breath's - in each third-octave band from the first (dB RMS, of the note's level), while it's
    blown, and at the note's attack`;


// A note below the Special 20s' lowest - its lowest's measurements, with the Super 64's levels and noise as they change
// from the lowest note to the note (a level or a band that either doesn't have is the Special 20's). Its levels are of
// the note's, so they're shifted to sum as its lowest's do, and its noise with them.
const powerOf = (levels) => 10 * Math.log10(levels.reduce((sum, level) => sum + 10 ** (level / 10), 0));
export function lowered(take, low, lowAtNote) {
    const isLevel = (value) => value !== undefined && value !== null && value > -99;
    const change = (key) => take[key].map((value, ix) => (
        value !== null && isLevel(low[key][ix]) && isLevel(lowAtNote[key][ix]) ? value + lowAtNote[key][ix] - low[key][ix] : value
    ));
    const levels = change('levels');
    const shift = powerOf(take.levels) - powerOf(levels);
    const shifted = (values) => values.map((value) => (isLevel(value) ? value + shift : value));
    return {...take, 'levels': shifted(levels), 'noise': shifted(change('noise')), 'attackNoise': shifted(change('attackNoise'))};
}


export function main(args, context) {
    const {root, log, ...rest} = scriptContext(context);
    const notes = JSON.parse(readFileSync(`${root}/harmonica/notes.json`, 'utf-8'))
        .filter((take) => take.kind === 'Sustains').toSorted((take1, take2) => take1.note - take2.note);
    const report = [];
    const table = [];
    for (let note = LOW; note <= HIGH; note++) {
        table.push(takeRow(Object.entries(ARTICULATIONS).map(([dynamic, [articulation, lowArticulation]]) => {
            const recorded = notes.filter((take) => take.harp.startsWith('Special20') && take.articulation === articulation);
            let {take, below, above} = atNote(recorded, note);
            if (note < recorded[0].note) {
                const lowRecorded = notes.filter((other) => other.harp === 'Super64' && other.articulation === lowArticulation);
                const lowAt = atNote(lowRecorded, note);
                take = lowered(take, atNote(lowRecorded, recorded[0].note).take, lowAt.take);
                ({below, above} = lowAt);
            }
            report.push(`${noteName(note)}.${dynamic}:${takeNames(below, above)}`);
            return encodeTake(take, harmonicCount(note));
        })));
    }
    log(report.join(' '));
    writeHeld('harmonica', DOC, LOW, table, {...rest, log});
}
runScript(import.meta, main);
