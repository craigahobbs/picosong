// The fluctuation's time constant and the pitch wander that make a synthesized note's measurements match the recording's
import {SR, noteName} from './dsp.mjs';
import {runNotes} from './pitches.mjs';
import {analyzeNote} from './analyze.mjs';
import {synthHeld} from './proto.mjs';

const picks = [['ref/Cello.arco.mf.sulC.C2Ab2.wav', 0], ['ref/Cello.arco.mf.sulD.D3B3.wav', 0], ['ref/Cello.arco.ff.sulA.C4B4.wav', 4],
    ['ref/Cello.arco.pp.sulG.B2A3.wav', 5], ['ref/Cello.arco.mf.sulA.C5Ab5.wav', 3]];
const cases = [];
for (const [path, which] of picks) {
    const {samples, notes} = runNotes(path);
    const pick = notes[which];
    const m = analyzeNote(samples, pick.start, pick.end, pick.note);
    const rel = (v) => v === null ? null : v - m.level;
    cases.push({pick, m, 'compact': {...m, 'harmonics': m.harmonics.map((h) => [h.level - m.level, h.attack, h.jitter]), 'noise': m.noise.map(rel), 'attackNoise': m.attackNoise.map(rel)}});
}
const grid = JSON.parse(process.argv[2]);
for (const opts of grid) {
    const errs = [];
    for (const {pick, m, compact} of cases) {
        const seconds = (pick.end - pick.start) / SR;
        const synth = synthHeld(compact, pick.f0, seconds, SR, {'attackSeconds': m.attack, 'vibrato': {'rate': 5.5, 'depth': 0, 'delay': 0}, 'wander': opts.wander ?? m.devRms, ...opts});
        const padded = new Float64Array(synth.length + SR);
        padded.set(synth, SR / 2);
        const s = analyzeNote(padded, SR / 2, SR / 2 + synth.length, pick.note);
        const n = Math.min(16, m.harmonics.length);
        let jit = 0, lev = 0, fastRec = 0, fastSyn = 0;
        for (let k = 0; k < n; k++) {
            jit += s.harmonics[k].jitter - m.harmonics[k].jitter; lev += Math.abs((s.harmonics[k].level - s.level) - (m.harmonics[k].level - m.level));
            fastRec += m.harmonics[k].fast; fastSyn += s.harmonics[k].fast;
        }
        let noise = 0, count = 0;
        m.noise.forEach((v, b) => { if (v !== null && s.noise[b] !== null) { noise += (s.noise[b] - s.level) - (v - m.level); count++; } });
        errs.push(`${noteName(pick.note)} fast ${(fastRec / n).toFixed(1)}/${(fastSyn / n).toFixed(1)} jit ${(jit / n).toFixed(1)} lev ${(lev / n).toFixed(1)} noise ${(noise / count).toFixed(1)}`);
    }
    console.log(JSON.stringify(opts).padEnd(50), errs.join(' | '));
}
