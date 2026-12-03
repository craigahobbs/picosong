// Score the old and new pianos' rendered notes against the real ones, and assemble a listening file: for each note,
// the real piano, then the new, then the old - each matched in loudness
import {SR, findOnset, readWav, writeWav} from './dsp.mjs';
import {distance, profile} from './ear.mjs';
import {readFileSync} from 'node:fs';
const R = process.argv[2];
const names = {36: 'C2', 48: 'C3', 60: 'C4', 72: 'C5', 84: 'C6', 96: 'C7'};
const seconds = 3.5, gap = 0.6;
const parts = [];
const rms = (s) => { let sum = 0; const n = Math.min(s.length, SR); for (let i = 0; i < n; i++) sum += s[i] * s[i]; return Math.sqrt(sum / n); };
for (const [volume, dyn] of [[0.4, 'mf'], [0.8, 'ff']]) {
    const row = [];
    for (const [note, name] of Object.entries(names)) {
        const real = readWav(`ref/Piano.${dyn}.${name}.wav`);
        const onset = findOnset(real);
        const realNote = real.slice(onset, onset + seconds * SR);
        const rendered = (variant) => {
            const all = new Float32Array(readFileSync(`${R}/out/note-${variant}-${note}-${volume}.f32`).buffer.slice(0));
            return all.slice(Math.round(0.05 * SR), Math.round((0.05 + seconds) * SR));
        };
        const [newNote, oldNote] = [rendered('new'), rendered('old')];
        const dNew = distance(profile(newNote), profile(realNote)).total, dOld = distance(profile(oldNote), profile(realNote)).total;
        row.push(`${name} old ${dOld.toFixed(1)} new ${dNew.toFixed(1)}`);
        if (dyn === 'mf') {
            const target = 0.12;
            for (const s of [realNote, newNote, oldNote]) { const g = target / rms(s); parts.push(s.map((v) => v * g)); parts.push(new Float32Array(gap * SR)); }
            parts.push(new Float32Array(gap * SR));
        }
    }
    console.log(dyn, row.join('   '));
}
const total = parts.reduce((n, p) => n + p.length, 0);
const out = new Float32Array(total);
let at = 0;
for (const p of parts) { out.set(p, at); at += p.length; }
writeWav(`${R}/out/piano-notes-real-new-old.wav`, out);
