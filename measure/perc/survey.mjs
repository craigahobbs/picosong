// Each percussion hit's peak, its loudness (the RMS of its loudest 50 ms), its brightness (spectral centroid), its
// length (to 50 dB below its loudest), and how many onsets it has
import {readFileSync, readdirSync, mkdirSync, writeFileSync} from 'node:fs';
import {SR, spectrum} from '../drums/dsp.mjs';

export function readMono(path) {
    const data = readFileSync(path);
    let offset = 12, channels = 1, bits = 16;
    while (data.toString('latin1', offset, offset + 4) !== 'data') {
        if (data.toString('latin1', offset, offset + 4) === 'fmt ') { channels = data.readUInt16LE(offset + 10); bits = data.readUInt16LE(offset + 22); }
        offset += 8 + data.readUInt32LE(offset + 4);
    }
    const bytes = bits / 8;
    const length = Math.floor(data.readUInt32LE(offset + 4) / bytes / channels);
    const out = new Float32Array(length);
    for (let i = 0; i < length; i++) {
        for (let c = 0; c < channels; c++) {
            const at = offset + 8 + bytes * (i * channels + c);
            out[i] += (bits === 16 ? data.readInt16LE(at) / 32768 : data.readIntLE(at, 3) / 8388608) / channels;
        }
    }
    return out;
}

if (process.argv[1] === new URL(import.meta.url).pathname) {
    mkdirSync('mono', {'recursive': true});
    for (const f of readdirSync('dl').filter((n) => n.endsWith('.wav')).sort()) {
        const x = readMono(`dl/${f}`);
        writeFileSync(`mono/${f.replace('.wav', '.f32')}`, Buffer.from(x.buffer));
        const win = Math.round(0.01 * SR);
        const env = [];
        for (let s = 0; s + win < x.length; s += win) { let p = 0; for (let i = s; i < s + win; i++) { p += x[i] * x[i]; } env.push(10 * Math.log10(p / win + 1e-20)); }
        const top = Math.max(...env);
        const ixTop = env.indexOf(top);
        const loud = 10 * Math.log10(env.slice(ixTop, ixTop + 5).reduce((a, v) => a + 10 ** (v / 10), 0) / 5);
        const last = env.findLastIndex((v) => v > top - 50);
        let onsets = 0;
        for (let i = 1; i < env.length; i++) { if (env[i] > env[i - 1] + 10 && env[i] > top - 25) { onsets++; } }
        const mag = spectrum(x, Math.max(0, ixTop * win - 512), 4096);
        let num = 0, den = 0;
        for (let k = 1; k < mag.length; k++) { num += k * SR / 4096 * mag[k] ** 2; den += mag[k] ** 2; }
        console.log(f.replace('.wav', '').padEnd(36), 'loud', loud.toFixed(1).padStart(6), 'centroid', (num / den).toFixed(0).padStart(6), 'length', ((last - ixTop) * 0.01).toFixed(2).padStart(5), 'onsets', onsets);
    }
}
