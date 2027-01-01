// The recordings' files - 32-bit float WAVs (what the recordings are converted to, to be measured), PCM WAVs (what's
// downloaded), and raw 32-bit floats (".f32")
import {SR, peakOf} from './dsp.js';
import {readFileSync, writeFileSync} from 'node:fs';
import {Buffer} from 'node:buffer';


// A WAV file's bytes, its format, and where its samples are
function wavData(path) {
    const data = readFileSync(path);
    let offset = 12, channels = 1, bits = 16;
    while (data.toString('latin1', offset, offset + 4) !== 'data') {
        if (data.toString('latin1', offset, offset + 4) === 'fmt ') {
            channels = data.readUInt16LE(offset + 10);
            bits = data.readUInt16LE(offset + 22);
        }
        offset += 8 + data.readUInt32LE(offset + 4);
    }
    return {data, channels, bits, 'start': offset + 8, 'length': Math.floor(data.readUInt32LE(offset + 4) / (bits / 8) / channels)};
}

// How a sample's read, by its bits
const READS = {
    '16': (data, at) => data.readInt16LE(at) / 32768,
    '24': (data, at) => data.readIntLE(at, 3) / 8388608,
    '32': (data, at) => data.readFloatLE(at)
};

// A WAV's channels' samples
export function readChannels(path) {
    const {data, channels, bits, start, length} = wavData(path);
    const read = READS[bits];
    return Array.from({'length': channels}, (unused, ixChannel) => {
        const samples = new Float32Array(length);
        for (let ix = 0; ix < length; ix++) { samples[ix] = read(data, start + bits / 8 * (ix * channels + ixChannel)); }
        return samples;
    });
}

// A mono WAV's samples - or its first channel's
export const readWav = (path) => readChannels(path)[0];

// A WAV's samples, its channels averaged
export function readMono(path) {
    const channels = readChannels(path);
    const samples = new Float32Array(channels[0].length);
    for (const channel of channels) { channel.forEach((value, ix) => { samples[ix] += value / channels.length; }); }
    return samples;
}

// Write a mono WAV - its format (1 - PCM, 3 - float), its samples' size, and how one is written
function writeSamples(path, samples, format, bytes, write) {
    const data = Buffer.alloc(44 + samples.length * bytes);
    data.write('RIFF', 0); data.writeUInt32LE(36 + samples.length * bytes, 4); data.write('WAVE', 8);
    data.write('fmt ', 12); data.writeUInt32LE(16, 16); data.writeUInt16LE(format, 20); data.writeUInt16LE(1, 22);
    data.writeUInt32LE(SR, 24); data.writeUInt32LE(SR * bytes, 28); data.writeUInt16LE(bytes, 32); data.writeUInt16LE(8 * bytes, 34);
    data.write('data', 36); data.writeUInt32LE(samples.length * bytes, 40);
    samples.forEach((value, ix) => write(data, value, 44 + bytes * ix));
    writeFileSync(path, data);
}

// Write a mono WAV to listen to (16-bit), and one to measure (32-bit float)
export const writeWav = (path, samples) => writeSamples(path, samples, 1, 2, (data, value, at) => (
    data.writeInt16LE(Math.round(32767 * Math.max(-1, Math.min(1, value))), at)
));
export const writeFloatWav = (path, samples) => writeSamples(path, samples, 3, 4, (data, value, at) => data.writeFloatLE(value, at));

// Write a mono WAV as a maker's is (24-bit)
export const writeWav24 = (path, samples) => writeSamples(path, samples, 1, 3, (data, value, at) => (
    data.writeIntLE(Math.round(8388607 * Math.max(-1, Math.min(1, value))), at, 3)
));

// A raw float file's samples
export function readFloats(path) {
    const data = readFileSync(path);
    return new Float32Array(data.buffer.slice(data.byteOffset, data.byteOffset + data.length));
}
export const writeFloats = (path, samples) => writeFileSync(path, Buffer.from(samples.buffer));

// Join samples end to end - a file to listen to - and scale them to a peak, if one's given
export function joinSamples(parts, peak = null) {
    const all = new Float32Array(parts.reduce((length, part) => length + part.length, 0));
    let at = 0;
    for (const part of parts) { all.set(part, at); at += part.length; }
    const gain = peak === null ? 1 : peak / peakOf(all);
    return all.map((value) => value * gain);
}
