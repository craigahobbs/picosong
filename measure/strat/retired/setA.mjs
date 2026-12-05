// Set A - the development set: EGFxSet's clean notes (Hegel Pedroza, Gerardo Meza, and Iran R. Roman, ISMIR 2022; CC BY 4.0,
// https://zenodo.org/records/7044411 - "EGFxSet: Electric guitar tones processed through real effects of distortion,
// modulation, delay and reverb"): a 2004 American Stratocaster, each string's frets 0 - 22, through each of its five
// pickup selections, one take of each, at 48 kHz, 24 bits, normalized, faded out over their last two seconds.
//
// usage: node setA.mjs <EGFxSet's Clean folder> <a cache folder for its 44.1 kHz notes>
//   -> setA.json: every note measured (measures.mjs) - converted to 44.1 kHz mono float WAVs first (cached, the slow step)

import {existsSync, mkdirSync, readFileSync, readdirSync, writeFileSync} from 'node:fs';
import {readWav} from '../dsp.mjs';
import {measureNote} from './measures.mjs';

const [source, cache] = process.argv.slice(2);
export const CONFIGS = ['Bridge', 'Bridge-Middle', 'Middle', 'Middle-Neck', 'Neck'];
const OPEN = [64, 59, 55, 50, 45, 40];

function read24(path) {
    const data = readFileSync(path);
    let offset = 12, rate = 0, channels = 1, body = null;
    while (offset < data.length) {
        const id = data.toString('latin1', offset, offset + 4), size = data.readUInt32LE(offset + 4);
        if (id === 'fmt ') { channels = data.readUInt16LE(offset + 10); rate = data.readUInt32LE(offset + 12); }
        if (id === 'data') { body = data.subarray(offset + 8, offset + 8 + size); }
        offset += 8 + size + (size & 1);
    }
    const frames = body.length / (3 * channels), out = new Float64Array(frames);
    for (let k = 0; k < frames; k++) {
        const i = 3 * channels * k;
        let v = body[i] | (body[i + 1] << 8) | (body[i + 2] << 16);
        if (v & 0x800000) { v -= 0x1000000; }
        out[k] = v / 8388608;
    }
    return {rate, 'samples': out};
}

// 48 kHz to 44.1 kHz - a Kaiser-windowed sinc (cutoff 20 kHz, 64 taps)
function resample(samples, from, to) {
    const ratio = from / to, cutoff = 20000 / from, half = 32, beta = 8;
    const bessel = (x) => { let sum = 1, term = 1; for (let k = 1; k < 30; k++) { term *= (x / (2 * k)) ** 2; sum += term; } return sum; };
    const norm = bessel(beta);
    const out = new Float32Array(Math.floor(samples.length / ratio));
    for (let j = 0; j < out.length; j++) {
        const t = j * ratio, center = Math.floor(t);
        let acc = 0;
        for (let i = center - half + 1; i <= center + half; i++) {
            if (i < 0 || i >= samples.length) { continue; }
            const x = i - t;
            const w = bessel(beta * Math.sqrt(Math.max(0, 1 - (x / half) ** 2))) / norm;
            const sinc = x === 0 ? 2 * cutoff : Math.sin(2 * Math.PI * cutoff * x) / (Math.PI * x);
            acc += samples[i] * sinc * w;
        }
        out[j] = acc;
    }
    return out;
}

function writeFloatWav(path, samples, rate) {
    const data = Buffer.alloc(44 + samples.length * 4);
    data.write('RIFF', 0); data.writeUInt32LE(36 + samples.length * 4, 4); data.write('WAVE', 8);
    data.write('fmt ', 12); data.writeUInt32LE(16, 16); data.writeUInt16LE(3, 20); data.writeUInt16LE(1, 22);
    data.writeUInt32LE(rate, 24); data.writeUInt32LE(rate * 4, 28); data.writeUInt16LE(4, 32); data.writeUInt16LE(32, 34);
    data.write('data', 36); data.writeUInt32LE(samples.length * 4, 40);
    for (let ix = 0; ix < samples.length; ix++) { data.writeFloatLE(samples[ix], 44 + 4 * ix); }
    writeFileSync(path, data);
}

const notes = [];
for (const config of CONFIGS) {
    mkdirSync(`${cache}/${config}`, {'recursive': true});
    for (const file of readdirSync(`${source}/${config}`).filter((name) => /^\d-\d+\.wav$/.test(name))) {
        const [string, fret] = file.replace('.wav', '').split('-').map(Number);
        const converted = `${cache}/${config}/${file}`;
        if (!existsSync(converted)) {
            const {rate, samples} = read24(`${source}/${config}/${file}`);
            writeFloatWav(converted, resample(samples, rate, 44100), 44100);
        }
        const note = OPEN[string - 1] + fret;
        notes.push({config, 'string': string - 1, fret, note, ...measureNote(readWav(converted), note)});
    }
    console.log(config, notes.length);
}
notes.sort((a, b) => CONFIGS.indexOf(a.config) - CONFIGS.indexOf(b.config) || a.string - b.string || a.fret - b.fret);
writeFileSync(new URL('setA.json', import.meta.url), JSON.stringify({
    'source': 'EGFxSet (Clean): Hegel Pedroza, Gerardo Meza, and Iran R. Roman, ISMIR 2022 - https://zenodo.org/records/7044411 - CC BY 4.0. Measured here (measures.mjs) from its notes resampled to 44.1 kHz',
    notes
}));
