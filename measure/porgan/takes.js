// Measure the pipe organ's recordings' notes -> notes.json - each one's level, attack, length, and harmonics
// usage: node takes.js <a note's WAV> ...
//
// The takes are named an octave below their 8' pitch, and the loud registration's 16' sounds an octave below that - so a
// take is measured at its name's pitch (its 8' tones are the even harmonics, and its 16' tones the odd - twice as many
// harmonics as another instrument's), and its note is an octave above.

import {analyzeNote, keptNote} from '../heldNote.js';
import {noteFrequency, pitchNumber} from '../dsp.js';
import {runScript, scriptContext} from '../script.js';
import {takeLine, takeSpan} from '../heldTakes.js';
import {basename} from 'node:path';
import {readWav} from '../wav.js';
import {writeFileSync} from 'node:fs';


export function main(paths, context) {
    const {root, log} = scriptContext(context);
    const all = paths.map((path) => {
        // Rode_Man3Open_C4 (loud), NT5_Man3Quiet_C4_rr1 (quiet), Rode_Pedal_A1, NT5_PedalQuiet_A1_rr1
        const name = basename(path, '.wav');
        const named = pitchNumber(name.match(/_([A-G]#?\d)(?:_rr1)?$/)[1]);
        const samples = readWav(path);
        const {start, end} = takeSpan(samples);
        const take = {
            name, 'registration': name.includes('Quiet') ? 'quiet' : 'loud', 'pedal': name.includes('Pedal'),
            'f0': noteFrequency(named), start, end, ...keptNote(analyzeNote(samples, start, end, named, 96)), 'note': named + 12, named
        };
        log(name.padEnd(28), ...takeLine(take));
        return take;
    });
    writeFileSync(`${root}/porgan/notes.json`, JSON.stringify(all));
}
runScript(import.meta, main);
