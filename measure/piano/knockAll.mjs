import {SR, findOnset, readWav} from './dsp.mjs';
import {analyzeNote} from './analyze.mjs';
import {KNOCK_BANDS, measureKnock} from './knock.mjs';
import {readdirSync} from 'node:fs';
const NAMES = {'C': 0, 'Db': 1, 'D': 2, 'Eb': 3, 'E': 4, 'F': 5, 'Gb': 6, 'G': 7, 'Ab': 8, 'A': 9, 'Bb': 10, 'B': 11};
const rows = [];
for (const file of readdirSync('ref').filter((n) => n.endsWith('.wav')).sort()) {
    const [, dyn, name] = file.match(/^Piano\.(\w+)\.(\w+)\.wav$/);
    const [, pitch, octave] = name.match(/^([A-G]b?)(\d)$/);
    const note = 12 * (Number(octave) + 1) + NAMES[pitch];
    if (note < 48) continue;
    const samples = readWav(`ref/${file}`);
    const analysis = analyzeNote(samples, note);
    const frameSize = Math.min(4096, Math.max(1024, 2 ** Math.ceil(Math.log2(8 * SR / analysis.f0))));
    const frames = measureKnock(samples, analysis, findOnset(samples), frameSize, 256, 0.2);
    // The first frame's levels, and the decay (dB/s) of the 300-1000 Hz bands' mean from the first frame to 100 ms
    const mid = (f) => { const v = [8, 9, 10, 11, 12].map((ix) => f.bands[ix]).filter((x) => x !== null); return v.length ? v.reduce((a, b) => a + b) / v.length : null; };
    const at = (t) => frames.reduce((best, f) => (Math.abs(f.time - t) < Math.abs(best.time - t) ? f : best));
    const l0 = mid(frames[1]), l1 = mid(at(0.1));
    rows.push({note, dyn, frameSize, 'bands': frames[1].bands, 'decay': l0 !== null && l1 !== null ? (l1 - l0) / (at(0.1).time - frames[1].time) : null});
}
for (const dyn of ['pp', 'mf', 'ff']) {
    console.log(dyn, 'bands:', KNOCK_BANDS.map((f) => Math.round(f)).join(' '));
    for (const r of rows.filter((x) => x.dyn === dyn).sort((a, b) => a.note - b.note)) {
        console.log(String(r.note).padStart(3), String(r.frameSize).padStart(4), (r.decay === null ? '   -' : r.decay.toFixed(0).padStart(4)), r.bands.map((v) => (v === null ? '  .' : v.toFixed(0).padStart(3))).join(' '));
    }
}
