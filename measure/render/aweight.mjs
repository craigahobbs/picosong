// A-weighted and flat loudness of new vs pub renders of each named song (stereo 16-bit)
import {readFileSync} from 'node:fs';
import {spectrum} from '../drums/dsp.mjs';
const SR = 44100;
const aW = (f) => { const f2 = f * f; return (12194 ** 2 * f2 * f2) / ((f2 + 20.6 ** 2) * Math.sqrt((f2 + 107.7 ** 2) * (f2 + 737.9 ** 2)) * (f2 + 12194 ** 2)) * 1.2589; };
for (const n of process.argv.slice(2)) {
    const r = {};
    for (const b of ['pub', 'new']) {
        const buf = readFileSync(new URL(`out/carnation-${b}-${n}-stream.wav`, import.meta.url).pathname);
        const len = (buf.length - 44) / 4; const m = new Float32Array(len);
        for (let i = 0; i < len; i++) { m[i] = (buf.readInt16LE(44 + 4 * i) + buf.readInt16LE(46 + 4 * i)) / 65536; }
        let e = 0, flat = 0, hi = 0;
        for (let st = 0; st + 4096 < len; st += 8192) {
            const mag = spectrum(m, st, 4096);
            for (let k = 1; k < mag.length; k++) { const f = k * SR / 4096; e += (mag[k] * aW(f)) ** 2; flat += mag[k] ** 2; if (f > 2000) { hi += mag[k] ** 2; } }
        }
        r[b] = {'a': 10 * Math.log10(e), 'f': 10 * Math.log10(flat), 'h': 10 * Math.log10(hi / flat)};
    }
    console.log(n.padEnd(16), 'A-weighted new-old', (r.new.a - r.pub.a).toFixed(1), 'dB; flat', (r.new.f - r.pub.f).toFixed(1), 'dB; above 2 kHz old', r.pub.h.toFixed(1), 'new', r.new.h.toFixed(1));
}
