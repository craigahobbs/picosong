// The gain of each measured drum sound that makes it as loud as the old sound - their A-weighted energies over their
// first 0.4 seconds (the renders are stereo 16-bit WAVs, with the sound at 0.1 seconds)
import {readFileSync} from 'node:fs';
import {spectrum} from '../drums/dsp.mjs';
const SR = 44100;
const aWeight = (f) => { const f2 = f * f; return (12194 ** 2 * f2 * f2) / ((f2 + 20.6 ** 2) * Math.sqrt((f2 + 107.7 ** 2) * (f2 + 737.9 ** 2)) * (f2 + 12194 ** 2)) * 1.2589; };
const read = (path) => { const b = readFileSync(path); const n = (b.length - 44) / 4; const m = new Float32Array(n); for (let i = 0; i < n; i++) m[i] = (b.readInt16LE(44 + 4 * i) + b.readInt16LE(46 + 4 * i)) / 65536; return m; };
const loud = (s, weighted) => { let e = 0; for (let st = Math.round(0.1 * SR); st < 0.5 * SR; st += 1024) { const mag = spectrum(s, st, 2048); for (let k = 1; k < mag.length; k++) e += (mag[k] * (weighted ? aWeight(k * SR / 2048) : 1)) ** 2; } return 10 * Math.log10(e); };
for (const sound of ['drumKick', 'drumSnare', 'drumBrush', 'drumRim', 'drumHihat', 'drumOpenhat', 'drumTomLow', 'drumTomMid', 'drumTomHigh', 'drumCrash', 'drumRide', 'drumRideBell', 'drumShaker', 'drumTambourine', 'drumTriangle', 'drumClap', 'drumCowbell', 'drumClave', 'drumWoodblock', 'drumCongaHigh', 'drumCongaLow', 'drumBongoHigh', 'drumBongoLow', 'drumGuiro', 'drumTimbale']) {
    const [o, n] = ['pub', 'new'].map((b) => read(`${process.argv[2]}/out/cal-${b}-${sound}.wav`));
    const dA = loud(o, true) - loud(n, true), dF = loud(o, false) - loud(n, false);
    console.log(sound.padEnd(13), 'A-weighted', dA.toFixed(1), 'flat', dF.toFixed(1), 'gain', (10 ** (dA / 20)).toFixed(2));
}
