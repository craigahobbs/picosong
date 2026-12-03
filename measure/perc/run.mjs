// Measure the percussion's hits - soft, medium, and hard - as the drum kit's (../drums/analyze.mjs) -> measured.json
import {readFileSync, writeFileSync} from 'node:fs';
import {analyzeHit} from '../drums/analyze.mjs';
export const PERCUSSION = {
    'shaker': ['Mid_ShakerHighFaster_Down_rr1', 'Mid_ShakerLowFaster_Down_rr1', 'Mid_ShakerLowFaster_Up_rr1'],
    'tambourine': ['Tamb1_Hit_v1_rr1_Mid', 'Tamb1_Hit_v2_rr1_Mid', 'Tamb2_Hit_v2_rr2_Mid'],
    'triangle': ['Triangle1_Hit_v1_rr2_Mid', 'Triangle1_Hit_v2_rr1_Mid', 'Triangle1_Hit_v2_rr2_Mid']
};
const result = {};
for (const [name, files] of Object.entries(PERCUSSION)) {
    result[name] = files.map((file) => {
        // a short hit is padded with a second of faint noise (-100 dB) - the analysis measures a recording's floor after
        // its hit
        const bytes = readFileSync(`mono/${file}.f32`);
        const recorded = new Float32Array(bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.length));
        const samples = new Float32Array(recorded.length + (recorded.length < 44100 ? 44100 : 0));
        let seed = 1;
        for (let ix = recorded.length; ix < samples.length; ix++) {
            seed = (seed * 1103515245 + 12345) % 2147483648;
            samples[ix] = 1.7e-5 * (seed / 1073741824 - 1);
        }
        samples.set(recorded);
        return {file, ...analyzeHit(samples, {'maxTones': name === 'triangle' ? 20 : 12, 'subtract': process.env.SUBTRACT === '1', 'maxFrequency': name === 'triangle' && process.env.SUBTRACT === '1' ? 18000 : 10000})};
    });
    const r = result[name][1];
    console.log(name.padEnd(11), 'tones', r.tones.slice(0, 6).map(([f, l, s1, k, s2]) => `${f.toFixed(0)}Hz ${l.toFixed(0)}dB ${s1.toFixed(0)}/${k.toFixed(2)}/${s2.toFixed(0)}`).join(', '));
    console.log(''.padEnd(11), 'bands', r.bands.map((b) => b[0].toFixed(0)).join(' '));
}
writeFileSync('measured.json', JSON.stringify(result));
