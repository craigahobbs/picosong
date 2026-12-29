// Fit a plucked instrument's knock (a string's pluck's noise, or a piano's hammer's) to its recordings -> <folder>/knocks.json
//
// usage: node knocks.js <folder>   (from model.json - see gmodel.js - and the recordings)
//
// A knock is noise in third-octave bands. At each dynamic, each band has its level at middle C (dB - its noise's RMS), its slope
// (dB per semitone), and its fade (dB per second) - the knock that makes the library's notes measure as their recordings do: a
// recording's noise is measured between its note's tones, in frames from its pluck, and what's measured there of a synthesized
// note is its tones' own (as they start together, they're heard between themselves), its knock's, and its recording's background.
import {DYNS, tableAt} from './gmodel.js';
import {SR, mean, median, noteFrequency, spectrum} from './dsp.js';
import {cutoffOf, noteRecordings} from './pluckedNote.js';
import {madeDynamics, top} from './dynamics.js';
import {powerGain, soundsOf} from './fades.js';
import {readFileSync, writeFileSync} from 'node:fs';
import {runScript, scriptContext} from './script.js';
import {bandResonator} from '../lib/instruments/util.js';

// The third-octave bands' centers, from 50 Hz to 12.5 kHz (the library's), and a band's edges
export const KNOCK_BANDS = Array.from({'length': 25}, (unused, ix) => 50 * 2 ** (ix / 3));
const EDGE = 2 ** (1 / 6);

const power = (level) => 10 ** (level / 10);
const level = (value) => 10 * Math.log10(value);
const RATE = Math.LN10 / 10;


//
// Measuring
//

// A note's partials' frequencies, up to 16 kHz
export function partialFrequencies({note, tuning, cents, 'B': inharmonicity}) {
    const f0 = noteFrequency(note + tuning / 100, cents);
    const frequencies = [];
    for (let number = 1; number <= 250; number++) {
        const frequency = number * f0 * Math.sqrt(1 + inharmonicity * number * number);
        if (frequency > 16000) { break; }
        frequencies.push(frequency);
    }
    return frequencies;
}

// The bands' powers in frames - each frame's time (its middle, from the onset), its bands' total powers ("all"), and their noise's
// between the partials: a band's bins that aren't near a partial, at their median power (a noise's median is its mean, times ln 2 -
// and a mean would have what's left of the tones), as if the band had only them. A band that has no such bins has none (null).
const HOP = 512;
const MEDIAN_LEAST = 6;
export function bandFrames(samples, onset, seconds, size, frequencies, hop = HOP) {
    const hz = SR / size;
    const isPartial = new Uint8Array(size / 2);
    for (const frequency of frequencies) {
        const last = Math.min(Math.ceil(frequency / hz + 2.5), size / 2 - 1);
        for (let bin = Math.max(0, Math.floor(frequency / hz - 2.5)); bin <= last; bin++) { isPartial[bin] = 1; }
    }
    const bins = KNOCK_BANDS.map((center) => (
        [Math.max(1, Math.ceil(center / EDGE / hz)), Math.min(size / 2, Math.ceil(center * EDGE / hz))]
    ));
    const frames = [];
    for (let start = onset; (start - onset) / SR < seconds; start += hop) {
        const powers = spectrum(samples, start, size).map((value) => value * value);
        const all = [], between = [];
        for (const [low, high] of bins) {
            const noise = [];
            let total = 0;
            for (let bin = low; bin < high; bin++) {
                total += powers[bin];
                if (!isPartial[bin]) { noise.push(powers[bin]); }
            }
            all.push(high > low ? total : null);
            between.push(noise.length ? (noise.length >= MEDIAN_LEAST ? median(noise) / Math.LN2 : mean(noise)) * (high - low) : null);
        }
        frames.push({'time': (start - onset + size / 2) / SR, all, between});
    }
    return frames;
}

// How much of each band's noise (its RMS 1) is measured in each band, by the frames' size - [the measured band][the noise's band]
const spills = new Map();
export function bandSpill(size) {
    if (!spills.has(size)) {
        const columns = KNOCK_BANDS.map((center) => {
            const {a1, a2} = bandResonator(center, SR);
            const lead = SR;
            const noise = new Float32Array(4 * SR);
            let state = 12345, y1 = 0, y2 = 0, total = 0;
            for (let ix = -lead; ix < noise.length; ix++) {
                state ^= state << 13; state ^= state >>> 17; state ^= state << 5;
                const value = state / 0x80000000 + a1 * y1 + a2 * y2;
                y2 = y1; y1 = value;
                if (ix >= 0) { noise[ix] = value; total += value * value; }
            }
            const frames = bandFrames(noise, 0, 3.8, size, [], 4 * HOP);
            return KNOCK_BANDS.map((unused, ix) => mean(frames.map(({all}) => all[ix] ?? 0)) / (total / noise.length));
        });
        spills.set(size, KNOCK_BANDS.map((unused, ix) => columns.map((column) => column[ix])));
    }
    return spills.get(size);
}

// A note's tones, as the library plays them - its partials' two sounds, a little detuned from each other
const DETUNE = 0.8;
export function noteTones({partials, ...note}, lead, seconds) {
    const samples = new Float32Array(lead + Math.round(seconds * SR));
    const frequencies = partialFrequencies(note);
    for (const partial of partials.filter(([number]) => number <= frequencies.length)) {
        const [number, , first, , second] = partial;
        const [prompt, after] = soundsOf(partial);
        for (const [amplitude, fade, cents] of [[prompt, first, -DETUNE / 2], [after, second, DETUNE / 2]]) {
            const turn = 2 * Math.PI * frequencies[number - 1] * 2 ** (cents / 1200) / SR;
            const shrink = 10 ** (fade / 20 / SR);
            const re = Math.cos(turn) * shrink, im = Math.sin(turn) * shrink;
            let across = 0, value = amplitude;
            for (let ix = lead; ix < samples.length; ix++) {
                samples[ix] += value;
                const next = across * re - value * im;
                value = across * im + value * re; across = next;
            }
        }
    }
    return samples;
}

// What a note's recording says of each band - its points: each frame's time, the level that's measured in it, the power there that
// isn't the knock's (the note's tones', and the recording's background's - its noise's mean from BACKGROUND seconds in, when the knock
// is gone), and its weight (its level's - a tenth for each 30 dB below the band's loudest). A band that its tones fill says only how loud
// its knock is at most ("isMost"), and one that's too narrow for the frame's bins says nothing.
const SECONDS = 0.8;
const BACKGROUND = [0.7, 1.5];
const LEAD = Math.round(0.05 * SR);
export function notePoints(row, recording) {
    const frequencies = partialFrequencies(row);
    const size = Math.min(4096, Math.max(1024, 2 ** Math.ceil(Math.log2(8 * SR / frequencies[0]))));
    const recorded = bandFrames(recording, 0, recording.length / SR - size / SR, size, frequencies);
    const tones = bandFrames(noteTones(row, LEAD, SECONDS + 0.2), LEAD, SECONDS, size, frequencies).slice(0, recorded.length);
    const late = recorded.filter(({time}) => time >= BACKGROUND[0] && time <= BACKGROUND[1]);
    const background = late.length >= 8 ? late : recorded.slice(-30);
    return KNOCK_BANDS.map((unused, ix) => {
        const isMost = recorded[0].between[ix] === null;
        if (recorded[0].all[ix] === null) { return null; }
        const levels = recorded.map(({all, between}) => level(isMost ? all[ix] : between[ix]));
        const loudest = Math.max(...levels);
        const floor = isMost ? 0 : mean(background.map(({between}) => between[ix]));
        const points = tones.map(({between}, frame) => (
            [recorded[frame].time, levels[frame], isMost ? 0 : between[ix] + floor, 10 ** ((levels[frame] - loudest) / 30)]
        ));
        return {'position': row.note - 60, size, isMost, points};
    });
}


//
// Fitting
//

// A knock's band's power (its fit's - its level at middle C, its slope, and its fade) in a note's frames - a function of the frame's
// index, in order (the frames are evenly spaced, so each is the one before it, faded)
function bandPowers({start, slope, fade}, position, size, time) {
    const rate = -fade * RATE;
    const shrink = Math.exp(-rate * HOP / SR);
    let value = power(start + slope * position) * powerGain(rate, size / SR) * Math.exp(-rate * time) / shrink;
    return () => { value *= shrink; return value; };
}

// A fit's cost (dB) - how far what's measured is from what it says, as a mean of the notes' errors, and how far off they are together
// (half of their median), and its slope's distance from a knock's typical slope (SLOPE, dB per semitone - a band's few notes don't
// say much of its own, and an instrument's bands' together don't say more). A fit that's no better than one that costs "most" isn't
// finished.
//
// A noise's typical level (dB) is a little below its power's mean's, in a band of few bins, so a knock is found 1 or 2 dB quieter than it
// is in the narrow bands. Corrected, a known knock is found as loud as it is, but the library's notes measured farther from their
// recordings (0.037 dB, standard error 0.005) - a recording has more between its tones than its knock - so it isn't.
const SLOPE = 0.2;
function fitCost(fit, notes, most) {
    const signed = [];
    let total = 0;
    for (const {position, size, isMost, own, points, rest} of notes) {
        const next = bandPowers(fit, position, size, points[0][0]);
        let sum = 0, sumSigned = 0, weights = 0;
        points.forEach(([, measured, , weight], ix) => {
            const over = level(rest[ix] + own * next()) - measured;
            const error = isMost ? Math.max(0, over) : over;
            sum += weight * Math.abs(error); sumSigned += weight * error; weights += weight;
        });
        total += sum / weights;
        if (total / notes.length >= most) { return Infinity; }
        if (!isMost) { signed.push(sumSigned / weights); }
    }
    return total / notes.length + 0.5 * Math.abs(median(signed)) + Math.abs(fit.slope - SLOPE);
}

// Fit a band's knock to its notes' points - the best of a grid of levels and fades, refined
const NOTES_LEAST = 4;
const FADES = [-20, -30, -45, -65, -100, -150, -220, -320, -450];
const [FADE_MOST, FADE_LEAST, SLOPE_MOST] = [-600, -10, 1.5];
const STEPS = [[3, 1.3], [1.5, 1.15], [0.7, 1.07]];
function fitBand(notes, loudest) {
    let best = {'cost': Infinity};
    const attempt = (fit) => {
        const cost = fitCost(fit, notes, best.cost);
        if (cost < best.cost) { best = {...fit, cost}; }
    };
    for (const fade of FADES) { for (let down = -12; down <= 40; down += 4) { attempt({'start': loudest - down, 'slope': SLOPE, fade}); } }
    const middle = mean(notes.filter(({isMost}) => !isMost).map(({position}) => position));
    for (const [up, faster] of STEPS) {
        for (let round = 0, before = Infinity; round < 6 && best.cost < before - 0.002; round++) {
            before = best.cost;
            for (const [levels, fades] of [[up, 1], [-up, 1], [0, faster], [0, 1 / faster], [up, faster], [-up, 1 / faster]]) {
                attempt({...best, 'start': best.start + levels, 'fade': Math.min(FADE_LEAST, Math.max(FADE_MOST, best.fade * fades))});
            }
            // (a slope is turned around the notes' middle)
            for (const turn of [0.2, 0.05, -0.05, -0.2]) {
                const turned = Math.max(-SLOPE_MOST, Math.min(SLOPE_MOST, best.slope + turn));
                attempt({...best, 'slope': turned, 'start': best.start - (turned - best.slope) * middle});
            }
        }
    }
    return best;
}

// Fit a dynamic's knock to its notes' points (see notePoints) - band by band, each with what the others' noise spills
// into it, over and over (SWEEPS). A band that can't be measured has the nearest one's that can.
const SWEEPS = 5;
export function fitKnock(notes) {
    const bands = KNOCK_BANDS.map((unused, ix) => notes.map((points) => points[ix]).filter((points) => points !== null));
    const measured = bands.map((points) => points.filter(({isMost}) => !isMost));
    const loudest = measured.map((points) => mean(points.map((note) => note.points[0][1] - SLOPE * note.position)));

    const fits = KNOCK_BANDS.map(() => null);
    for (let sweep = 0; sweep < SWEEPS; sweep++) {
        for (const ix of KNOCK_BANDS.keys()) {
            if (measured[ix].length < NOTES_LEAST) { continue; }
            fits[ix] = fitBand(bands[ix].map(({position, size, isMost, points}) => {
                const spill = bandSpill(size)[ix];
                const others = [...fits.entries()].filter(([other, fit]) => fit !== null && other !== ix && spill[other] > 1e-7).map(
                    ([other, fit]) => [spill[other], bandPowers(fit, position, size, points[0][0])]
                );
                const rest = points.map(([, , base]) => others.reduce((sum, [share, next]) => sum + share * next(), base));
                return {position, size, isMost, points, rest, 'own': spill[ix]};
            }), loudest[ix]);
        }
    }
    const fitted = [...fits.keys()].filter((ix) => fits[ix] !== null);
    const kept = fits.map((unused, ix) => (
        fits[fitted.reduce((best, other) => (Math.abs(other - ix) < Math.abs(best - ix) ? other : best))]
    ));
    return {
        'levels': kept.map(({start}) => Math.round(start * 10) / 10),
        'slopes': kept.map((fit) => Math.round(fit.slope * 100) / 100),
        'fades': kept.map(({fade}) => Math.round(fade)),
        'cost': mean(fitted.map((ix) => fits[ix].cost))
    };
}


//
// The instruments' knocks
//

// The notes that a folder's knock is fitted to - the piano's from C3 (a lower note's partials are too near each other), and a
// pizzicato instrument's that the library plays of it
export const PLAYED = {'piano': [48, 108], 'pizz/cello': [36, 54], 'pizz/viola': [55, 66], 'pizz/violin': [67, 84]};

// The knock of a dynamic that an instrument isn't recorded at - its mf's, as much louder (or softer) as the electric guitar's is, of its
// notes' strongest partials (but a harpsichord's is its mf's)
export function madeKnock(knock, dyn, guitar, guitarNotes) {
    const middle = median(guitarNotes.map(({note}) => note)) - 60;
    const loudness = (name) => mean(guitar[name].levels.map((value, ix) => value + guitar[name].slopes[ix] * middle));
    const tops = guitarNotes.filter((row) => row.dyn === dyn).flatMap((row) => {
        const mf = guitarNotes.find((other) => other.dyn === 'mf' && other.note === row.note) ?? null;
        return mf === null ? [] : [top(row) - top(mf)];
    });
    const louder = loudness(dyn) - loudness('mf') - mean(tops);
    return {...knock, 'levels': knock.levels.map((value) => Math.round((value + louder) * 10) / 10)};
}


export function main([folder], context) {
    const {root, log} = scriptContext(context);
    const readJSON = (name, file) => JSON.parse(readFileSync(`${root}/${name}/${file}`, 'utf-8'));
    const [low, high] = PLAYED[folder] ?? [0, 127];
    const model = readJSON(folder, 'model.json');
    const notes = model.notes.filter(({note}) => note >= low && note <= high);
    const recordingOf = noteRecordings(`${root}/${folder}`, cutoffOf(folder));
    const made = madeDynamics(folder);
    const knocks = {};
    for (const dyn of DYNS.filter((name) => !made.includes(name))) {
        const rows = notes.filter((row) => row.dyn === dyn);
        const played = (row) => ({...row, ...tableAt(model, row.note, DYNS.indexOf(dyn))});
        const {cost, ...knock} = fitKnock(rows.map((row) => notePoints(played(row), recordingOf(row, 4))));
        knocks[dyn] = {'notes': [rows[0].note, rows.at(-1).note], ...knock};
        log(dyn, 'cost', cost.toFixed(2), JSON.stringify(knocks[dyn]));
    }
    for (const dyn of made) {
        knocks[dyn] = folder === 'harpsi' ? knocks.mf :
            madeKnock(knocks.mf, dyn, readJSON('eguitar', 'knocks.json'), readJSON('eguitar', 'model.json').notes);
    }
    writeFileSync(`${root}/${folder}/knocks.json`, JSON.stringify(knocks));
}
runScript(import.meta, main);
