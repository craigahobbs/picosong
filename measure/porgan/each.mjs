// Each pipe organ recording's note - its pitch, level, attack, length, and harmonics -> notes.json
import {writeFileSync} from 'node:fs';
import {SR, dB, noteName, readWav} from '../dsp.mjs';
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
    // the takes are named an octave below their 8' pitch, and the loud registration's 16' sounds an octave below that - so
    // a take is measured at its name's pitch (its 8' tones are the even harmonics, and its 16' tones the odd), and its
    // note is an octave above
    const m = name.match(/_([A-G]#?)(\d)(_rr1)?$/);
    const named = 12 * (Number(m[2]) + 1) + {'C': 0, 'D#': 3, 'F#': 6, 'A': 9}[m[1]];
    const note = named + 12;
    const a = analyzeNote(samples, seg.start, seg.end, named);
    const f0 = a.f0 ?? 440 * 2 ** ((named - 69) / 12);
    const exact = 69 + 12 * Math.log2(2 * f0 / 440);
    // Rode_Man3Open_C4 (loud), NT5_Man3Quiet_C4_rr1 (quiet), Rode_Pedal_A1, NT5_PedalQuiet_A1_rr1
    const registration = name.includes('Quiet') ? 'quiet' : 'loud';
    const pedal = name.includes('Pedal');
    all.push({name, registration, pedal, 'cents': 100 * (exact - note), f0, 'start': seg.start, 'end': seg.end, ...a,
        'harmonics': a.harmonics.map((h) => [h.level - a.level, h.attack, h.jitter, h.fast]),
        'noise': a.noise.map((v) => v === null ? null : v - a.level), 'attackNoise': a.attackNoise.map((v) => v === null ? null : v - a.level),
        note, named});
    console.log(name.padEnd(28), noteName(note).padEnd(4), `${(100 * (exact - note)).toFixed(0).padStart(4)}c`,
        `level ${a.level.toFixed(1).padStart(6)} attack ${a.attack.toFixed(2)} len ${a.seconds.toFixed(1)}`,
        `vib ${a.vibrato.rate.toFixed(1)}Hz ${a.vibrato.depth.toFixed(1)}c`);
}
writeFileSync('notes.json', JSON.stringify(all));
