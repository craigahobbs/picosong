// Synthesize recorded notes from their measurements (see heldSynth.js), measure the synthesized notes the same way, and
// compare - and write an A/B file of each (<folder>/out-check.wav): the recording, then the synthesized note
// usage: node heldCheck.js <folder> <a run's WAV>:<a note's index in it> ...

import {SR, noteName} from './dsp.js';
import {analyzeNote, keptNote} from './heldNote.js';
import {joinSamples, writeWav} from './wav.js';
import {runScript, scriptContext} from './script.js';
import {basename} from 'node:path';
import {runNotes} from './runs.js';
import {synthHeld} from './heldSynth.js';


export function main([folder, ...picks], context) {
    const {root, log} = scriptContext(context);
    const parts = [];
    for (const pick of picks) {
        const [path, which] = pick.split(':');
        const {samples, notes} = runNotes(folder, path);
        const {start, end, f0, note} = notes[Number(which)];
        const recorded = keptNote(analyzeNote(samples, start, end, note));
        const synth = Float32Array.from(synthHeld(recorded, f0, (end - start) / SR, SR, {
            'attackSeconds': recorded.attack, 'vibrato': {'rate': 5.5, 'depth': 0, 'delay': 0}, 'wander': recorded.devRms
        })).map((value) => value * 10 ** (recorded.level / 20));
        const padded = joinSamples([new Float32Array(SR / 2), synth, new Float32Array(SR / 2)]);
        const measured = keptNote(analyzeNote(padded, SR / 2, SR / 2 + synth.length, note));

        log(
            `== ${noteName(note)} ${basename(path)} level ${recorded.level.toFixed(1)} vs ${measured.level.toFixed(1)}`,
            `attack ${recorded.attack.toFixed(2)} vs ${measured.attack.toFixed(2)}`
        );
        const cells = (values) => values.map((value) => (value === null ? '-' : value.toFixed(0)).padStart(4)).join('');
        for (const [name, valuesOf] of [
            ['levels ', (kept) => kept.harmonics.slice(0, 16).map(([level]) => level)],
            ['jitter ', (kept) => kept.harmonics.slice(0, 16).map(([, , jitter]) => jitter)],
            ['noise  ', (kept) => kept.noise],
            ['attackN', (kept) => kept.attackNoise]
        ]) {
            log(name, 'rec', cells(valuesOf(recorded)));
            log(name, 'syn', cells(valuesOf(measured)));
        }
        parts.push(samples.slice(Math.max(0, start - 2205), end + 8820), new Float32Array(SR / 2), synth, new Float32Array(SR));
    }
    const all = joinSamples(parts, 0.7);
    writeWav(`${root}/${folder}/out-check.wav`, all);
    log('wrote out-check.wav', (all.length / SR).toFixed(1), 's');
}
runScript(import.meta, main);
