// The recordings as mono 32-bit float WAVs (the pipeline's), named by their named note's MIDI number and dynamic:
// ref/<note>_<dynamic>.wav
// usage: node convert.mjs <dir of wavs>
import {mkdirSync, readdirSync, writeFileSync} from 'node:fs';
import {readMono} from '../perc/survey.mjs';
const PC = {'C': 0, 'C#': 1, 'D': 2, 'D#': 3, 'E': 4, 'F': 5, 'F#': 6, 'G': 7, 'G#': 8, 'A': 9, 'A#': 10, 'B': 11};
mkdirSync('ref', {'recursive': true});
for (const file of readdirSync(process.argv[2]).filter((f) => f.endsWith('.wav')).sort()) {
    const m = file.match(/_([A-G]#?)(\d)_([a-z]+)?/);
    const named = 12 * (Number(m[2]) + 1) + PC[m[1]];
    const dyn = (file.match(/_([a-z]+)\d\.wav$/) ?? [null, 'mf'])[1];
    const x = readMono(`${process.argv[2]}/${file}`);
    const data = Buffer.alloc(44 + 4 * x.length);
    data.write('RIFF', 0); data.writeUInt32LE(36 + 4 * x.length, 4); data.write('WAVE', 8);
    data.write('fmt ', 12); data.writeUInt32LE(16, 16); data.writeUInt16LE(3, 20); data.writeUInt16LE(1, 22);
    data.writeUInt32LE(44100, 24); data.writeUInt32LE(4 * 44100, 28); data.writeUInt16LE(4, 32); data.writeUInt16LE(32, 34);
    data.write('data', 36); data.writeUInt32LE(4 * x.length, 40);
    for (let i = 0; i < x.length; i++) { data.writeFloatLE(x[i], 44 + 4 * i); }
    writeFileSync(`ref/${String(named).padStart(3, '0')}_${dyn}.wav`, data);
}
