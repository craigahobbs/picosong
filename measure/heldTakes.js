// Measure an instrument's recordings that are each one held note -> <folder>/notes.json - its pitch, level, attack, length,
// harmonics, noise, and vibrato. A pipe organ's takes are measured by porgan/takes.js.
// usage: node heldTakes.js <folder> <a note's WAV> ...

import {SR, dB, noteName, noteNumber, rmsOf} from './dsp.js';
import {analyzeNote, keptNote} from './heldNote.js';
import {runScript, scriptContext} from './script.js';
import {basename} from 'node:path';
import {f0Of} from './runs.js';
import {readWav} from './wav.js';
import {writeFileSync} from 'node:fs';


// A take's note - from where it first comes within 30 dB of its peak (10 ms frames) to where it last is
export function takeSpan(samples) {
    const hop = Math.round(0.01 * SR);
    const levels = [];
    for (let at = 0; at + hop <= samples.length; at += hop) { levels.push(dB(rmsOf(samples, at, at + hop))); }
    const isLoud = (level) => level > Math.max(...levels) - 30;
    return {'start': levels.findIndex(isLoud) * hop, 'end': (levels.findLastIndex(isLoud) + 1) * hop};
}

// A take's line, printed
export const takeLine = ({note, cents, level, attack, seconds, vibrato}) => [
    noteName(note).padEnd(4), `${cents.toFixed(0).padStart(4)}c`,
    `level ${level.toFixed(1).padStart(6)} attack ${attack.toFixed(2)} len ${seconds.toFixed(1)}`,
    `vib ${vibrato.rate.toFixed(1)}Hz ${vibrato.depth.toFixed(1)}c`
];


export function main([folder, ...paths], context) {
    const {root, log} = scriptContext(context);
    const all = paths.map((path) => {
        const name = basename(path, '.wav');
        const samples = readWav(path);
        const {start, end} = takeSpan(samples);
        const f0 = f0Of(samples, start, end);
        const note = Math.round(noteNumber(f0));
        // (the harmonica's names say what each take is)
        const [harp, kind, articulation, file] = name.split('__');
        const take = {name, harp, kind, articulation, file, note, f0, start, end, ...keptNote(analyzeNote(samples, start, end, note))};
        log(name.replace(/__Hohner-\S+_/, ' ').padEnd(44), ...takeLine(take));
        return take;
    });
    writeFileSync(`${root}/${folder}/notes.json`, JSON.stringify(all));
}
runScript(import.meta, main);
