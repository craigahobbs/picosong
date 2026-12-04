// The pan flute's vibrato, measured from its recordings (notes.json - each.mjs's, and dl/ - fetch.sh's): each note's rate,
// the total level's modulation at it (dB, peak), and the fundamental's and the other harmonics' (dB, peak - the "pulse" of
// lib/instruments/panFlute.js's vibrato), over the note's middle - and their medians
import {SR, dB, noteName, readWav} from '../dsp.mjs';
import {track, HOP} from '../harmonica/analyze.mjs';
import {readFileSync} from 'node:fs';

const notes = JSON.parse(readFileSync('notes.json', 'utf8')).toSorted((a, b) => a.note - b.note);
const fitAt = (values, rate) => {
    const mean = values.reduce((a, b) => a + b, 0) / values.length;
    let re = 0, im = 0;
    values.forEach((v, ix) => { const a = 2 * Math.PI * rate * ix * HOP / SR; re += (v - mean) * Math.cos(a); im += (v - mean) * Math.sin(a); });
    return {'depth': 2 * Math.hypot(re, im) / values.length, 'phase': Math.atan2(im, re)};
};
const all = {'rate': [], 'total': [], 'fundamental': [], 'others': [], 'cents': []};
for (const n of notes) {
    const samples = readWav(`dl/${n.name}.wav`);
    const {frames} = track(samples, n.start, n.end, n.note);
    const mid = frames.slice(Math.floor(frames.length * 0.25), Math.floor(frames.length * 0.85));
    const total = mid.map((f) => dB(Math.hypot(...f.amps)));
    let best = {'depth': 0};
    for (let rate = 3; rate <= 8; rate += 0.05) { const fit = fitAt(total, rate); if (fit.depth > best.depth) { best = {...fit, rate}; } }
    // each harmonic's modulation, signed by its phase against the total's (louder with the note, +)
    const signed = (k) => {
        const fit = fitAt(mid.map((f) => dB(f.amps[k])), best.rate);
        const phase = Math.atan2(Math.sin(fit.phase - best.phase), Math.cos(fit.phase - best.phase));
        return Math.abs(phase) > Math.PI / 2 ? -fit.depth : fit.depth;
    };
    const others = [2, 4].filter((k) => k < mid[0].amps.length).map(signed);
    const fundamental = signed(0), other = others.reduce((a, b) => a + b, 0) / others.length;
    Object.entries({'rate': best.rate, 'total': best.depth, fundamental, 'others': other, 'cents': n.vibrato.depth}).forEach(([k, v]) => all[k].push(v));
    console.log(noteName(n.note).padEnd(4), `rate ${best.rate.toFixed(2)} total ${best.depth.toFixed(1)} dB | fundamental ${fundamental.toFixed(1)} dB, 3rd and 5th harmonics ${other.toFixed(1)} dB | pitch ${n.vibrato.depth.toFixed(1)} cents`);
}
const median = (values) => values.toSorted((a, b) => a - b)[Math.floor(values.length / 2)];
console.log('median', Object.entries(all).map(([k, v]) => `${k} ${median(v).toFixed(2)}`).join(', '));
