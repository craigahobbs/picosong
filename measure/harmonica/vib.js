// The harmonica's vibrato recordings' modulation (notes.json - see ../heldTakes.js) - the total level's (dB) at its rate, and
// each harmonic's (its depth in dB, and whether it's louder with the note, + or -), over the note's middle
// usage: node vib.js
import {runScript, scriptContext} from '../script.js';
import {loudnessVibrato} from '../heldNote.js';
import {noteName} from '../dsp.js';
import {readFileSync} from 'node:fs';
import {readWav} from '../wav.js';


export function main(args, context) {
    const {root, log} = scriptContext(context);
    const notes = JSON.parse(readFileSync(`${root}/harmonica/notes.json`, 'utf-8'));
    const vibratos = notes.filter((take) => /Vib/.test(take.articulation) && take.kind === 'Sustains');
    for (const {name, harp, articulation, start, end, note} of vibratos) {
        const {rate, depth, harmonics} = loudnessVibrato(readWav(`${root}/harmonica/ref/${name}.wav`), start, end, note);
        log(`${harp} ${articulation}`.padEnd(22), noteName(note).padEnd(4), `rate ${rate.toFixed(2)} total ${depth.toFixed(1)} dB |`,
            harmonics.slice(0, 10).map((value) => `${Math.abs(value).toFixed(1)}${value < 0 ? '-' : '+'}`).join(' '));
    }
}
runScript(import.meta, main);
