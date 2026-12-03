// Synthesize recorded notes from their measurements, measure the synthesized notes the same way, and compare - and write
// an A/B file of each: the recording, then the synthesized note
import {SR, dB, noteName, writeWav} from '../dsp.mjs';
import {runNotes} from './pitches.mjs';
import {analyzeNote} from './analyze.mjs';
import {synthHeld} from './proto.mjs';

const picks = process.argv.slice(2).map((arg) => arg.split(':'));
const ab = [];
for (const [path, which] of picks) {
    const {samples, notes} = runNotes(path);
    const pick = notes[Number(which)];
    const m = analyzeNote(samples, pick.start, pick.end, pick.note);
    const f0 = pick.f0;
    const seconds = (pick.end - pick.start) / SR;
    const rel = (v) => v === null ? null : v - m.level;
    const compact = {...m, 'harmonics': m.harmonics.map((h) => [h.level - m.level, h.attack, h.jitter]), 'noise': m.noise.map(rel), 'attackNoise': m.attackNoise.map(rel)};
    const synth = synthHeld(compact, f0, seconds, SR, {'attackSeconds': m.attack, 'vibrato': {'rate': 5.5, 'depth': 0, 'delay': 0}, 'wander': m.devRms});
    const peakRef = 10 ** (m.level / 20);
    for (let ix = 0; ix < synth.length; ix++) { synth[ix] *= peakRef; }
    const padded = new Float32Array(synth.length + SR);
    padded.set(synth, SR / 2);
    const s = analyzeNote(padded, SR / 2, SR / 2 + synth.length, pick.note);
    const hl = (a) => a.harmonics.slice(0, 16).map((h) => (h.level - a.level).toFixed(0).padStart(4)).join('');
    const hj = (a) => a.harmonics.slice(0, 16).map((h) => h.jitter.toFixed(0).padStart(4)).join('');
    const nz = (a) => a.noise.map((v) => v === null ? '   -' : (v - a.level).toFixed(0).padStart(4)).join('');
    const az = (a) => a.attackNoise.map((v) => v === null ? '   -' : (v - a.level).toFixed(0).padStart(4)).join('');
    console.log(`== ${noteName(pick.note)} ${path.split('/').pop()} level ${m.level.toFixed(1)} vs ${s.level.toFixed(1)} attack ${m.attack.toFixed(2)} vs ${s.attack.toFixed(2)}`);
    console.log('levels  rec', hl(m)); console.log('levels  syn', hl(s));
    console.log('jitter  rec', hj(m)); console.log('jitter  syn', hj(s));
    console.log('noise   rec', nz(m)); console.log('noise   syn', nz(s));
    console.log('attackN rec', az(m)); console.log('attackN syn', az(s));
    const rec = samples.slice(Math.max(0, pick.start - 2205), pick.end + 8820);
    ab.push(rec, new Float32Array(SR / 2), Float32Array.from(synth), new Float32Array(SR));
}
const total = ab.reduce((a, b) => a + b.length, 0);
const all = new Float32Array(total);
let at = 0;
for (const part of ab) { all.set(part, at); at += part.length; }
let peak = 0;
for (const v of all) { peak = Math.max(peak, Math.abs(v)); }
for (let ix = 0; ix < all.length; ix++) { all[ix] *= 0.7 / peak; }
writeWav('out-check.wav', all);
console.log('wrote out-check.wav', (total / SR).toFixed(1), 's');
