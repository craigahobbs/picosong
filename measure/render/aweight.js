// The loudness, A-weighted and flat, of the new sound's renders of songs (out/ - see render.js), against the old sound's
// usage: node aweight.js <song> ...
import {SR, aWeight, spectrum} from '../dsp.js';
import {runScript, scriptContext} from '../script.js';
import {readMono} from '../wav.js';


// Samples' levels (dB) - A-weighted, flat, and above 2 kHz (of the flat)
export function levelsOf(samples) {
    let weighted = 0, flat = 0, high = 0;
    for (let start = 0; start + 4096 < samples.length; start += 8192) {
        for (const [bin, magnitude] of spectrum(samples, start, 4096).entries()) {
            const frequency = bin * SR / 4096;
            weighted += (magnitude * aWeight(frequency)) ** 2;
            flat += bin ? magnitude ** 2 : 0;
            high += frequency > 2000 ? magnitude ** 2 : 0;
        }
    }
    return {'weighted': 10 * Math.log10(weighted), 'flat': 10 * Math.log10(flat), 'high': 10 * Math.log10(high / flat)};
}

export function main(songs, context) {
    const {root, log} = scriptContext(context);
    for (const song of songs) {
        const [before, after] = ['pub', 'new'].map(
            (build) => levelsOf(readMono(`${root}/render/out/carnation-${build}-${song}-stream.wav`))
        );
        log(song.padEnd(16), 'A-weighted new-old', (after.weighted - before.weighted).toFixed(1),
            'dB; flat', (after.flat - before.flat).toFixed(1),
            'dB; above 2 kHz old', before.high.toFixed(1), 'new', after.high.toFixed(1));
    }
}
runScript(import.meta, main);
