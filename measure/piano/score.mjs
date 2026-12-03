// Score resyntheses against the originals with the ear model
import {SR, findOnset, readWav} from './dsp.mjs';
import {analyzeNote} from './analyze.mjs';
import {resynthesize} from './resynth.mjs';
import {distance, profile} from './ear.mjs';
const NAMES = {'C': 0, 'Db': 1, 'D': 2, 'Eb': 3, 'E': 4, 'F': 5, 'Gb': 6, 'G': 7, 'Ab': 8, 'A': 9, 'Bb': 10, 'B': 11};
for (const name of process.argv.slice(2)) {
    const [, , noteName] = name.split('.');
    const [, pitch, octave] = noteName.match(/^([A-G]b?)(\d)$/);
    const note = 12 * (Number(octave) + 1) + NAMES[pitch];
    const samples = readWav(`ref/${name}.wav`);
    const onset = findOnset(samples);
    const original = samples.slice(onset, onset + 5 * SR);
    const synth = resynthesize(analyzeNote(samples, note), 5);
    const d = distance(profile(synth), profile(original));
    console.log(name.padEnd(16), d.total.toFixed(1), d.perMoment.map((x) => x.toFixed(1)).join(' '));
}
