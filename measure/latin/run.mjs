// Measure the percussion's hits - soft, medium, and hard - as the drum kit's (../drums/analyze.mjs) -> measured.json
import {readFileSync, writeFileSync} from 'node:fs';
import {analyzeHit} from '../drums/analyze.mjs';
export const PERCUSSION = {
    'clap': ['Clap_rr1', 'Clap_rr2', 'Clap_rr4'],
    'cowbell': ['Cowbell1_Hit_v2_rr1_Mid', 'Cowbell1_Hit_v3_rr1_Mid', 'Cowbell1_Hit_v4_rr1_Mid'],
    'claves': ['Claves1_Hit_v1_rr1_Mid', 'Claves1_Hit_v2_rr1_Mid', 'Claves1_Hit_v3_rr1_Mid'],
    'woodblock': ['wood_click_pp_rr1', 'wood_click_mp', 'wood_click_f_rr1'],
    'highConga': ['Conga_HitN_v1_rr1_Sum', 'Conga_HitN_v2_rr1_Sum', 'Conga_HitN_v3_rr1_Sum'],
    'lowConga': ['Tumba_HitN_v2_rr1_Sum', 'Tumba_HitN_v3_rr1_Sum', 'Tumba_HitN_v4_rr1_Sum'],
    'highBongo': ['BongoH_Hit1_v1_rr1_Mid', 'BongoH_Hit1_v2_rr1_Mid', 'BongoH_Hit1_v3_rr1_Mid'],
    'lowBongo': ['BongoL_Hit1_v1_rr1_Mid', 'BongoL_Hit1_v2_rr1_Mid', 'BongoL_Hit1_v3_rr1_Mid'],
    'guiro': ['Guiro_Hit_rr1_Mid', 'Guiro_Hit_rr2_Mid', 'Guiro_Hit_rr2_Mid'],
    // Sassaby's LP Matador timbales (Freesound, CC0 - its previews, MP3s, so nothing above 16 kHz is measured): the high
    // drum's hit, soft and medium, and its rimshot, hard
    'timbale': ['Timbale_High', 'Timbale_High', 'Timbale_High_Rimshot']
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
        return {file, ...analyzeHit(samples, {'maxTones': 12, 'weighted': ['clap', 'claves', 'highBongo', 'lowBongo'].includes(name), 'subtract': process.env.SUBTRACT === '1', ...({'guiro': {'maxFrequency': 18000}, 'timbale': {'maxFrequency': 15000}}[name] ?? {})})};
    });
    const r = result[name][1];
    console.log(name.padEnd(11), 'tones', r.tones.slice(0, 6).map(([f, l, s1, k, s2]) => `${f.toFixed(0)}Hz ${l.toFixed(0)}dB ${s1.toFixed(0)}/${k.toFixed(2)}/${s2.toFixed(0)}`).join(', '));
    console.log(''.padEnd(11), 'bands', r.bands.map((b) => b[0].toFixed(0)).join(' '));
}
writeFileSync('measured.json', JSON.stringify(result));
