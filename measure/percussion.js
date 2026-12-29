// Measure the percussion's hits - soft, medium, and hard - as the drum kit's (see drums/analyze.js) -> <folder>/measured.json.
// In the environment, SUBTRACT=1 subtracts the tones to measure the noise.
// usage: node percussion.js perc|latin
import {runScript, scriptContext} from './script.js';
import {SR} from './dsp.js';
import {analyzeHit} from './drums/analyze.js';
import {readFloats} from './wav.js';
import {tonesText} from './drums/run.js';
import {writeFileSync} from 'node:fs';


// Each sound's recordings (in mono/ - see hitSurvey.js), and how they're measured, if it isn't as the others are
const PERCUSSION = {
    'perc': {
        'shaker': [['Mid_ShakerHighFaster_Down_rr1', 'Mid_ShakerLowFaster_Down_rr1', 'Mid_ShakerLowFaster_Up_rr1']],
        'tambourine': [['Tamb1_Hit_v1_rr1_Mid', 'Tamb1_Hit_v2_rr1_Mid', 'Tamb2_Hit_v2_rr2_Mid']],
        // (its tones above 10 kHz are measured only if they're subtracted)
        'triangle': [
            ['Triangle1_Hit_v1_rr2_Mid', 'Triangle1_Hit_v2_rr1_Mid', 'Triangle1_Hit_v2_rr2_Mid'],
            {'maxTones': 20}, {'maxFrequency': 18000}
        ]
    },
    'latin': {
        'clap': [['Clap_rr1', 'Clap_rr2', 'Clap_rr4'], {'weighted': true}],
        'cowbell': [['Cowbell1_Hit_v2_rr1_Mid', 'Cowbell1_Hit_v3_rr1_Mid', 'Cowbell1_Hit_v4_rr1_Mid']],
        'claves': [['Claves1_Hit_v1_rr1_Mid', 'Claves1_Hit_v2_rr1_Mid', 'Claves1_Hit_v3_rr1_Mid'], {'weighted': true}],
        'woodblock': [['wood_click_pp_rr1', 'wood_click_mp', 'wood_click_f_rr1']],
        'highConga': [['Conga_HitN_v1_rr1_Sum', 'Conga_HitN_v2_rr1_Sum', 'Conga_HitN_v3_rr1_Sum']],
        'lowConga': [['Tumba_HitN_v2_rr1_Sum', 'Tumba_HitN_v3_rr1_Sum', 'Tumba_HitN_v4_rr1_Sum']],
        'highBongo': [['BongoH_Hit1_v1_rr1_Mid', 'BongoH_Hit1_v2_rr1_Mid', 'BongoH_Hit1_v3_rr1_Mid'], {'weighted': true}],
        'lowBongo': [['BongoL_Hit1_v1_rr1_Mid', 'BongoL_Hit1_v2_rr1_Mid', 'BongoL_Hit1_v3_rr1_Mid'], {'weighted': true}],
        'guiro': [['Guiro_Hit_rr1_Mid', 'Guiro_Hit_rr2_Mid', 'Guiro_Hit_rr2_Mid'], {'maxFrequency': 18000}],
        // Sassaby's LP Matador timbales (Freesound, CC0 - its previews, MP3s, so nothing above 16 kHz is measured): the high
        // drum's hit, soft and medium, and its rimshot, hard
        'timbale': [['Timbale_High', 'Timbale_High', 'Timbale_High_Rimshot'], {'maxFrequency': 15000}]
    }
};

// A short hit is padded with a second of faint noise (-100 dB) - the analysis measures a recording's floor after its hit
export function padHit(recorded) {
    const samples = new Float32Array(recorded.length + (recorded.length < SR ? SR : 0));
    let seed = 1;
    for (let ix = recorded.length; ix < samples.length; ix++) {
        seed = (seed * 1103515245 + 12345) % 2147483648;
        samples[ix] = 1.7e-5 * (seed / 1073741824 - 1);
    }
    samples.set(recorded);
    return samples;
}


export function main([folder], context) {
    const {root, env, log} = scriptContext(context);
    const subtract = env.SUBTRACT === '1';
    const result = {};
    for (const [name, [files, options, subtractOptions]] of Object.entries(PERCUSSION[folder])) {
        result[name] = files.map((file) => ({
            file, ...analyzeHit(
                padHit(readFloats(`${root}/${folder}/mono/${file}.f32`)), {subtract, ...options, ...(subtract ? subtractOptions : {})}
            )
        }));
        const [, {tones, bands}] = result[name];
        log(name.padEnd(11), 'tones', tonesText(tones, 6));
        log(''.padEnd(11), 'bands', bands.map(([level]) => level.toFixed(0)).join(' '));
    }
    writeFileSync(`${root}/${folder}/measured.json`, JSON.stringify(result));
}
runScript(import.meta, main);
