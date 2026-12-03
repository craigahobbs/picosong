import {SR, dB, spectrum} from './dsp.mjs';
import {original} from './synth.mjs';
for (const vl of [4, 14]) {
    const s = original('kick', vl);
    for (const [t0, size] of [[0.002, 4096], [0.05, 4096], [0.15, 8192]]) {
        const mag = spectrum(s, Math.round(t0 * SR), size, 4);
        const binHz = SR / (size * 4);
        const peaks = [];
        for (let k = 2; k < mag.length - 2 && k * binHz < 400; k++) { if (mag[k] > mag[k - 1] && mag[k] > mag[k + 1] && mag[k] > mag[k - 2] && mag[k] > mag[k + 2]) peaks.push([k * binHz, dB(mag[k])]); }
        peaks.sort((a, b) => b[1] - a[1]);
        console.log('vl', vl, 't', t0, peaks.slice(0, 6).map(([f, l]) => `${f.toFixed(0)}:${l.toFixed(0)}`).join(' '));
    }
    let p = 0; const lv = []; for (let i = 0; i < 0.6 * SR; i++) { p += s[i] * s[i]; if ((i + 1) % (0.03 * SR) === 0) { lv.push(dB(Math.sqrt(p / (0.03 * SR))).toFixed(0)); p = 0; } }
    console.log('   30ms rms', lv.join(' '));
}
