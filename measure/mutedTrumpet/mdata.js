// The muted trumpet's data (lib/instruments/mutedTrumpet.js) - VSCO 2 Community Edition's trumpet with a Harmon mute (CC0),
// its held notes (measured by ../heldTakes.js into notes.json): Bb3 to A5, soft (v1) and loud (v3), as pp and ff - its mf is
// between them. Each note from E3 to C6 is interpolated by pitch between the recorded notes around it (a note beyond them
// is the nearest's - see ../heldData.js).
// usage: node mdata.js
import {atNote, between, encodeTake, harmonicCount, takeRow, writeHeld} from '../heldData.js';
import {runScript, scriptContext} from '../script.js';
import {noteName} from '../dsp.js';
import {readFileSync} from 'node:fs';

const LOW = 52, HIGH = 84;

const DOC = `The muted trumpet's data - measurements of a real trumpet's held notes with a Harmon mute (VSCO 2 Community Edition's
recordings, which are in the public domain - CC0: its notes from Bb3 to A5, soft and loud, as pp and ff - its mf is
between them), from which the library synthesizes its notes. Only the measurements are here - not the recordings.
A note between the recorded notes is interpolated by pitch between the recorded notes around it, and a note beyond them
is the nearest's.

- "low" - the lowest note's number (E3)
- "notes" - each note's, from the lowest: its measurements at pp, mf, and ff (see
  the harmonica's (lib/instruments/harmonica.js))`;


export function main(args, context) {
    const {root, log, ...rest} = scriptContext(context);
    const notes = JSON.parse(readFileSync(`${root}/mutedTrumpet/notes.json`, 'utf-8')).toSorted((note1, note2) => note1.note - note2.note);
    const [soft, loud] = ['_v1_', '_v3_'].map((take) => notes.filter(({name}) => name.includes(take)));
    const table = [];
    for (let note = LOW; note <= HIGH; note++) {
        const [pp, ff] = [soft, loud].map((takes) => atNote(takes, note).take);
        table.push(takeRow([pp, between(pp, ff, 0.5), ff].map(
            (take) => encodeTake(take, Math.min(harmonicCount(note), take.levels.length))
        )));
    }
    log(`${noteName(LOW)}-${noteName(HIGH)} from`, soft.map(({note}) => noteName(note)).join(' '));
    writeHeld('mutedTrumpet', DOC, LOW, table, {...rest, log});
}
runScript(import.meta, main);
