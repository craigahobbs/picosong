// Each recording's note - its pitch, level, attack, length, and vibrato (pitch and loudness)
import {writeFileSync} from 'node:fs';
import {SR, dB, noteName, readWav} from '../dsp.mjs';
import {f0Of} from './pitches.mjs';
import {analyzeNote, HOP} from './analyze.mjs';

const all = [];
for (const path of process.argv.slice(2)) {
    const name = path.split('/').pop().replace('.wav', '');
    const samples = readWav(path);
    // the note - from where it first comes within 30 dB of its peak (10 ms frames) to where it last is
    const hop = 441, levels = [];
    for (let at = 0; at + hop <= samples.length; at += hop) {
        let power = 0;
        for (let ix = at; ix < at + hop; ix++) { power += samples[ix] * samples[ix]; }
        levels.push(dB(Math.sqrt(power / hop)));
    }
    const peak = Math.max(...levels);
    const first = levels.findIndex((level) => level > peak - 30), last = levels.findLastIndex((level) => level > peak - 30);
    const seg = {'start': first * hop, 'end': (last + 1) * hop};
    const f0 = f0Of(samples, seg.start, seg.end);
    const exact = 69 + 12 * Math.log2(f0 / 440);
    const note = Math.round(exact);
    const a = analyzeNote(samples, seg.start, seg.end, note);
    const [harp, kind, articulation, file] = name.split('__');
    all.push({name, harp, kind, articulation, file, note, 'cents': 100 * (exact - note), f0, 'start': seg.start, 'end': seg.end, ...a,
        'harmonics': a.harmonics.map((h) => [h.level - a.level, h.attack, h.jitter, h.fast]),
        'noise': a.noise.map((v) => v === null ? null : v - a.level), 'attackNoise': a.attackNoise.map((v) => v === null ? null : v - a.level)});
    console.log(name.replace(/__Hohner-\S+_/, ' ').padEnd(44), noteName(note).padEnd(4), `${(100 * (exact - note)).toFixed(0).padStart(4)}c`,
        `level ${a.level.toFixed(1).padStart(6)} attack ${a.attack.toFixed(2)} len ${a.seconds.toFixed(1)}`,
        `vib ${a.vibrato.rate.toFixed(1)}Hz ${a.vibrato.depth.toFixed(1)}c`);
}
writeFileSync('notes.json', JSON.stringify(all));
