import {dB, readWav} from './dsp.mjs';
import {analyzeNote} from './analyze.mjs';
const [file, note, nArg] = process.argv.slice(2);
const a = analyzeNote(readWav(`ref/${file}.wav`), Number(note));
const ix = a.trackN.indexOf(Number(nArg));
const p = a.partials.find((q) => q.n === Number(nArg));
console.log(JSON.stringify(p));
const out = [];
for (let i = 0; i < a.times.length; i += (a.times[i] < 1 ? 4 : 2)) { if (a.times[i] > 4) break; out.push(`${a.times[i].toFixed(2)}:${dB(a.tracks[ix][i]).toFixed(0)}`); }
console.log(out.join(' '));
