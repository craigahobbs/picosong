// Prototype a Rhodes-like note: a tine (a decaying sinusoid, and its bell mode) swinging across a pickup whose flux is a
// Lorentzian of the tine's offset from the pole - the output is the flux's change
import {spectrum} from '../drums/dsp.mjs';
const SR = 44100;
export function note(n, amp, q, {bellRatio = 6.27, bell = 0.02, bellTime = 0.06, seconds = 2} = {}) {
    const f = 440 * 2 ** ((n - 69) / 12), w = 2 * Math.PI * f;
    const t60 = 16 * 2 ** ((40 - n) / 16), alpha = 6.91 / t60;
    const out = new Float32Array(Math.round(seconds * SR));
    for (let i = 0; i < out.length; i++) {
        const t = i / SR;
        const e = amp * Math.exp(-alpha * t), eb = amp * bell * Math.exp(-t / bellTime);
        const x = e * Math.sin(w * t) + eb * Math.sin(bellRatio * w * t);
        const v = e * (w * Math.cos(w * t) - alpha * Math.sin(w * t)) + eb * bellRatio * w * Math.cos(bellRatio * w * t);
        const d = x - q;
        out[i] = -2 * d / (1 + d * d) ** 2 * v / w;
    }
    return out;
}
const harmonics = (x, f, at) => {
    const size = 8192, m = spectrum(x, Math.round(at * SR), size), bin = SR / size;
    return [1, 2, 3, 4, 5, 6, 7, 8].map((h) => { let p = 0; for (let k = Math.floor(h * f / bin) - 2; k <= Math.ceil(h * f / bin) + 2; k++) p = Math.max(p, m[k]); return 20 * Math.log10(p + 1e-12); });
};
if (process.argv[1] === new URL(import.meta.url).pathname) {
    const q = Number(process.argv[2] ?? 0.5);
    for (const n of [40, 60, 80]) {
        for (const [dyn, a] of [['pp', 0.1], ['mf', 0.4], ['ff', 1.0]]) {
            const x = note(n, a, q);
            const f = 440 * 2 ** ((n - 69) / 12);
            const h = harmonics(x, f, 0.1), h1 = harmonics(x, f, 1.0);
            console.log(n, dyn, '@0.1s', h.map((v) => (v - h[0]).toFixed(0).padStart(4)).join(''), ' @1s', h1.map((v) => (v - h1[0]).toFixed(0).padStart(4)).join(''));
        }
    }
}
