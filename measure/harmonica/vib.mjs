// A vibrato recording's modulation - the total level's (dB) at its rate, and each harmonic's (depth in dB, phase from the
// total's), over the note's middle
import {SR, dB, noteName, readWav} from '../dsp.mjs';
import {track, HOP} from './analyze.mjs';
import {readFileSync} from 'node:fs';

const notes = JSON.parse(readFileSync('notes.json', 'utf8'));
const fitAt = (values, rate) => {
    const mean = values.reduce((a, b) => a + b, 0) / values.length;
    let re = 0, im = 0;
    values.forEach((v, ix) => { const a = 2 * Math.PI * rate * ix * HOP / SR; re += (v - mean) * Math.cos(a); im += (v - mean) * Math.sin(a); });
    return {'depth': 2 * Math.hypot(re, im) / values.length, 'phase': Math.atan2(im, re)};
};
for (const n of notes.filter((x) => /Vib/.test(x.articulation) && x.kind === 'Sustains')) {
    const samples = readWav(`ref/${n.name}.wav`);
    const {frames} = track(samples, n.start, n.end, n.note);
    const mid = frames.slice(Math.floor(frames.length * 0.25), Math.floor(frames.length * 0.85));
    const total = mid.map((f) => dB(Math.hypot(...f.amps)));
    let best = {'depth': 0};
    for (let rate = 3; rate <= 8; rate += 0.05) { const fit = fitAt(total, rate); if (fit.depth > best.depth) { best = {...fit, rate}; } }
    const harm = [];
    for (let k = 0; k < Math.min(10, mid[0].amps.length); k++) {
        const fit = fitAt(mid.map((f) => dB(f.amps[k])), best.rate);
        let phase = fit.phase - best.phase;
        phase = Math.atan2(Math.sin(phase), Math.cos(phase));
        harm.push(`${fit.depth.toFixed(1)}${Math.abs(phase) > Math.PI / 2 ? '-' : '+'}`);
    }
    console.log(`${n.harp} ${n.articulation}`.padEnd(22), noteName(n.note).padEnd(4), `rate ${best.rate.toFixed(2)} total ${best.depth.toFixed(1)} dB |`, harm.join(' '));
}
