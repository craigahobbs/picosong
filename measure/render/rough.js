// Roughness by second - how much a render's loudness flutters at 20-150 Hz (its 2 ms envelope's modulation, dB of its
// mean) - for the worst seconds
// usage: node rough.js <a render's WAV> [<how many seconds - 12>]
import {SR, mean, median, rmsOf, spectrum} from '../dsp.js';
import {runScript, scriptContext} from '../script.js';
import {readMono} from '../wav.js';


// The roughness of each second that isn't silent - [the second, its roughness]
export function roughness(samples) {
    const hop = 88;     // a 500 Hz envelope
    const envelope = [];
    for (let start = 0; start + hop < samples.length; start += hop) { envelope.push(rmsOf(samples, start, start + hop)); }
    const rows = [];
    for (let second = 0; second + 1 < samples.length / SR; second++) {
        const levels = envelope.slice(second * 500, second * 500 + 512);
        const level = mean(levels);
        if (level < 0.005) { continue; }
        let power = 0;
        spectrum(levels.map((value) => value - level), 0, 512).forEach((magnitude, bin) => {
            const frequency = bin * 500 / 512;
            if (frequency >= 20 && frequency <= 150) { power += magnitude ** 2; }
        });
        rows.push([second, 10 * Math.log10(power + 1e-20) - 20 * Math.log10(level)]);
    }
    return rows;
}

export function main([path, countText = '12'], context) {
    const {log} = scriptContext(context);
    const rows = roughness(readMono(path));
    const middle = median(rows.map(([, rough]) => rough));
    const roughest = rows.sort((row1, row2) => row2[1] - row1[1]).slice(0, Number(countText));
    log('median', middle.toFixed(1), '| worst', roughest.map(([second, rough]) => `${second}s:${(rough - middle).toFixed(1)}`).join(' '));
}
runScript(import.meta, main);
