// Write lib/instruments/drums.js - each measured drum sound's hits at three dynamics: its tones and its noise bands, rounded, with
// the tones and bands more than 60 dB below the hit's loudest dropped
import {existsSync, readFileSync, writeFileSync} from 'node:fs';
import {spliceData} from '../splice.js';
// The drum kit's measurements, and the percussion's - a shaker's bands below 250 Hz are its recording's rumble
const percussion = JSON.parse(readFileSync('../perc/measured.json', 'utf-8'));
const latin = JSON.parse(readFileSync('measured.json', 'utf-8'));
for (const hit of percussion.shaker) { hit.bands = hit.bands.map((band, ix) => (25 * 2 ** (ix / 3) < 250 ? [-120, 0, -200, 0.05, -200] : band)); }
const measured = {...JSON.parse(readFileSync('../drums/measured.json', 'utf-8')), ...percussion, ...latin};
const shifts = {
    ...JSON.parse(readFileSync('../drums/shifts.json', 'utf-8')),
    ...JSON.parse(readFileSync('../perc/shifts.json', 'utf-8')),
    ...(existsSync('shifts.json') ? JSON.parse(readFileSync('shifts.json', 'utf-8')) : {})
};
const r = (x, d = 1) => Math.round(x * 10 ** d) / 10 ** d;
const slope = (s) => Math.round(Math.min(Math.max(s, -30000), -0.5) * 10) / 10;
const sounds = {};
for (const [name, hits] of Object.entries(measured)) {
    sounds[name] = hits.map(({tones, bands}, ixHit) => {
        const top = Math.max(...tones.map((t) => t[1]), ...bands.map((b) => b[0]));
        const shift = (shifts[name] ?? [0, 0, 0])[ixHit];
        return [
            tones.filter((t) => t[1] >= top - 60).flatMap(([f, l, s1, k, s2]) => [r(f, 1), r(l + shift), slope(s1), r(Math.max(k, 0), 3), slope(s2)]),
            bands.flatMap((b, ix) => (b[0] >= top - 60 ? [ix, r(b[0] + shift), r(b[1], 4), slope(b[2]), r(Math.max(b[3], 0), 3), slope(b[4])] : []))
        ];
    });
}
const json = (value) => JSON.stringify(value).replace(/"/g, "'");
const text = `// Licensed under the MIT License
// https://github.com/craigahobbs/picosong/blob/main/LICENSE

/** @module lib/drumData */

/* simple-lint-disable max-len */


/**
 * The drums' data - measurements of a real drum kit's hits (Karoryfer Samples' Big Rusty Drums, which is in the public
 * domain - CC0: a 24" kick, a 14" snare, 18", 15", and 14" toms, a 14" hi-hat, a 17" crash, and a 22" ride, each hit's
 * close and overhead microphones mixed), and of a shaker's, a tambourine's, a triangle's, claps', a cowbell's, claves',
 * a woodblock's, congas', bongos', and a guiro's (the Versilian Community Sample Library's, which is CC0, too), and of
 * timbales' (Sassaby's LP Matador timbales, on Freesound, which are CC0, too - the high drum, and its rimshot as the hard
 * hit), from which the library synthesizes the drum sounds. Only the measurements are here - not the recordings.
 *
 * Each sound has three hits - soft, medium, and hard, as loud as each other (a hard hit is brighter) - and each hit is
 * its tones and its noise:
 *
 * - its tones (the drum's or the cymbal's resonances) - for each, its frequency (Hz), its level at the hit (dB), its first
 *   fade (dB per second), the knee (seconds) where its second fade (dB per second) starts
 * - its noise (the stick's crack, the snare's wires, the cymbal's wash) - for each third-octave band (from 25 Hz) that has
 *   any, the band's number, its peak level (dB RMS), the time that it rises to its peak (seconds), and its two fades as
 *   a tone's
 *
 * @type {Object}
 */
export const drumData = {
${Object.entries(sounds).map(([name, hits]) => `    '${name}': [\n${hits.map((hit) => `        ${json(hit)}`).join(',\n')}\n    ]`).join(',\n')}
};
`;
spliceData('drums', text);
console.log('bytes', text.length);
