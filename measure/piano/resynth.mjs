// Resynthesize analyzed notes from their partials' measurements, next to the originals, for listening and comparing.
// usage: node resynth.mjs Piano.mf.C4 [...]  -> out/<name>.compare.wav (original, then resynthesis)

import {SR, findOnset, readWav, writeWav} from '../dsp.mjs';
import {analyzeNote} from './analyze.mjs';
import {mkdirSync} from 'node:fs';

const NAMES = {'C': 0, 'Db': 1, 'D': 2, 'Eb': 3, 'E': 4, 'F': 5, 'Gb': 6, 'G': 7, 'Ab': 8, 'A': 9, 'Bb': 10, 'B': 11};
const LN = Math.log(10) / 20;

// A partial's two decaying components from its two-line dB fit
export function components(partial) {
    const {level0, knee} = partial;
    const slope1 = Math.min(partial.slope1, -0.5), slope2 = Math.min(partial.slope2, -0.3);
    const total = 10 ** (level0 / 20);
    const kneeLevel = level0 + slope1 * knee;
    let slow = Math.min(total, 10 ** ((kneeLevel - slope2 * knee) / 20));
    if (knee <= 0 || slope2 <= slope1 + 0.01) { slow = 0; }
    const fast = Math.max(total - slow, 0);
    return [
        {'amplitude': fast, 'rate': -slope1 * LN},
        {'amplitude': slow, 'rate': -slope2 * LN}
    ];
}

export function resynthesize(analysis, seconds, detuneCents = 0.8) {
    const out = new Float32Array(Math.round(seconds * SR));
    for (const partial of analysis.partials) {
        const comps = components(partial);
        comps.forEach(({amplitude, rate}, ix) => {
            if (amplitude <= 0) { return; }
            const frequency = partial.frequency * 2 ** ((ix ? 1 : -1) * detuneCents / 2 / 1200);
            if (frequency >= SR / 2) { return; }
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

if (process.argv[1] === new URL(import.meta.url).pathname) {
    mkdirSync(new URL('out/', import.meta.url), {'recursive': true});
    for (const name of process.argv.slice(2)) {
        const [, , noteName] = name.split('.');
        const [, pitch, octave] = noteName.match(/^([A-G]b?)(\d)$/);
        const note = 12 * (Number(octave) + 1) + NAMES[pitch];
        const samples = readWav(new URL(`ref/${name}.wav`, import.meta.url).pathname);
        const analysis = analyzeNote(samples, note);
        const seconds = 5;
        const onset = findOnset(samples);
        const original = samples.subarray(onset, onset + seconds * SR);
        const synth = resynthesize(analysis, seconds);
        let peak = 0;
        for (const v of original) { peak = Math.max(peak, Math.abs(v)); }
        const gain = 0.5 / peak;
        const both = new Float32Array(2 * seconds * SR + SR / 2);
        for (let i = 0; i < original.length; i++) { both[i] = original[i] * gain; }
        for (let i = 0; i < synth.length; i++) { both[seconds * SR + SR / 2 + i] = synth[i] * gain; }
        writeWav(new URL(`out/${name}.compare.wav`, import.meta.url).pathname, both);
        console.log(name, 'partials', analysis.partials.length);
    }
}
