// The pipe organ's synthesized notes against their recordings - each third-octave band's level (dB, of the note's whole)
// in the sustain (1 to 1.5 s after the onset), and the floor between the harmonics (10th percentile of the bins from the
// note's 16' pitch to 4 kHz, of their mean)
import {readWav, spectrum, SR} from './dsp.mjs';
import {measuredSamples} from '/Users/craighobbs/src/plunk/lib/measured.js';
const SIZE = 16384;
const onset = (x) => { let pk = 0; for (const v of x) pk = Math.max(pk, Math.abs(v)); let i = 0; while (Math.abs(x[i]) < 0.1 * pk) i++; return i; };
const measure = (x, f16) => {
    const mag = spectrum(x, onset(x) + Math.round(1 * SR), SIZE), binHz = SR / SIZE, p = Array.from(mag, (v) => v * v);
    const total = p.reduce((a, b) => a + b, 0);
    const bands = []; for (let c = 63; c < 9000; c *= 2 ** (1 / 3)) { let e = 0; for (let k = Math.ceil(c * 2 ** (-1 / 6) / binHz); k < c * 2 ** (1 / 6) / binHz; k++) e += p[k]; bands.push(10 * Math.log10(e / total + 1e-12)); }
    const mid = p.slice(Math.ceil(f16 / binHz), Math.floor(4000 / binHz)).sort((a, b) => a - b);
    return {bands, 'floor': 10 * Math.log10(mid[Math.floor(0.1 * mid.length)] / (mid.reduce((a, b) => a + b, 0) / mid.length))};
};
const takes = [['loud', 'Rode_Man3Open', ''], ['quiet', 'NT5_Man3Quiet', '_rr1']];
for (const [note, name] of [[48, 'C2'], [60, 'C3'], [69, 'A3'], [84, 'C5']]) for (const [registration, prefix, suffix] of takes) {
    const rec = readWav(`mono/${prefix}_${name}${suffix}.wav`);
    const syn = measuredSamples('pipeOrgan', note, registration === 'quiet' ? 0 : 1, SR, {'seconds': 3});
    const f16 = 220 * 2 ** ((note - 69) / 12) * 0.9;
    const [r, s] = [measure(rec, f16), measure(syn, f16)];
    const diff = r.bands.map((v, ix) => (v > -40 || s.bands[ix] > -40 ? s.bands[ix] - v : 0));
    console.log(String(note).padEnd(3), registration.padEnd(5), 'floor rec', r.floor.toFixed(0), 'syn', s.floor.toFixed(0), ' band diffs (syn-rec, dB, where either is within 40 dB):', diff.map((v) => v.toFixed(0)).join(' '), ' rms', Math.sqrt(diff.reduce((a, v) => a + v * v, 0) / diff.filter((v) => v !== 0).length).toFixed(1));
}
