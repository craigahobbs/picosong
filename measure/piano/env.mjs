import {SR, dB, findOnset, readWav} from './dsp.mjs';
const s = readWav(`ref/${process.argv[2]}.wav`);
const o = findOnset(s);
let peak = 0, at = 0; for (let i = 0; i < s.length; i++) if (Math.abs(s[i]) > peak) { peak = Math.abs(s[i]); at = i; }
console.log('length', (s.length / SR).toFixed(1), 'onset', (o / SR).toFixed(3), 'peak', peak.toFixed(4), 'at', (at / SR).toFixed(3));
const out = [];
for (let t = 0; t < s.length / SR; t += 0.25) { let sum = 0; const a = Math.round(t * SR); for (let i = a; i < a + 2205 && i < s.length; i++) sum += s[i] * s[i]; out.push(`${t.toFixed(2)}:${dB(Math.sqrt(sum / 2205)).toFixed(0)}`); }
console.log(out.slice(0, 48).join(' '));
