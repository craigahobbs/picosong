// A note's floor between its partials - the 10th percentile of the bins from its fundamental to 4 kHz, relative to their
// mean - at times after its onset, in its recording and in its synthesized note. node floor.mjs
import {readMono} from '../perc/survey.mjs';
import {measuredSamples, measuredDynamic} from '/Users/craighobbs/src/plunk/lib/measured.js';
const SR = 44100, SIZE = 8192;
function power(x, start) {
    const re = new Float64Array(SIZE), im = new Float64Array(SIZE);
    for (let k = 0; k < SIZE; k++) re[k] = (x[start + k] ?? 0) * (0.5 - 0.5 * Math.cos(2 * Math.PI * k / SIZE));
    for (let i = 1, j = 0; i < SIZE; i++) { let bit = SIZE >> 1; for (; j & bit; bit >>= 1) j ^= bit; j ^= bit; if (i < j) { [re[i], re[j]] = [re[j], re[i]]; } }
    for (let len = 2; len <= SIZE; len <<= 1) { const a = -2 * Math.PI / len, wr = Math.cos(a), wi = Math.sin(a);
        for (let i = 0; i < SIZE; i += len) { let cr = 1, ci = 0; for (let j = 0; j < len / 2; j++) { const ur = re[i + j], ui = im[i + j], vr = re[i + j + len / 2] * cr - im[i + j + len / 2] * ci, vi = re[i + j + len / 2] * ci + im[i + j + len / 2] * cr; re[i + j] = ur + vr; im[i + j] = ui + vi; re[i + j + len / 2] = ur - vr; im[i + j + len / 2] = ui - vi; const t = cr * wr - ci * wi; ci = cr * wi + ci * wr; cr = t; } } }
    return Array.from({'length': SIZE / 2}, (u, k) => re[k] ** 2 + im[k] ** 2);
}
const onset = (x) => { let pk = 0; for (const v of x) pk = Math.max(pk, Math.abs(v)); let i = 0; while (Math.abs(x[i]) < 0.1 * pk) i++; return i; };
const floor = (x, t, f0) => { const p = power(x, onset(x) + Math.round(t * SR)).slice(Math.ceil(f0 * SIZE / SR), Math.floor(4000 * SIZE / SR)).sort((a, b) => a - b); return 10 * Math.log10(p[Math.floor(0.1 * p.length)] / (p.reduce((s, v) => s + v, 0) / p.length)); };
const notes = {'C2': 36, 'C4': 60, 'C6': 84};
for (const [name, note] of Object.entries(notes)) for (const [dyn, dynamic] of [['pp', 0], ['mf', 1], ['ff', 2]]) {
    let rec; try { rec = readMono(`pianowav/${dyn}.${name}.wav`); } catch { continue; }
    const syn = measuredSamples('piano', note, dynamic, SR, {'seconds': 3});
    const f0 = 440 * 2 ** ((note - 69) / 12);
    console.log('piano', name, dyn, [0.05, 0.2, 0.6, 1.5].map((t) => `${t}s rec ${floor(rec, t, f0).toFixed(0).padStart(4)} syn ${floor(syn, t, f0).toFixed(0).padStart(4)}`).join(' | '));
}

// The held instruments - a note's sustain (from its first stretch of a run, or a single note's file), at 0.1, 0.5, and 1
// second after its onset
const {segments} = await import('../winds/segments.mjs');
const held = [
    ['harmonica', 72, `${'../harmonica/dl'}/Special20-C__Sustains__Normal__Hohner-Special20_Normal_C4.wav`],
    ['harmonica', 79, `${'../harmonica/dl'}/Special20-C__Sustains__Normal__Hohner-Special20_Normal_G4.wav`],
    ['flute', 72, 'pianowav/Flute.nonvib.mf.C5B5.wav'],
    ['cello', 50, 'pianowav/Cello.arco.mf.sulD.D3B3.wav']
];
for (const [name, note, file] of held) {
    let rec = readMono(file);
    const {found} = segments(rec);
    if (found.length > 1) { rec = rec.slice(found[0].start, found[0].end); }
    const syn = measuredSamples(name, note, 1, SR, {'seconds': 3});
    const f0 = 440 * 2 ** ((note - 69) / 12);
    console.log(name, note, 'mf', [0.1, 0.5, 1].map((t) => `${t}s rec ${floor(rec, t, f0).toFixed(0).padStart(4)} syn ${floor(syn, t, f0).toFixed(0).padStart(4)}`).join(' | '));
}
