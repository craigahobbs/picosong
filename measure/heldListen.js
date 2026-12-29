// Write a file to listen to - recorded notes, each followed by the library's synthesized note at the same RMS -> the
// environment's OUT, or <folder>/out-listen.wav
// usage: node heldListen.js cello|viola|violin|sax|winds/<name> <a run's WAV>:<a note's index in it>:<dynamic - 0 to 2> ...
//        node heldListen.js harmonica <harp>:<articulation>:<note>:<dynamic> ...

import {SR, noteName, rmsOf} from './dsp.js';
import {joinSamples, readWav, writeWav} from './wav.js';
import {runScript, scriptContext} from './script.js';
import {basename} from 'node:path';
import {measuredSamples} from './lib.js';
import {readFileSync} from 'node:fs';
import {runNotes} from './runs.js';

// The folders' instruments, whose names aren't the folders'
const INSTRUMENTS = {'viola': 'strings', 'sax': 'saxophone', 'horn': 'frenchHorn'};


export function main([folder, ...picks], context) {
    const {root, env, log} = scriptContext(context);
    const name = basename(folder);
    const instrument = INSTRUMENTS[name] ?? name;
    const takeOf = (pick) => {
        if (folder === 'harmonica') {
            const [harp, articulation, note, dynamic] = pick.split(':');
            const take = JSON.parse(readFileSync(`${root}/harmonica/notes.json`, 'utf-8')).find((candidate) => (
                candidate.harp === harp && candidate.kind === 'Sustains' && candidate.articulation === articulation &&
                    candidate.note === Number(note)
            ));
            return {...take, dynamic, 'samples': readWav(`${root}/harmonica/ref/${take.name}.wav`), 'label': `${harp} ${articulation}`};
        }
        const [path, which, dynamic] = pick.split(':');
        const {samples, notes} = runNotes(folder, path);
        return {...notes[Number(which)], dynamic, samples, 'label': basename(path)};
    };
    const parts = [];
    for (const pick of picks) {
        const {samples, start, end, note, dynamic, label} = takeOf(pick);
        const synth = measuredSamples(instrument, note, Number(dynamic), SR, {'seconds': (end - start) / SR});
        const middleRms = (values) => rmsOf(values, Math.floor(values.length * 0.3), Math.floor(values.length * 0.8));
        const gain = middleRms(samples.subarray(start, end)) / middleRms(synth);
        log(noteName(note), label, 'gain', gain.toFixed(2));
        parts.push(samples.slice(start, end + SR / 2), new Float32Array(SR / 3), synth.map((value) => value * gain), new Float32Array(SR));
    }
    const all = joinSamples(parts, 0.8);
    writeWav(env.OUT ?? `${root}/${folder}/out-listen.wav`, all);
    log('seconds', (all.length / SR).toFixed(1));
}
runScript(import.meta, main);
