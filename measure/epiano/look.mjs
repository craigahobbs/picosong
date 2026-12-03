import {electricPianoSamples} from '/Users/craighobbs/src/plunk/lib/electricPiano.js';
import {spectrum} from '../drums/dsp.mjs';
const SR = 44100;
const harm = (x, f, at) => { const size = 8192, m = spectrum(x, Math.round(at * SR), size), bin = SR / size;
    return [1, 2, 3, 4, 5, 6, 7, 8].map((h) => { let p = 0; for (let k = Math.floor(h * f / bin) - 2; k <= Math.ceil(h * f / bin) + 2 && k < m.length; k++) p = Math.max(p, m[k]); return 20 * Math.log10(p + 1e-12); }); };
// energy not near a harmonic or the bell, relative to the total - aliasing and junk
const junk = (x, f, at) => { const size = 8192, m = spectrum(x, Math.round(at * SR), size), bin = SR / size; let a = 0, j = 0;
    for (let k = 2; k < m.length; k++) { const fr = k * bin, h = fr / f, b = fr / (6.27 * f); a += m[k] ** 2; if (Math.abs(h - Math.round(h)) * f > 4 * bin && Math.abs(b - Math.round(b)) * 6.27 * f > 4 * bin && Math.abs(h - 6.27 - Math.round(h - 6.27)) * f > 4 * bin) j += m[k] ** 2; } return 10 * Math.log10(j / a); };
for (const n of [28, 40, 52, 64, 76, 88, 96]) {
    const f = 440 * 2 ** ((n - 69) / 12);
    for (const d of [0.25, 1, 2]) {
        const t = performance.now(); const x = electricPianoSamples(n, d, SR, 8); const ms = performance.now() - t;
        let pk = 0; for (const v of x) pk = Math.max(pk, Math.abs(v));
        const h = harm(x, f, 0.02), h1 = harm(x, f, 1);
        console.log(String(n).padStart(3), String(d).padEnd(4), (x.length / SR).toFixed(1).padStart(5) + 's', ms.toFixed(0).padStart(3) + 'ms pk', pk.toFixed(2), '@20ms', h.map((v) => (v - h[0]).toFixed(0).padStart(4)).join(''), ' @1s', h1.map((v) => (v - h1[0]).toFixed(0).padStart(4)).join(''), ' junk', junk(x, f, 0.02).toFixed(0));
    }
}
