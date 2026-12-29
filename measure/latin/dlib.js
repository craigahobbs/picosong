// Write lib/instruments/drums.js - each measured drum sound's hits at three dynamics (see ../hitData.js): the drum kit's
// (../drums), and the percussion's (../perc, and here)
// usage: node dlib.js
import {linesText, objectText, spliceData, valueText} from '../splice.js';
import {runScript, scriptContext} from '../script.js';
import {hitData} from '../hitData.js';
import {readFileSync} from 'node:fs';

const DOC = `The drums' data - measurements of a real drum kit's hits (Karoryfer Samples' Big Rusty Drums, which is in the public
domain - CC0: a 24" kick, a 14" snare, 18", 15", and 14" toms, a 14" hi-hat, a 17" crash, and a 22" ride, each hit's
close and overhead microphones mixed), and of a shaker's, a tambourine's, a triangle's, claps', a cowbell's, claves',
a woodblock's, congas', bongos', and a guiro's (the Versilian Community Sample Library's, which is CC0, too), and of
timbales' (Sassaby's LP Matador timbales, on Freesound, which are CC0, too - the high drum, and its rimshot as the hard
hit), from which the library synthesizes the drum sounds. Only the measurements are here - not the recordings.

Each sound has three hits - soft, medium, and hard, as loud as each other (a hard hit is brighter) - and each hit is
its tones and its noise:

- its tones (the drum's or the cymbal's resonances) - for each, its frequency (Hz), its level at the hit (dB), its first
  fade (dB per second), the knee (seconds) where its second fade (dB per second) starts
- its noise (the stick's crack, the snare's wires, the cymbal's wash) - for each third-octave band (from 25 Hz) that has
  any, the band's number, its peak level (dB RMS), the time that it rises to its peak (seconds), and its two fades as
  a tone's`;


export function main(args, context) {
    const {root, lib, log} = scriptContext(context);
    const readAll = (file) => (
        Object.assign({}, ...['drums', 'perc', 'latin'].map((folder) => JSON.parse(readFileSync(`${root}/${folder}/${file}`, 'utf-8'))))
    );
    const measured = readAll('measured.json');
    const shifts = readAll('shifts.json');
    // a shaker's bands below 250 Hz are its recording's rumble
    for (const hit of measured.shaker) {
        hit.bands = hit.bands.map((band, ix) => (25 * 2 ** (ix / 3) < 250 ? [-120, 0, -200, 0.05, -200] : band));
    }
    const sounds = Object.entries(measured).map(([name, hits]) => [
        name, linesText(hits.map((hit, ix) => valueText(hitData(hit, shifts[name][ix], 1, 60))), '    ')
    ]);
    const text = objectText(Object.fromEntries(sounds));
    log('bytes', spliceData('drums', {'name': 'drumData', 'doc': DOC, 'type': 'Object', text}, lib));
}
runScript(import.meta, main);
