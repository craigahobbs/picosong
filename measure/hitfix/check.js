// Each measured hit's lasting noise - its recording's and its synthesized hit's: the noise between the tones (each
// third-octave band's median bin power, which a tone's few bins don't move - above about 280 Hz) as a share of all the
// hit's power, at 0.05, 0.3, and 1 second after the hit. A synthesized hit whose noise is much more of it than its
// recording's is a measurement that took a tone for noise.
// usage: node check.js [<name> ...]
import {SR, findHit, spectrum} from '../dsp.js';
import {measuredHitSamples, measuredSamples} from '../lib.js';
import {readFloats, readMono} from '../wav.js';
import {runScript, scriptContext} from '../script.js';
import {readFileSync} from 'node:fs';

const SIZE = 8192;


// A moment's power, and the noise's share of it (dB) - silence has none
export function lastingNoise(samples, seconds) {
    const power = spectrum(samples, findHit(samples) + Math.round(seconds * SR), SIZE).map((magnitude) => (magnitude * SIZE / 4) ** 2);
    const total = power.subarray(1).reduce((sum, value) => sum + value, 0);
    let noise = 0;
    for (let center = 100; center < 16001; center *= 2 ** (1 / 3)) {
        const bins = power.slice(Math.ceil(center * 2 ** (-1 / 6) * SIZE / SR), Math.floor(center * 2 ** (1 / 6) * SIZE / SR) + 1).sort();
        // a band of few bins is a tone's, if there is one - its median isn't the noise
        if (bins.length >= 12) { noise += bins[Math.floor(bins.length / 2)] / Math.LN2 * bins.length; }
    }
    return [10 * Math.log10(total + 1e-30), 10 * Math.log10((total > 0 ? Math.min(noise, total) / total : 0) + 1e-30)];
}


// The measured hits - each one's set, its name, its take, and its recording's and its synthesized hit's samples
function* measuredHits(root) {
    const read = (folder) => Object.entries(JSON.parse(readFileSync(`${root}/${folder}/measured.json`, 'utf-8')));
    for (const [set, pathOf] of [
        ['drums', (name, {vl}) => `mix/${name}.${vl}.f32`],
        ['perc', (name, {file}) => `mono/${file}.f32`],
        ['latin', (name, {file}) => `mono/${file}.f32`]
    ]) {
        for (const [name, takes] of read(set)) {
            for (const [dynamic, take] of takes.entries()) {
                yield [
                    set === 'drums' ? 'drum' : set, name, dynamic,
                    () => readFloats(`${root}/${set}/${pathOf(name, take)}`), () => measuredHitSamples(name, dynamic, SR)
                ];
            }
        }
    }
    const seen = new Set();
    for (const [name, takes] of read('mallets')) {
        for (const {file, note, dynamic} of takes) {
            const take = `${note}/${dynamic}`;
            if (seen.has(name + take)) { continue; }
            seen.add(name + take);
            yield [
                'mallet', name, take, () => readMono(`${root}/mallets/${name}/dl/${file}`), () => measuredSamples(name, note, dynamic, SR)
            ];
        }
    }
}

export function main(names, context) {
    const {root, log} = scriptContext(context);
    const worst = {};
    for (const [set, name, take, recordedOf, synthOf] of measuredHits(root)) {
        if (names.length && !names.includes(name)) { continue; }
        const [recorded, synth] = [recordedOf(), synthOf()].map((samples) => {
            const [start] = lastingNoise(samples, 0.02);
            return [0.05, 0.3, 1].map((seconds) => {
                const [power, noise] = lastingNoise(samples, seconds);
                return {seconds, 'power': power - start, noise};
            });
        });
        const cell = ({power, noise}) => `${power.toFixed(0).padStart(3)}/${noise.toFixed(0).padStart(3)}`;
        // the noise's excess, while the synthesized hit is still sounding
        const excess = Math.max(...recorded.map((rec, ix) => (
            rec.seconds > 0.1 && synth[ix].power > -40
                ? synth[ix].noise + synth[ix].power - Math.max(rec.noise + rec.power, -60)
                : -Infinity
        )));
        worst[name] = Math.max(worst[name] ?? -Infinity, excess);
        const cells = recorded.map((rec, ix) => `${rec.seconds}s rec ${cell(rec)} syn ${cell(synth[ix])}`);
        log(set.padEnd(6), name.padEnd(12), String(take).padEnd(6), cells.join(' | '),
            ' excess', excess.toFixed(0));
    }
    log("\nworst excess (dB) - the synthesized lasting noise over the recording's, relative to each hit's start:");
    log(Object.entries(worst).map(([name, excess]) => `${name} ${excess.toFixed(0)}`).join(', '));
}
runScript(import.meta, main);
