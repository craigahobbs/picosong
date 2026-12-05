// The compile path - the modeled guitar's notes, rendered offline (engine.mjs, the centre guitar) and measured by the
// electric guitar's pipeline as if they were our own recording (../eguitar: analyzeAll's steps, copied here - its
// high-pass, its pitch, its fit, its tracking, and its knock), then built (gmodel.mjs build) and written as the library's
// experimental instrument (glib.mjs -> lib/instruments/electricGuitarModel.js).
//
// Each note from E2 to D6 (the Gretsch's range) at pp, mf, and ff, in the first position (the highest string whose open
// note is at most four frets below it), 6 seconds after 50 ms of silence - its WAV is kept in dl/notes/ (a cache, not kept here:
// a note that's there isn't rendered again; it's the slow step).
//
// usage: node compile.mjs && node gmodel.mjs build && node glib.mjs

import {SR, findOnset, readWav} from '../dsp.mjs';
import {existsSync, mkdirSync, writeFileSync} from 'node:fs';
import {fitPitch, highPass, truePitch} from './prep.mjs';
import {analyzeNote} from './analyzePiano.mjs';
import {measureKnock} from './knock.mjs';
import {instrumentPath, readInstrument} from './instrument.mjs';
import {renderNote} from './engine.mjs';

const OPEN = [64, 59, 55, 50, 45, 40];
const INSTRUMENT = readInstrument(instrumentPath('strat'));
const NOTES = new URL('dl/notes/', import.meta.url).pathname;
mkdirSync(NOTES, {'recursive': true});

function writeFloatWav(path, samples) {
    const data = Buffer.alloc(44 + samples.length * 4);
    data.write('RIFF', 0); data.writeUInt32LE(36 + samples.length * 4, 4); data.write('WAVE', 8);
    data.write('fmt ', 12); data.writeUInt32LE(16, 16); data.writeUInt16LE(3, 20); data.writeUInt16LE(1, 22);
    data.writeUInt32LE(SR, 24); data.writeUInt32LE(SR * 4, 28); data.writeUInt16LE(4, 32); data.writeUInt16LE(32, 34);
    data.write('data', 36); data.writeUInt32LE(samples.length * 4, 40);
    for (let ix = 0; ix < samples.length; ix++) { data.writeFloatLE(samples[ix], 44 + 4 * ix); }
    writeFileSync(path, data);
}

const rows = [];
for (const dyn of ['pp', 'mf', 'ff']) {
    for (let note = 40; note <= 86; note++) {
        const string = OPEN.findIndex((open) => open <= note && note - open <= 4 + (open === 64 ? 99 : 0));
        const fret = note - OPEN[string];
        const file = `${note}_${dyn}.wav`;
        if (!existsSync(NOTES + file)) {
            const {samples} = renderNote(INSTRUMENT, string, fret, dyn, {'seconds': 6});
            const padded = new Float32Array(Math.round(0.05 * SR) + samples.length);
            padded.set(samples, Math.round(0.05 * SR));
            writeFloatWav(NOTES + file, padded);
        }
        // The electric guitar's analysis (../eguitar/analyzeAll.mjs), step for step
        const samples = readWav(NOTES + file);
        const segment = highPass(samples);
        const pitch = truePitch(segment, note, Math.round(0.1 * SR));
        const fixed = fitPitch(segment, pitch, Math.round(0.1 * SR));
        const analysis = analyzeNote(segment, pitch, fixed);
        if (!analysis.partials.length) { console.log('skip', file); continue; }
        const frameSize = Math.min(4096, Math.max(1024, 2 ** Math.ceil(Math.log2(8 * SR / fixed.f0))));
        const frames = measureKnock(segment, analysis, findOnset(segment), frameSize, 256, 0.2);
        const mid = (frame) => {
            const values = [8, 9, 10, 11, 12].map((k) => frame.bands[k]).filter((x) => x !== null);
            return values.length ? values.reduce((a, b) => a + b) / values.length : null;
        };
        const later = frames.reduce((best, f) => (Math.abs(f.time - 0.1) < Math.abs(best.time - 0.1) ? f : best));
        const [l0, l1] = [mid(frames[1]), mid(later)];
        const decay = l0 !== null && l1 !== null ? (l1 - l0) / (later.time - frames[1].time) : null;
        const r1 = (x) => Math.round(x * 10) / 10;
        rows.push({
            note, dyn, string, fret, 'seconds': samples.length / SR, file, 'from': 0, 'to': samples.length,
            'cents': 0, 'B': fixed.B, 'tuning': r1(100 * (pitch - note)),
            'partials': analysis.partials.map((p) => [p.n, r1(p.level0), r1(p.slope1), Math.round(p.knee * 100) / 100, r1(p.slope2)]),
            'knock': decay !== null ? {'bands': frames[1].bands, decay} : null
        });
    }
    console.log(dyn, rows.length);
}
writeFileSync(new URL('compile/raw.json', import.meta.url), JSON.stringify(rows));
