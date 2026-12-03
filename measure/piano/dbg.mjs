import {readWav} from './dsp.mjs';
import {analyzeNote} from './analyze.mjs';
import {resynthesize} from './resynth.mjs';
const [file, note] = process.argv.slice(2);
const a = analyzeNote(readWav(`ref/${file}.wav`), Number(note));
const bad = a.partials.filter((p) => !Number.isFinite(p.level0) || !Number.isFinite(p.slope1) || !Number.isFinite(p.slope2) || !Number.isFinite(p.knee));
console.log('partials', a.partials.length, 'bad', bad.length, JSON.stringify(bad.slice(0, 2)));
const top = [...a.partials].sort((x, y) => y.level0 - x.level0).slice(0, 5);
console.log(top.map((p) => `${p.n}:${p.level0.toFixed(1)}/${p.level.toFixed(1)} ${p.slope1.toFixed(1)} ${p.knee.toFixed(2)} ${p.slope2.toFixed(1)}`).join('\n'));
const s = resynthesize(a, 5);
let mx = 0, nan = 0; for (const v of s) { if (!Number.isFinite(v)) nan++; else mx = Math.max(mx, Math.abs(v)); }
console.log('max', mx, 'nan', nan);
