// A scoring tool - the perceptual distance between a modeled instrument and real ones, note by note and dynamic by
// dynamic, by the ear model (../ear.mjs: ERB-band auditory spectra at moments through a note, each band's level re the
// note's loudest, A-weighted, floored at -60 dB). It judges; it doesn't tune - nothing it finds is fed back into a
// control or a constant (see constants.mjs).
//
// A note's distance is the ear model's per-moment distance (the loudness-weighted mean absolute band difference, dB),
// averaged in three groups, each weighted by its moments' loudness (a moment where both notes are below the floor
// counts for nothing): the attack (the first 23 ms, and from 10 ms), the balance of tones (from 50 ms and 200 ms), and
// the decay (from 0.6, 1.5, and 3 s). Its total is the three groups' mean.
//
// The references are third-party recordings, for scoring only:
// - the glockenspiel - the Versilian Community Sample Library's (CC0 - the measured glockenspiel's takes, soft, medium,
//   and loud, as pp, mf, and ff) and the University of Iowa's orchestra bells (plastic mallets, pp, mf, and ff, and brass
//   mallets - chromatic runs, recorded in an anechoic chamber)
// - the celesta - Macsat-Rd's Freesound pack (CC0 - the measured celesta's takes, one octave, one dynamic, as mf) and
//   pjcohen's "Celesta" pack (Freesound, https://freesound.org/people/pjcohen/packs/23108/ - CC BY 4.0,
//   https://creativecommons.org/licenses/by/4.0/ - single notes across the range, as mf; its measured profiles are the
//   takes of references.json whose source is "pjcohen" - see ../README.md); both MP3 previews
//
// usage:
//   node score.mjs references <recordings folder> - measures the references' profiles into references.json (the
//     recordings: 44.1 kHz mono float WAVs - vcsl_<file>, bells.plastic.<dynamic>.<range>.wav, bells.brass.<range>.wav,
//     macsat_Celesta_<note>.wav, pj_Celesta_<name>.wav)
//   node score.mjs <glockenspiel|celesta> <round> [notes] - scores a round's data (see ROUNDS) against the references;
//     "notes" lists every note's distances
import {MOMENTS, auditorySpectrum} from '../ear.mjs';
import {SR, fft, readWav} from '../dsp.mjs';
import {readFileSync, writeFileSync} from 'node:fs';
import {barsData} from '../../static/app/bars.js';
import {struckInstrument} from '../../lib/instruments/hits.js';

const REFERENCES = new URL('references.json', import.meta.url);
const GROUPS = {'attack': [0, 1], 'balance': [2, 3], 'decay': [4, 5, 6]};
const median = (xs) => (xs.length ? xs.toSorted((a, b) => a - b)[Math.floor(xs.length / 2)] : NaN);
const noteOf = (frequency) => 69 + 12 * Math.log2(frequency / 440);


// A note's profile - each moment's auditory spectrum (dB re the note's loudest band of any moment, floored at -60)
export function profile(samples) {
    const spectra = MOMENTS.map(([start, size]) => auditorySpectrum(samples, Math.round(start * SR), size).map((value) => value / size));
    const peak = Math.max(...spectra.flatMap((bands) => [...bands]));
    return spectra.map((bands) => Array.from(bands, (value) => Math.max(-60, 10 * Math.log10(Math.max(value / peak, 1e-12)))));
}


// The distance between two profiles - each group's, and their mean
export function distance(profileA, profileB) {
    const moments = profileA.map((bandsA, ixMoment) => {
        let [sum, weights] = [0, 0];
        bandsA.forEach((levelA, ixBand) => {
            const levelB = profileB[ixMoment][ixBand];
            const weight = Math.max(0, Math.max(levelA, levelB) + 60) / 60;
            sum += weight * Math.abs(levelA - levelB);
            weights += weight;
        });
        return {sum, weights};
    });
    const groups = Object.fromEntries(Object.entries(GROUPS).map(([name, ixMoments]) => {
        const sum = ixMoments.reduce((total, ix) => total + moments[ix].sum, 0);
        const weights = ixMoments.reduce((total, ix) => total + moments[ix].weights, 0);
        return [name, weights ? sum / weights : 0];
    }));
    return {...groups, 'total': (groups.attack + groups.balance + groups.decay) / 3};
}


// The recording's mono samples from its onset (2 ms before the level first rises 30 dB above its quietest 10 ms before
// its peak), for 4 seconds
function fromOnset(samples, start = 0, end = samples.length) {
    const win = 441;
    const levels = [];
    for (let at = start; at + win <= end; at += win) {
        let sum = 0;
        for (let ix = at; ix < at + win; ix++) { sum += samples[ix] * samples[ix]; }
        levels.push(10 * Math.log10(sum / win + 1e-20));
    }
    const ixPeak = levels.indexOf(Math.max(...levels));
    const floor = ixPeak > 0 ? Math.min(...levels.slice(0, ixPeak)) : -Infinity;
    const threshold = Math.max(floor + 30, levels[ixPeak] - 40);
    const ixRise = levels.findIndex((level) => level > threshold);
    // the rise, to the sample - the first sample whose magnitude exceeds 1% of the peak's
    let onset = start + ixRise * win;
    const peakValue = Math.max(...Array.from(samples.subarray(start + ixPeak * win, start + (ixPeak + 1) * win), Math.abs));
    while (onset < end && Math.abs(samples[onset]) < 0.01 * peakValue) { onset++; }
    onset = Math.max(start, onset - Math.round(0.002 * SR));
    return samples.slice(onset, Math.min(end, onset + 4 * SR));
}


// A take's fundamental - the loudest peak from 50 to 250 ms that has none below it within 20 dB, between 100 Hz and
// 8 kHz (a struck bar's fundamental is its lowest strong tone)
function fundamental(samples) {
    if (samples.length < 0.5 * SR) { return NaN; }
    const size = 8192;
    const re = new Float64Array(size);
    const im = new Float64Array(size);
    const start = Math.round(0.05 * SR);
    for (let ix = 0; ix < size; ix++) { re[ix] = (samples[start + ix] ?? 0) * (0.5 - 0.5 * Math.cos(2 * Math.PI * ix / size)); }
    {
        fft(re, im);
        const mag = Array.from({'length': size / 2}, (unused, ix) => Math.hypot(re[ix], im[ix]));
        const binHz = SR / size;
        const peaks = [];
        for (let ix = Math.ceil(100 / binHz); ix < 8000 / binHz; ix++) {
            if (mag[ix] > mag[ix - 1] && mag[ix] >= mag[ix + 1]) { peaks.push([ix, mag[ix]]); }
        }
        const top = Math.max(...peaks.map(([, value]) => value));
        const [ixBest] = peaks.find(([, value]) => value > top * 0.1);
        const [a, b, c] = [mag[ixBest - 1], mag[ixBest], mag[ixBest + 1]].map((value) => Math.log(value + 1e-12));
        return (ixBest + 0.5 * (a - c) / (a - 2 * b + c)) * binHz;
    }
}


// A recording high-passed (a second-order Butterworth filter) - below the instrument's lowest note, the recording's
// rumble (Iowa's is 20 dB above its noise elsewhere)
export function highPass(samples, cutoff) {
    const omega = Math.tan(Math.PI * cutoff / SR);
    const norm = 1 / (1 + Math.SQRT2 * omega + omega * omega);
    const [b0, b1, b2] = [norm, -2 * norm, norm];
    const [a1, a2] = [2 * (omega * omega - 1) * norm, (1 - Math.SQRT2 * omega + omega * omega) * norm];
    const out = new Float32Array(samples.length);
    let [x1, x2, y1, y2] = [0, 0, 0, 0];
    for (let ix = 0; ix < samples.length; ix++) {
        const x0 = samples[ix];
        const y0 = b0 * x0 + b1 * x1 + b2 * x2 - a1 * y1 - a2 * y2;
        [x2, x1, y2, y1] = [x1, x0, y1, y0];
        out[ix] = y0;
    }
    return out;
}
const CUTOFF = {'glockenspiel': 300, 'celesta': 120};


// The onsets of a run of notes - where the level (10 ms) rises 15 dB within 30 ms to within 25 dB of the run's loudest,
// at least 1.5 s after the last
function runOnsets(samples) {
    const win = 441;
    const levels = [];
    for (let at = 0; at + win <= samples.length; at += win) {
        let sum = 0;
        for (let ix = at; ix < at + win; ix++) { sum += samples[ix] * samples[ix]; }
        levels.push(10 * Math.log10(sum / win + 1e-20));
    }
    const top = Math.max(...levels);
    const onsets = [];
    for (let ix = 3; ix < levels.length; ix++) {
        if (levels[ix] > top - 25 && levels[ix] - Math.min(levels[ix - 3], levels[ix - 2]) > 15 && (onsets.length === 0 || ix - onsets.at(-1) > 150)) {
            onsets.push(ix);
        }
    }
    return onsets.map((ix) => Math.max(0, (ix - 3) * win));
}


// Measure the references' profiles
async function references(folder) {
    const measured = JSON.parse(readFileSync(new URL('../mallets/measured.json', import.meta.url), 'utf-8'));
    const takes = [];
    const add = async (source, instrument, dynamic, samples, note = null) => {
        // (a named take that sounds more than half a semitone from its name is scored as the note that it sounds)
        const frequency = fundamental(samples);
        const named = note ?? Math.round(noteOf(frequency));
        const heard = Math.abs(noteOf(frequency) - named) > 0.5 ? Math.round(noteOf(frequency)) : named;
        takes.push({source, instrument, 'note': heard, dynamic, 'cents': Math.round(100 * (noteOf(frequency) - heard)), 'profile': profile(samples).map((bands) => bands.map((x) => Math.round(10 * x) / 10))});
    };

    // the measured instruments' takes - their notes as the measured instruments have them
    for (const {file, note, dynamic} of measured.glockenspiel) {
        await add('vcsl', 'glockenspiel', dynamic, fromOnset(highPass(readWav(`${folder}/vcsl_${file}`), CUTOFF.glockenspiel)), note);
    }
    for (const {file, note, dynamic} of measured.celesta) {
        const name = file.replace(/^Celesta_/, '').replace(/_\.wav$/, '');
        await add('macsat', 'celesta', dynamic, fromOnset(highPass(readWav(`${folder}/macsat_Celesta_${name}.wav`), CUTOFF.celesta)), note);
    }

    // Iowa's runs - each note found by its onset, and named by its pitch
    for (const [mallet, dynamics] of [['plastic', ['pp', 'mf', 'ff']], ['brass', [null]]]) {
        for (const [ixDynamic, dynamicName] of dynamics.entries()) {
            for (const range of ['C5B5', 'C6B6', 'C7B7', 'C8E8']) {
                const samples = highPass(readWav(`${folder}/bells.${mallet}.${dynamicName ? `${dynamicName}.` : ''}${range}.wav`), CUTOFF.glockenspiel);
                const onsets = runOnsets(samples);
                for (const [ix, onset] of onsets.entries()) {
                    const end = ix + 1 < onsets.length ? onsets[ix + 1] : samples.length;
                    if (end - onset < 0.5 * SR) { continue; }
                    await add(`iowa-${mallet}`, 'glockenspiel', dynamicName ? ixDynamic : 2, fromOnset(samples, onset, end));
                    // (a misread take - below the run's range, or a note that's already had - is left out)
                    const added = takes.at(-1);
                    if (added.note < 72 || takes.some((take) => take !== added && take.source === added.source && take.note === added.note && take.dynamic === added.dynamic)) {
                        takes.pop();
                    }
                }
            }
        }
    }

    // pjcohen's celesta - each named by its pitch
    // (named by their sounding pitch - A#2 is below the celesta's range)
    const pitchClasses = {'C': 0, 'C#': 1, 'D': 2, 'D#': 3, 'E': 4, 'F': 5, 'F#': 6, 'G': 7, 'G#': 8, 'A': 9, 'A#': 10, 'B': 11};
    for (const name of ['A#3', 'A#4', 'C#4', 'F#4', 'F#5', 'F#6', 'F3', 'F4', 'F5', 'G#3', 'G#4']) {
        const [, pitchClass, octave] = name.match(/^([A-G]#?)(\d)$/);
        await add('pjcohen', 'celesta', 1, fromOnset(highPass(readWav(`${folder}/pj_Celesta_${name}.wav`), CUTOFF.celesta)),
            12 * (Number(octave) + 1) + pitchClasses[pitchClass]);
    }
    writeFileSync(REFERENCES, `${JSON.stringify(takes)}\n`);
    for (const source of [...new Set(takes.map((take) => take.source))]) {
        const list = takes.filter((take) => take.source === source);
        console.log(source.padEnd(13), list.length, 'takes, notes', list.map((take) => `${take.note}${take.cents >= 0 ? '+' : ''}${take.cents}`).join(' '));
    }
}


// A round's data - each a struck instrument's hits (see lib/instruments/hits.js), and its rule
export const ROUNDS = {
    'glockenspiel': {
        'measured': {'rule': 'fitted', 'about': 'the measured glockenspiel - its data measured from the VCSL takes'},
        'r1': {'rule': 'physics-only', 'about': 'round 1 - steel bar, published constants', 'detail': 'model-r1.json'},
        'r2': {'rule': 'calibrated', 'about': 'round 2 - steel loss 3e-4, felt support set against the recordings', 'detail': 'model-r2.json'},
        'r3': {'rule': 'physics-only', 'about': 'round 3 - felt from its material, BEM radiation', 'detail': 'model-r3.json'},
        'r4': {'rule': 'physics-only', 'about': "round 4 - the voiced model's starting voicing (physics)", 'voicing': 'start'},
        'r5': {'rule': 'physics-only', 'about': 'round 5 - each control from its source (constants.mjs): no glockenspiel sound is published, so physics', 'voicing': 'file'},
        'r5-near': {'rule': 'published-sound (near match)', 'about': "round 5's second source, not chosen - a vibraphone's ring (Rossing) and a lab aluminium bar's upper modes (Soares)", 'voicing': 'near'}
    },
    'celesta': {
        'measured': {'rule': 'fitted', 'about': 'the measured celesta - its data measured from the Macsat takes (one octave)'},
        'r3': {'rule': 'physics-only', 'about': 'round 3 - Stage 2, with the infinite-baffle resonator', 'detail': 'celesta-r3.json'},
        'r4': {'rule': 'physics-only', 'about': "round 4 - the voiced model's starting voicing (physics)", 'voicing': 'start'},
        'r5': {'rule': 'physics-only', 'about': 'round 5 - each control from its source (constants.mjs): no celesta sound is published, so physics', 'voicing': 'file'},
        'r5-near': {'rule': 'published-sound (near match)', 'about': "round 5's second source, not chosen - a vibraphone's ring (Rossing) and a lab aluminium bar's upper modes (Soares)", 'voicing': 'near'}
    }
};
const SCRATCH = process.env.BARS_ROUNDS ?? '';


// A round's instrument
export async function roundInstrument(instrument, roundName) {
    const round = ROUNDS[instrument][roundName];
    const seed = instrument === 'glockenspiel' ? 10 : 11;
    if (roundName === 'measured') {
        const module = await import(`../../lib/instruments/${instrument}.js`);
        return module[instrument];
    }
    if (round.detail) {
        // an earlier round's details (bdata.mjs's) - each hit's tones and noise, as its data was written
        const detail = JSON.parse(readFileSync(`${SCRATCH}/${round.detail}`, 'utf-8'));
        const data = detail.flatMap(({note, hits}) => hits.map((hit, dynamic) => {
            const tones = hit.tones.map(([ratio, level, fade, knee = 0, fade2 = fade]) => [ratio, level, fade, knee, fade2]);
            const top = Math.max(...tones.map(([, level]) => level), ...hit.noise.map(([, level]) => level));
            const slope = (fade) => Math.min(Math.max(fade, -30000), -0.5);
            return [note, dynamic,
                tones.filter(([, level]) => level >= top - 60).flatMap(([ratio, level, fade, knee, fade2]) => [ratio, level, slope(fade), Math.max(knee, 0), slope(fade2)]),
                hit.noise.filter(([, level]) => level >= top - 40).flatMap(([band, level, fade]) => [band, level, 0, slope(fade), 0, slope(fade)])];
        }));
        return struckInstrument({seed}, data);
    }
    const read = (file) => JSON.parse(readFileSync(new URL(`../../static/data/bars/${file}`, import.meta.url), 'utf-8'));
    const structure = read(`${instrument}.json`);
    // (an earlier round's voicing, or a second source's, is a file of its own - BARS_ROUNDS)
    const voicing = round.voicing === 'file' ? read(`${instrument}-voicing.json`) : JSON.parse(readFileSync(`${SCRATCH}/${instrument}-voicing-${round.voicing}.json`, 'utf-8'));
    return struckInstrument({seed}, barsData(structure, voicing).data);
}


// Score a round against the references - and the references against each other (the real instruments' distances)
async function score(instrument, roundName, listNotes) {
    const takes = JSON.parse(readFileSync(REFERENCES, 'utf-8')).filter((take) => take.instrument === instrument);
    const model = await roundInstrument(instrument, roundName);
    const rows = [];
    for (const take of takes) {
        const samples = highPass(model.samples(take.note, take.dynamic, SR, {'seconds': 4}), CUTOFF[instrument]);
        rows.push({...take, ...distance(profile(samples), take.profile)});
    }
    const sources = [...new Set(takes.map((take) => take.source))];
    console.log(`${instrument} ${roundName} (${ROUNDS[instrument][roundName].rule}) - ${ROUNDS[instrument][roundName].about}`);
    for (const source of sources) {
        const list = rows.filter((row) => row.source === source);
        console.log(`  vs ${source.padEnd(13)} ${String(list.length).padStart(3)} takes - median distance (dB): ` +
            ['attack', 'balance', 'decay', 'total'].map((key) => `${key} ${median(list.map((row) => row[key])).toFixed(1)}`).join('  '));
    }
    if (listNotes) {
        for (const row of rows) {
            console.log(`    ${row.source.padEnd(13)} ${row.note} ${['pp', 'mf', 'ff'][row.dynamic]}  ` +
                ['attack', 'balance', 'decay', 'total'].map((key) => `${key} ${row[key].toFixed(1)}`).join('  '));
        }
    }
    return rows;
}


// The real instruments' distances - each pair of takes of the same note and dynamic from two sources
function realDistances(instrument) {
    const takes = JSON.parse(readFileSync(REFERENCES, 'utf-8')).filter((take) => take.instrument === instrument);
    const pairs = [];
    for (const [ixA, takeA] of takes.entries()) {
        for (const takeB of takes.slice(ixA + 1)) {
            if (takeA.source !== takeB.source && takeA.note === takeB.note && takeA.dynamic === takeB.dynamic) {
                pairs.push({'sources': `${takeA.source}/${takeB.source}`, 'note': takeA.note, 'dynamic': takeA.dynamic, ...distance(takeA.profile, takeB.profile)});
            }
        }
    }
    for (const sources of [...new Set(pairs.map((pair) => pair.sources))]) {
        const list = pairs.filter((pair) => pair.sources === sources);
        console.log(`  real: ${sources.padEnd(28)} ${String(list.length).padStart(3)} pairs - median distance (dB): ` +
            ['attack', 'balance', 'decay', 'total'].map((key) => `${key} ${median(list.map((pair) => pair[key])).toFixed(1)}`).join('  '));
    }
    return pairs;
}


if (process.argv[1] === new URL(import.meta.url).pathname) {
    const [command, roundName, option] = process.argv.slice(2);
    if (command === 'references') {
        await references(roundName);
    } else if (roundName === 'real') {
        realDistances(command);
    } else {
        await score(command, roundName, option === 'notes');
    }
}
