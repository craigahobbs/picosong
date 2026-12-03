import {SR, dB, readWav, spectrum, peakNear} from './dsp.mjs';
const [path, from, to] = process.argv.slice(2);
const samples = readWav(path);
const size = 8192, binHz = SR / size;
for (let t = Number(from); t < Number(to); t += 0.1) {
    const at = Math.round(t * SR);
    let p = 0;
    for (let ix = at; ix < at + 4410; ix++) { p += samples[ix] ** 2; }
    const mag = spectrum(samples, at, size);
    // the strongest peak below 1.5 kHz, and an autocorrelation f0
    let best = 0;
    for (let b = 5; b < 1500 / binHz; b++) { if (mag[b] > mag[best]) { best = b; } }
    let bestLag = 0, bestCorr = -Infinity;
    for (let lag = Math.round(SR / 1000); lag < Math.round(SR / 60); lag++) {
        let c = 0, e = 0;
        for (let ix = at; ix < at + 2048; ix++) { c += samples[ix] * samples[ix + lag]; e += samples[ix + lag] ** 2; }
        const r = c / Math.sqrt(e + 1e-12);
        if (r > bestCorr) { bestCorr = r; bestLag = lag; }
    }
    console.log(t.toFixed(1), dB(Math.sqrt(p / 4410)).toFixed(0).padStart(4), 'peak', (best * binHz).toFixed(0).padStart(5), 'ac', (SR / bestLag).toFixed(1));
}
