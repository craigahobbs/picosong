// A fit's recording: its notes read (24-bit WAVs), converted to the engine's 44.1 kHz once (cached - the slow step), and
// edited as the maker edited them - each note from its onset, its first 2.95 s (fit/README.md). The model's note is
// edited the same way (editNote).

import {SR, findStart} from '../../dsp.js';
import {existsSync, mkdirSync, readFileSync, writeFileSync} from 'node:fs';
import {Buffer} from 'node:buffer';
import {createHash} from 'node:crypto';

export const SECONDS = 2.95;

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
    for (let ixFrame = 0; ixFrame < frames; ixFrame++) {
        const at = 3 * channels * ixFrame;
        let value = body[at] | (body[at + 1] << 8) | (body[at + 2] << 16);
        if (value & 0x800000) { value -= 0x1000000; }
        out[ixFrame] = value / 8388608;
    }
    return {rate, 'samples': out};
}

// A rate's conversion to SR - a Kaiser-windowed sinc (cutoff 20 kHz, 64 taps), its kernel tabulated
// for each of the conversion's fractional phases (48 to 44.1 kHz is 160 / 147 - 147 phases)
function gcd(one, other) { return other ? gcd(other, one % other) : one; }
export function resample(samples, from, to) {
    const divisor = gcd(from, to), up = to / divisor, down = from / divisor, cutoff = 20000 / from, half = 32, beta = 8;
    const bessel = (value) => { let sum = 1;
    let term = 1; for (let order = 1; order < 30; order++) { term *= (value / (2 * order)) ** 2; sum += term; } return sum; };
    const norm = bessel(beta);
    // the kernel for phase p (the output sample's position past its input sample, p / up), taps i - center
    const kernels = Array.from({'length': up}, (unused, phase) => Float64Array.from({'length': 2 * half}, (unusedTap, ix) => {
        const place = ix - half + 1 - phase / up;
        const weight = bessel(beta * Math.sqrt(Math.max(0, 1 - (place / half) ** 2))) / norm;
        return (place === 0 ? 2 * cutoff : Math.sin(2 * Math.PI * cutoff * place) / (Math.PI * place)) * weight;
    }));
    const out = new Float32Array(Math.floor(samples.length * up / down));
    for (let ix = 0; ix < out.length; ix++) {
        const center = Math.floor(ix * down / up), kernel = kernels[(ix * down) % up];
        let acc = 0;
        for (let tap = 0; tap < 2 * half; tap++) {
            const at = center - half + 1 + tap;
            if (at >= 0 && at < samples.length) { acc += samples[at] * kernel[tap]; }
        }
        out[ix] = acc;
    }
    return out;
}

// A note that was rendered, edited as the recording's were: from its onset, its first SECONDS, normalized to its peak
export function editNote(samples, onset = findStart(samples, Infinity)) {
    const cut = Float32Array.from(samples.subarray(onset, Math.min(samples.length, onset + Math.round(SECONDS * SR))));
    let peak = 0;
    for (const value of cut) { peak = Math.max(peak, Math.abs(value)); }
    return cut.map((value) => value / (peak || 1));
}

// A recording's note at SR (cached by its file's bytes' hash), edited
export function recordingNote(path, cache) {
    const bytes = readFileSync(path);
    const key = createHash('sha256').update(bytes).digest('hex').slice(0, 24);
    const cached = `${cache}/${key}.f32`;
    let samples;
    if (existsSync(cached)) {
        const raw = readFileSync(cached);
        samples = new Float32Array(raw.buffer, raw.byteOffset, raw.length / 4);
    } else {
        const {rate, 'samples': source} = read24(path);
        samples = rate === SR ? Float32Array.from(source) : resample(source, rate, SR);
        mkdirSync(cache, {'recursive': true});
        writeFileSync(cached, Buffer.from(samples.buffer));
    }
    return editNote(samples, findStart(samples));
}

// The spec's notes - each {config, string (1 - 6), ix (the model's string, 0 the highest), fret, file, set}
export function recordingNotes(spec) {
    const {split} = spec;
    const inOrder = ({fitting, heldOut}) => [...fitting, ...heldOut].sort((one, other) => one - other);
    const notes = [];
    for (const config of [...split.pickupSettings.fitting, ...split.pickupSettings.heldOut].sort()) {
        for (const string of inOrder(split.strings)) {
            for (const fret of inOrder(split.frets)) {
                const fitting = split.pickupSettings.fitting.includes(config) && split.strings.fitting.includes(string) &&
                    split.frets.fitting.includes(fret);
                notes.push({
                    config, string, 'ix': string - 1, fret, 'file': `${config}/${string}-${fret}.wav`,
                    'set': fitting ? 'fitting' : 'heldOut'
                });
            }
        }
    }
    return notes;
}
