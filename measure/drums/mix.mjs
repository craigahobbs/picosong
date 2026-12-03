// Mix each hit's mics to mono - the close mics and the overheads (their channels averaged), at the mix's levels
import {readFileSync, readdirSync, writeFileSync, mkdirSync} from 'node:fs';
import {writeWav} from '../dsp.mjs';

export function readChannels(path) {
    const data = readFileSync(path);
    let offset = 12, channels = 1;
    while (data.toString('latin1', offset, offset + 4) !== 'data') {
        if (data.toString('latin1', offset, offset + 4) === 'fmt ') { channels = data.readUInt16LE(offset + 10); }
        offset += 8 + data.readUInt32LE(offset + 4);
    }
    const length = data.readUInt32LE(offset + 4) / 4 / channels;
    const out = Array.from({length: channels}, () => new Float32Array(length));
    for (let i = 0; i < length; i++) { for (let c = 0; c < channels; c++) { out[c][i] = data.readFloatLE(offset + 8 + 4 * (i * channels + c)); } }
    return out;
}

// The sounds - their folders and their mics' levels
export const SOUNDS = {
    'kick': ['kick_24__kick', {'kick': 1, 'oh': 0.5}],
    'snare': ['snare_14__center', {'top': 1, 'btm': 0.5, 'oh': 0.7}],
    'rim': ['snare_14__sidestick', {'top': 1, 'oh': 0.7}],
    'brushSnare': ['snare_14__brush', {'top': 1, 'btm': 0.5, 'oh': 0.7}],
    'hihat': ['hihat_14__tc', {'cl': 1, 'oh': 1}],
    'openHihat': ['hihat_14__open', {'cl': 1, 'oh': 1}],
    'lowTom': ['tom_18__center', {'cl': 1, 'oh': 0.7}],
    'midTom': ['tom_15__center', {'cl': 1, 'oh': 0.7}],
    'highTom': ['tom_14__center', {'cl': 1, 'oh': 0.7}],
    'crash': ['crash_17__cr', {'cl': 0.4, 'oh': 1}],
    'ride': ['ride_22__rd', {'cl': 0.4, 'oh': 1}],
    'rideBell': ['ride_22__bl', {'cl': 0.4, 'oh': 1}]
};

if (process.argv[1] === new URL(import.meta.url).pathname) {
    mkdirSync('mix', {'recursive': true});
    const files = readdirSync('wav');
    for (const [name, [folder, mics]] of Object.entries(SOUNDS)) {
        const layers = [...new Set(files.filter((f) => f.startsWith(folder + '__')).map((f) => Number(f.match(/_vl(\d+)_/)[1])))].sort((a, b) => a - b);
        const peaks = [];
        for (const vl of layers) {
            let mix = null;
            for (const [mic, level] of Object.entries(mics)) {
                const file = files.find((f) => f.startsWith(`${folder}__${mic}__`) && f.includes(`_vl${vl}_`));
                const channels = readChannels(`wav/${file}`);
                mix ??= new Float32Array(channels[0].length);
                for (const ch of channels) { for (let i = 0; i < Math.min(mix.length, ch.length); i++) { mix[i] += level * ch[i] / channels.length; } }
            }
            let peak = 0; for (const v of mix) { peak = Math.max(peak, Math.abs(v)); }
            peaks.push(`${vl}:${(20 * Math.log10(peak)).toFixed(0)}`);
            writeFileSync(`mix/${name}.${vl}.f32`, Buffer.from(mix.buffer));
            writeWav(`mix/${name}.${vl}.wav`, mix.map((v) => v * 0.5 / Math.max(peak, 1e-9)));
        }
        console.log(name.padEnd(11), peaks.join(' '));
    }
}
