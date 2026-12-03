// Every in-range note's analysis, saved - and the spread of its attacks, levels, and pitch wander
import {writeFileSync} from 'node:fs';
import {noteName} from '../dsp.mjs';
import {runNotes} from './pitches.mjs';
import {analyzeNote} from './analyze.mjs';

const all = [];
for (const path of process.argv.slice(2)) {
    const {name, run, samples, notes} = runNotes(path);
    for (const n of notes) {
        // a note that's in its string's first two octaves, and in tune within 50 cents of a note
        if (n.note < run.open || n.note > run.open + 26) { continue; }
        // an octave error - a note well outside its file's range
        if (n.note < run.notes[0] - 2 || n.note > run.notes.at(-1) + 2) { continue; }
        const a = analyzeNote(samples, n.start, n.end, n.note);
        all.push({'file': name, 'dynamic': run.dynamic, 'string': run.string, 'open': run.open, 'f0': n.f0, ...a,
            'harmonics': a.harmonics.map((h) => [h.level - a.level, h.attack, h.jitter, h.fast]),
            'noise': a.noise.map((v) => v === null ? null : v - a.level), 'attackNoise': a.attackNoise.map((v) => v === null ? null : v - a.level)});
    }
}
writeFileSync('notes.json', JSON.stringify(all));
for (const dynamic of ['pp', 'mf', 'ff']) {
    const picked = all.filter((a) => a.dynamic === dynamic);
    if (picked.length === 0) { console.log(dynamic, 'no notes'); continue; }
    const q = (values, f) => values.toSorted((x, y) => x - y)[Math.floor(f * (values.length - 1))].toFixed(2);
    const attacks = picked.map((a) => a.attack), devs = picked.map((a) => a.devRms), levels = picked.map((a) => a.level);
    console.log(dynamic, picked.length, 'notes;', 'attack q10/50/90', q(attacks, 0.1), q(attacks, 0.5), q(attacks, 0.9),
        '| level', q(levels, 0.1), q(levels, 0.5), q(levels, 0.9), '| pitch wander (cents rms)', q(devs, 0.5),
        '| seconds', q(picked.map((a) => a.seconds), 0.5));
    const covered = [...new Set(picked.map((a) => a.note))].sort((x, y) => x - y);
    console.log('   notes', covered.map(noteName).join(' '));
}
