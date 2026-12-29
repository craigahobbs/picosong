// Resynthesize analyzed notes from their partials' measurements, next to the originals, for listening and comparing.
// usage: node resynth.js Piano.mf.C4 [...]  -> out/<name>.compare.wav (original, then resynthesis)

import {SR, pitchNumber} from '../dsp.js';
import {analyzeNote, pluckOnset} from '../pluckedNote.js';
import {runScript, scriptContext} from '../script.js';
import {listenNote} from '../gmodel.js';
import {mkdirSync} from 'node:fs';
import {readWav} from '../wav.js';

const LN = Math.log(10) / 20;

// A partial's two decaying components from its two-line dB fit
export function components(partial) {
    const {level0, knee} = partial;
    const slope1 = Math.min(partial.slope1, -0.5), slope2 = Math.min(partial.slope2, -0.3);
    const total = 10 ** (level0 / 20);
    const kneeLevel = level0 + slope1 * knee;
    let slow = Math.min(total, 10 ** ((kneeLevel - slope2 * knee) / 20));
    if (knee <= 0 || slope2 <= slope1 + 0.01) { slow = 0; }
    return [
        {'amplitude': total - slow, 'rate': -slope1 * LN},
        {'amplitude': slow, 'rate': -slope2 * LN}
    ];
}

const DETUNE = 0.8;
export function resynthesize(analysis, seconds) {
    const out = new Float32Array(Math.round(seconds * SR));
    for (const partial of analysis.partials) {
        const comps = components(partial);
        comps.forEach(({amplitude, rate}, ix) => {
            if (amplitude <= 0) { return; }
            const frequency = partial.frequency * 2 ** ((ix ? 1 : -1) * DETUNE / 2 / 1200);
            const decay = Math.exp(-rate / SR);
            const w = 2 * Math.PI * frequency / SR;
            const cr = Math.cos(w) * decay, ci = Math.sin(w) * decay;
            let zr = 0, zi = amplitude;
            for (let i = 0; i < out.length; i++) {
                out[i] += zi;
                const nr = zr * cr - zi * ci;
                zi = zr * ci + zi * cr; zr = nr;
                if ((i & 1023) === 0 && Math.abs(zr) + Math.abs(zi) < amplitude * 1e-4) { break; }
            }
        });
    }
    return out;
}


export function main(names, context) {
    const {root, log} = scriptContext(context);
    mkdirSync(`${root}/piano/out`, {'recursive': true});
    for (const name of names) {
        const samples = readWav(`${root}/piano/ref/${name}.wav`);
        const analysis = analyzeNote(samples, pitchNumber(name.split('.')[2]));
        const onset = pluckOnset(samples);
        const seconds = 5;
        // (a recording that's shorter is as long as the synthesized note)
        const original = new Float32Array(seconds * SR);
        original.set(samples.subarray(onset, onset + seconds * SR));
        listenNote(`${root}/piano/out/${name}.compare.wav`, original, resynthesize(analysis, seconds));
        log(name, 'partials', analysis.partials.length);
    }
}
runScript(import.meta, main);
