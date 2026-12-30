// The cello's data (lib/instruments/cello.js) - for each note from C2 to A5, at pp, mf, and ff, the measurements of the recorded
// note that a cellist plays it as: on the string of the first position (but for A3 to D#4 - see "playedOn"), nearest in
// tune, and long enough (see ../heldData.js) - each harmonic's level within a few decibels of its neighbors' (see
// "levelsEven")
// usage: node cdata.js
import {recordedTable, writeHeld} from '../heldData.js';
import {runScript, scriptContext} from '../script.js';
import {STRINGS} from '../runs.js';
import {noteFrequency} from '../dsp.js';
import {readFileSync} from 'node:fs';
import {stringOf} from '../gmodel.js';

const LOW = 36, HIGH = 81;

const DOC = `The cello's data - measurements of a real cello's bowed notes (the University of Iowa Electronic Music Studios'
Musical Instrument Samples - a cello, arco and without vibrato, each string's notes in turn, at three dynamics: pp, mf,
and ff), from which the library synthesizes its notes. Only the measurements are here - not the recordings. A note
is measured on the string that it's played on in the first position (the highest string whose open note is at or
below it) - but for A3 to D#4, which are the D string's, as a lyrical line is played. Each harmonic's level is within
8 dB of its neighbors' at its frequency (where a body's resonances are), and a note's fundamental from E4 is within
4 dB of its strongest harmonic.

- "low" - the lowest note's number (C2)
- "notes" - each note's, from the lowest: its measurements at pp, mf, and ff (a note that wasn't recorded at a dynamic
  is between the notes around it):
  - its harmonics' levels (dB, of the note's level) while the bow is drawn
  - its harmonics' attacks - when each harmonic is within 3 dB of its level (tenths of the note's attack)
  - its harmonics' fluctuations - how much each harmonic's level wavers (dB RMS)
  - its noise's first third-octave band (from 50 Hz)
  - its noise - the bow's - in each third-octave band from the first (dB RMS, of the note's level), while the bow is
    drawn, and at the note's attack`;


// A3 to D#4 are played on the D string, as a cellist plays a lyrical line: the A string's notes there, in the first
// position, are 5 to 11 dB brighter around 2 kHz than the D string's - a buzzy, louder register over the D string's notes
// below them. The D string's are as bright as the notes around them.
const {sulD, sulA} = STRINGS.cello;
const D_STRING_HIGH = 63;
const playedOn = (note) => (note >= sulA && note <= D_STRING_HIGH ? sulD : STRINGS.cello[stringOf(note, STRINGS.cello)]);

// Each harmonic's level is within LEVEL_LIMIT dB of its neighbors' (the median of the notes' NEIGHBORS each side, at the
// same dynamic) at its frequency. A cello's body resonances are at fixed frequencies, so a note's levels are near its
// neighbors' at each frequency - a take that isn't (D4's ff is 25 dB duller than the notes around it, on every string;
// C#5 to D#5 have a fundamental 13 dB weaker, and buzz) is a take, not the cello.
const LEVEL_LIMIT = 8, NEIGHBORS = 3;
export function levelsEven(levelsTable, low, log) {
    // A note's level at a frequency - between its harmonics' levels (in log frequency), within its harmonics
    const levelAt = (note, dyn, freq) => {
        const levels = levelsTable[note - low][dyn];
        const harmonic = freq / noteFrequency(note);
        if (harmonic < 1 || harmonic >= levels.length) { return null; }
        const lower = Math.floor(harmonic);
        const fraction = Math.log(harmonic / lower) / Math.log((lower + 1) / lower);
        return levels[lower - 1] * (1 - fraction) + levels[lower] * fraction;
    };
    const middle = (values) => {
        const sorted = values.toSorted((value1, value2) => value1 - value2), mid = sorted.length / 2;
        return sorted.length % 2 ? sorted[Math.floor(mid)] : (sorted[mid - 1] + sorted[mid]) / 2;
    };
    let changed = 0;
    const evened = levelsTable.map((row, ix) => row.map((levels, dyn) => levels.map((level, ixHarmonic) => {
        const note = low + ix, freq = (ixHarmonic + 1) * noteFrequency(note);
        const others = [];
        for (let away = 1; away <= NEIGHBORS; away++) {
            for (const other of [note - away, note + away]) {
                const otherLevel = other >= low && other < low + levelsTable.length ? levelAt(other, dyn, freq) : null;
                if (otherLevel !== null) { others.push(otherLevel); }
            }
        }
        if (others.length < NEIGHBORS) { return level; }
        const around = middle(others);
        const limited = Math.round(Math.min(Math.max(level, around - LEVEL_LIMIT), around + LEVEL_LIMIT));
        changed += limited !== level ? 1 : 0;
        return limited;
    })));
    log('levels limited', changed);
    return evened;
}

// A high note's fundamental (from E4, the A string's) is at most FUNDAMENTAL_BELOW dB below its strongest harmonic - its
// tone is its fundamental's. The takes of A#4 to D#5 (both strings') have a fundamental 12 to 16 dB weaker, and they're
// hollow and buzzy - nasal, a note poorly played.
const FUNDAMENTAL_FROM = 64, FUNDAMENTAL_BELOW = 4;
export function raiseFundamentals(levelsTable, low, log) {
    let raised = 0;
    for (const levels of levelsTable.slice(FUNDAMENTAL_FROM - low).flat()) {
        const least = Math.max(...levels) - FUNDAMENTAL_BELOW;
        if (levels[0] < least) { levels[0] = least; raised++; }
    }
    log('fundamentals raised', raised);
}


export function main(args, context) {
    const {root, log, ...rest} = scriptContext(context);
    const notes = JSON.parse(readFileSync(`${root}/cello/notes.json`, 'utf-8'));
    const table = recordedTable(notes, LOW, HIGH, log, playedOn);
    const levels = levelsEven(table.map((row) => row.map(([noteLevels]) => noteLevels)), LOW, log);
    raiseFundamentals(levels, LOW, log);
    writeHeld('cello', DOC, LOW, table.map((row, ix) => row.map(([, ...others], dyn) => [levels[ix][dyn], ...others])), {...rest, log});
}
runScript(import.meta, main);
