// The pipe organ's data (lib/instruments/pipeOrgan.js) - for each note from C2 to C7, at pp, mf, and ff, its measurements: the
// pipe organ's held notes (notes.json - see takes.js) - its quiet registration (a stopped flute) as pp, and its loud (a
// principal chorus, with a 16' from middle C) as mf and ff - interpolated by pitch between the recorded notes around it (see
// ../heldData.js). Its harmonics are of half the note's frequency: the 8' tones are the even ones, and the 16' tones the
// odd. The quiet registration's lowest three notes are left out (two are 15-25 dB quieter than the others, and the third is
// its third harmonic's) - its lowest recorded note above them is its lowest.
// usage: node pdata.js
import {atNote, encodeTake, harmonicCount, takeNames, takeRow, writeHeld} from '../heldData.js';
import {noteFrequency, noteName} from '../dsp.js';
import {runScript, scriptContext} from '../script.js';
import {readFileSync} from 'node:fs';

const LOW = 36, HIGH = 96, QUIET_LOW = 45;
const REGISTRATIONS = {'pp': 'quiet', 'mf': 'loud', 'ff': 'loud'};

// A harmonic's fluctuation is at most a decibel - the loud registration's harmonics waver 1 to 5 dB in their recordings,
// as its ranks' pipes beat together slowly (and the church with them), which the synthesizer's fast random wavering would
// spread around each harmonic. Its noise has no bias.
const OPTIONS = {'noiseBias': 0, 'fastMax': 1};

const DOC = `The pipe organ's data - measurements of a real pipe organ's held notes (the Versilian Community Sample Library's
recordings of a pipe organ, sampled by Simon Dalzell of Ivy Audio, which are in the public domain - CC0: its third
manual's quiet registration, a stopped flute, and its loud, a principal chorus with a 16' from middle C), from which
the library synthesizes its notes. Only the measurements are here - not the recordings. The recordings are every
third note; a note between them is interpolated by pitch between the recorded notes around it, and a note below the
lowest recorded note (C2) is the lowest's. A note's harmonics are of half its frequency - its 8' pipes' tones are the
even harmonics, and its 16' pipes' (an octave below the note) the odd.

- "low" - the lowest note's number (C2)
- "notes" - each note's, from the lowest: its measurements at pp (the quiet registration), mf, and ff (the loud):
  - its harmonics' levels (dB, of the note's level) while it's held
  - its harmonics' attacks - when each harmonic is within 3 dB of its level (tenths of the note's attack)
  - its harmonics' fluctuations - how much each harmonic's level wavers (dB RMS)
  - its noise's first third-octave band (from 50 Hz)
  - its noise - the wind's - in each third-octave band from the first (dB RMS, of the note's level), while it's
    held, and at the note's attack`;


export function main(args, context) {
    const {root, log, ...rest} = scriptContext(context);
    const notes = JSON.parse(readFileSync(`${root}/porgan/notes.json`, 'utf-8'))
        .filter((take) => !take.pedal && !(take.registration === 'quiet' && take.note < QUIET_LOW))
        .toSorted((take1, take2) => take1.note - take2.note);
    const report = [];
    const table = [];
    for (let note = LOW; note <= HIGH; note++) {
        const row = Object.entries(REGISTRATIONS).map(([dynamic, registration]) => {
            const {take, below, above} = atNote(notes.filter((other) => other.registration === registration), note, OPTIONS);
            report.push(`${noteName(note)}.${dynamic}:${takeNames(below, above)}`);
            return encodeTake(take, harmonicCount(note, 96, noteFrequency(note) / 2));
        });
        // the note's harmonics are to the last that's within 60 dB of the note's level at any dynamic (the synthesizer leaves
        // out those below)
        table.push(takeRow(row, (fewest) => Math.max(...fewest.map(([levels]) => levels.findLastIndex((level) => level >= -60) + 1))));
    }
    log(report.join(' '));
    writeHeld('pipeOrgan', DOC, LOW, table, {...rest, log});
}
runScript(import.meta, main);
