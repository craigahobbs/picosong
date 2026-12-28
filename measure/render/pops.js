// Find a render's clicks - its first channel's samples whose second difference stands far above its neighborhood's
// usage: node pops.js <a render's WAV> [<how many times its neighborhood's - 8>]
import {runScript, scriptContext} from '../script.js';
import {SR} from '../dsp.js';
import {readWav} from '../wav.js';


export function findPops(samples, least) {
    const bends = samples.map((value, ix) => (ix < 2 ? 0 : value - 2 * samples[ix - 1] + samples[ix - 2]));
    const half = 441;
    const powers = new Float64Array(samples.length + 1);
    bends.forEach((bend, ix) => { powers[ix + 1] = powers[ix] + bend * bend; });
    const pops = [];
    for (let ix = half; ix < samples.length - half; ix++) {
        const bend = Math.abs(bends[ix]);
        if (bend < 0.02) { continue; }
        const around = Math.sqrt((powers[ix + half] - powers[ix - half] - bend * bend) / (2 * half));
        const ratio = bend / Math.max(around, 1e-6);
        if (ratio <= least) { continue; }
        // the pops within 50 ms are one - the strongest
        if (pops.length && ix - pops.at(-1).ix < 0.05 * SR) {
            if (ratio > pops.at(-1).ratio) { pops[pops.length - 1] = {ix, ratio, bend}; }
        } else {
            pops.push({ix, ratio, bend});
        }
    }
    return pops;
}

export function main([path, leastText = '8'], context) {
    const {log} = scriptContext(context);
    const pops = findPops(readWav(path), Number(leastText));
    log(pops.length, 'pops');
    log(pops.slice(0, 40).map(({ix, ratio, bend}) => `${(ix / SR).toFixed(3)}s x${ratio.toFixed(0)} ${bend.toFixed(3)}`).join('\n'));
}
runScript(import.meta, main);
