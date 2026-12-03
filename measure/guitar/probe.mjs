// How bright is the guitar? - each partial's starting level (relative to the strongest) of a few notes
import {SR, readWav} from './dsp.mjs';
import {findNotes, runOf} from './notes.mjs';
import {analyzeNote} from './analyzePiano.mjs';
import {fitPitch, highPass, truePitch} from './prep.mjs';

for (const [file, want] of [['Guitar.mf.sulE.E2B2.mono.wav', 40], ['Guitar.mf.sulD.D3B3.mono.wav', 50], ['Guitar.mf.sulB.B3.mono.wav', 59], ['Guitar.mf.sul_E.E4B4.mono.wav', 64]]) {
    const samples = readWav(`ref/${file}`);
    const run = runOf(file);
    const found = findNotes(samples, run.notes);
    const ix = found.findIndex((f) => f.note === want);
    const start = Math.max(0, found[ix].start - Math.round(0.05 * SR));
    const end = found[ix + 1]?.start ?? samples.length;
    const segment = highPass(samples.subarray(start, end));
    const pitch = truePitch(segment, want, Math.round(0.1 * SR));
    const fixed = fitPitch(segment, pitch, Math.round(0.1 * SR));
    const analysis = analyzeNote(segment, pitch, fixed);
    console.log('pitch', pitch.toFixed(2), 'f0', fixed.f0.toFixed(1), 'B', fixed.B.toExponential(1));
    const top = Math.max(...analysis.partials.map((p) => p.level0));
    const row = analysis.partials.slice(0, 24).map((p) => `${p.n}:${(p.level0 - top).toFixed(0)}`).join(' ');
    const bright = analysis.partials.filter((p) => p.frequency > 2000 && p.level0 > top - 40).length;
    console.log(`${want} f0=${analysis.f0.toFixed(1)} B=${analysis.B.toExponential(1)} partials>2k within 40dB: ${bright}`);
    console.log('   ', row);
    console.log('    fades (dB/s) p1..p8:', analysis.partials.slice(0, 8).map((p) => `${p.slope1.toFixed(0)}/${p.slope2.toFixed(0)}@${p.knee.toFixed(1)}`).join(' '));
}
