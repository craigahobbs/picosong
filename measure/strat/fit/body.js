// A guitar's body, as a microphone hears it - its resonances' frequencies, and how fast each fades. When a string is let go, its push
// on the bridge is gone at once, and the body rings: under a high note's first partial, that's all that's heard. So they're the
// peaks that the loud high notes share there, whatever note is played. (An open string that rings with the note is heard there,
// too, but its peak is narrow, and it lasts.)
//
// Above a high note's first partial, its own partials hide the resonances, and they're too near each other to be told apart. A plate's
// are about as far apart at any frequency, so they're put there evenly - each a little off its place, or they'd beat together - and
// fade as what's heard between the notes' partials does. How loud each is, is learned (closedFit.js) - those of each third of an
// octave together.
//
// usage: node fit/body.js <name>   -> fit/<name>Body.json, in groups that are as loud as each other (closedFit.js reads it, if the
// guitar's file says that it has a "body")

import {SR, mean, noteFrequency, spectrum} from '../../dsp.js';
import {runScript, scriptContext} from '../../script.js';
import {median} from './search.js';
import {readGuitar} from './guitar.js';
import {recordingNote} from './recording.js';
import {writeFileSync} from 'node:fs';

// The high notes' spectra: from C5 up, over the first 0.19 s, below this share of a note's first partial
const LOWEST_NOTE = 72, SIZE = 8192, PADDED = 8, UNDER = 0.9;
// A resonance is the highest within this of it (Hz), above this level (dB re a note's strongest partial), from this frequency
const APART = 9, LEAST = -62, FROM = 60;
// Its fade is its level's slope at these times (s)
const TIMES = [0.005, 0.02, 0.035, 0.05, 0.065, 0.08];
// The resonances that are too near each other: from and to (Hz), how far apart (Hz), and their fade (dB/s)
const DENSE = {'from': 868, 'to': 5600, 'apart': 28, 'rate': 190};
// A number's place between 0 and 1 that's unlike its neighbors'
const GOLDEN = (Math.sqrt(5) - 1) / 2;

const decibels = (level) => 20 * Math.log10(level + 1e-9);

// A sound's level (dB) at a frequency, at a time
function levelAt(samples, frequency, time) {
    const size = Math.round(Math.max(8 / frequency, 0.03) * SR), start = Math.round(time * SR);
    let real = 0, imaginary = 0;
    for (let ix = 0; ix < size; ix++) {
        const value = samples[start + ix] * (0.5 - 0.5 * Math.cos(2 * Math.PI * (ix + 0.5) / size));
        const phase = 2 * Math.PI * frequency * ix / SR;
        real += value * Math.cos(phase);
        imaginary += value * Math.sin(phase);
    }
    return decibels(4 * Math.hypot(real, imaginary) / size);
}

// How fast a sound fades at a frequency (dB/s)
function fadeAt(samples, frequency) {
    const levels = TIMES.map((time) => levelAt(samples, frequency, time)), middle = mean(TIMES);
    const spread = TIMES.reduce((sum, time) => sum + (time - middle) ** 2, 0);
    return -TIMES.reduce((sum, time, tx) => sum + (time - middle) * levels[tx], 0) / spread;
}

// The resonances under some notes' first partials - notes: [{samples, f1 (its first partial, Hz)}] -> [[Hz, dB/s]]
export function resonancesUnder(notes) {
    const bin = SR / SIZE / PADDED, spectra = notes.map(({samples, f1}) => {
        const levels = spectrum(samples, 0, SIZE, PADDED), most = levels.reduce((all, level) => Math.max(all, level), 0);
        return {samples, 'top': UNDER * f1, 'levels': levels.map((level) => decibels(level / most))};
    });
    const heardAt = (frequency) => spectra.filter(({top}) => frequency < top), top = Math.max(...spectra.map((each) => each.top));
    const shared = Array.from({'length': Math.floor(top / bin)}, (unused, at) => (
        median(heardAt(at * bin).map(({levels}) => levels[at]))
    ));
    const around = Math.round(APART / bin);
    return shared.flatMap((level, at) => {
        const highest = level === Math.max(...shared.slice(Math.max(0, at - around), at + around + 1));
        const frequency = at * bin;
        if (!highest || level < LEAST || frequency < FROM || at + around >= shared.length) { return []; }
        return [[Math.round(frequency), Math.round(median(heardAt(frequency).map(({samples}) => fadeAt(samples, frequency))))]];
    });
}

// The resonances that are too near each other to be found, by the third of an octave
export function denseResonances({from, to, apart, rate} = DENSE) {
    const all = Array.from({'length': Math.ceil((to - from) / apart)}, (unused, ix) => (
        [Math.round(from + apart * (ix + (ix * GOLDEN) % 1)), rate]
    ));
    return [...Map.groupBy(all, ([frequency]) => Math.round(3 * Math.log2(frequency / 1000))).values()];
}

// The knock - the burst of noise that a hard pluck starts with, on every instrument that was recorded. It's heard between a high note's
// partials, and it's even across them. (Its fade is measured between them, from 1.5 to 7 kHz, over its first 16 ms: 825 to 940 dB/s on
// the archtop's loudest notes, and slower on the bass's. The fits are as near at any from 500 to 900)
export const KNOCK = denseResonances({'from': 200, 'to': 9500, 'apart': 40, 'rate': 700});

export function main([name], context) {
    const {root, log} = scriptContext(context), folder = `${root}/strat/`, {guitar, notes} = readGuitar(folder, name, null);
    const loud = Object.keys(guitar.forces).slice(-2);
    const high = notes.filter(({note, dynamic}) => note >= LOWEST_NOTE && loud.includes(dynamic));
    const found = resonancesUnder(high.map(({path, cache, note}) => ({
        'samples': recordingNote(path, cache), 'f1': noteFrequency(note)
    }))).filter(([frequency]) => frequency < DENSE.from);
    const groups = [...found.map((resonance) => [resonance]), ...denseResonances()];
    writeFileSync(`${folder}fit/${name}Body.json`, `[\n${groups.map((group) => `    ${JSON.stringify(group)}`).join(',\n')}\n]\n`);
    const heard = found.map(([frequency, rate]) => `${frequency} Hz (${rate} dB/s)`).join(', ');
    log(`${high.length} notes, ${found.length} resonances: ${heard}`);
}

runScript(import.meta, main);
