// How evenly the library's instruments play - each instrument's notes that stand out from the notes around them (the middle of the
// three below and the three above), by both of a sound level meter's measures: a note's loudest moment, and its whole sound
//
// usage: node evenness.js [<an instrument> ...]    -> each instrument's (or every one's) notes that stand out by more than 3 dB
import {SR, aWeight, median, noteName, pitchNumber, spectrum} from './dsp.js';
import {instrumentGet, instrumentNames, instrumentsLoad} from '../lib/instruments/index.js';
import {runScript, scriptContext} from './script.js';
import {instruments} from '../lib/music.js';

// The volumes that the notes are played at, a note's time (seconds), and the meter's (its "fast" - seconds)
const VOLUMES = [0.4, 0.7];
const SECONDS = 0.3;
const FAST = 0.125;
const LEAST = 3;


// A note's levels (dB, A-weighted) - its loudest moment's, and its whole sound's
const SIZE = 1024;
const KEPT = Math.exp(-SIZE / 2 / SR / FAST);
const WEIGHTS = Float64Array.from({'length': SIZE / 2}, (unused, bin) => aWeight(bin * SR / SIZE) ** 2);
export function noteLevels(samples) {
    let level = 0, loudest = 0, total = 0;
    for (let start = -SIZE / 2; start < samples.length; start += SIZE / 2) {
        const power = spectrum(samples, start, SIZE).reduce((sum, magnitude, bin) => sum + magnitude ** 2 * WEIGHTS[bin], 0);
        level = level * KEPT + power * (1 - KEPT);
        loudest = Math.max(loudest, level);
        total += power;
    }
    return [loudest, total].map((power) => 10 * Math.log10(power));
}


// How far each of an instrument's notes is from the notes around it - [the note, its volume, its loudest moment's difference (dB), its
// whole sound's] - but its three lowest and its three highest, which have notes on one side only
function noteDifferences({name, low, high}) {
    const lowest = pitchNumber(low);
    const {samples, dynamic} = instrumentGet(name);
    return VOLUMES.flatMap((volume) => {
        const levels = Array.from({'length': pitchNumber(high) - lowest + 1}, (unused, ix) => (
            noteLevels(samples(lowest + ix, dynamic(volume), SR, {'seconds': SECONDS}))
        ));
        return levels.slice(3, -3).map((own, ix) => {
            const near = [...levels.slice(ix, ix + 3), ...levels.slice(ix + 4, ix + 7)];
            return [noteName(lowest + ix + 3), volume, ...own.map((level, measure) => level - median(near.map((other) => other[measure])))];
        });
    });
}


export async function main(names, context) {
    const {log} = scriptContext(context);
    await instrumentsLoad();
    for (const instrument of instruments.filter(({name}) => (names.length ? names : instrumentNames).includes(name))) {
        const differences = noteDifferences(instrument);
        const out = differences.filter(([, , ...both]) => both.some((difference) => Math.abs(difference) > LEAST));
        log(
            instrument.name.padEnd(16), `${out.length} of ${differences.length}`,
            out.map(([note, volume, ...both]) => `${note}@${volume}:${both.map((value) => value.toFixed(1)).join('/')}`).join(' ')
        );
    }
}
await runScript(import.meta, main);
