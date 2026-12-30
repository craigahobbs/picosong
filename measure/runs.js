// The notes of a recorded run - a string's, or an instrument's, notes in turn, in one file. The run's notes are known, from
// its file's name (its dynamic, its string, and its range of notes), and are found in it by their levels, or their pitches.
//
// usage: node runs.js <folder> pitches|segments|notes <a run's WAV> ... - print the runs' notes: each stretch's pitch, the
// stretches between silences, or the notes found by pitch

import {SR, dB, median, noteFrequency, noteName, noteNumber, peakNear, pitchNumber, rmsOf, spectrum} from './dsp.js';
import {runScript, scriptContext} from './script.js';
import {basename} from 'node:path';
import {readWav} from './wav.js';


// The string instruments' strings - each one's open note, by its name in the recordings' files' names
export const STRINGS = {
    'bass': {'sulE': 28, 'sulA': 33, 'sulD': 38, 'sulG': 43},
    'guitar': {'sulE': 40, 'sulA': 45, 'sulD': 50, 'sulG': 55, 'sulB': 59, 'sul_E': 64},
    'cello': {'sulC': 36, 'sulG': 43, 'sulD': 50, 'sulA': 57},
    'viola': {'sulC': 48, 'sulG': 55, 'sulD': 62, 'sulA': 69},
    'violin': {'sulG': 55, 'sulD': 62, 'sulA': 69, 'sulE': 76}
};

// A folder's strings ("pizz/cello" has the cello's), or null
export const stringsOf = (folder) => STRINGS[basename(folder)] ?? null;

// The run of a file's name ("Cello.arco.mf.sulC.C2B2.wav") - its dynamic, its string and the string's open note (or "none"
// and its lowest note), and its notes
export function runOf(name, strings) {
    const parts = name.split('.');
    const dynamic = parts.find((part) => ['pp', 'mf', 'ff'].includes(part));
    const string = parts.find((part) => /^sul_?[A-Z]$/.test(part)) ?? 'none';
    const range = parts.find((part) => /^(?:[A-G]b?\d){1,2}$/.test(part));
    const [first, last = first] = range.match(/[A-G]b?\d/g).map(pitchNumber);
    return {
        dynamic, string, 'open': string === 'none' ? first : strings[string],
        'notes': Array.from({'length': last - first + 1}, (unused, ix) => first + ix)
    };
}


// Find the notes of a run by pitch. Each 50 ms frame that's loud enough is the expected note whose harmonics are
// strongest; a note's onset is the first frame of its longest stretch of frames, moved back to where its level rises.
export function findNotes(samples, expected) {
    const hop = Math.round(0.05 * SR);
    const size = 16384;
    const frames = [];
    for (let start = 0; start + size <= samples.length; start += hop) {
        frames.push({start, 'level': dB(rmsOf(samples, start, start + hop))});
    }
    const loudest = Math.max(...frames.map(({level}) => level));
    for (const frame of frames) {
        if (frame.level < loudest - 40) { frame.note = null; continue; }
        const scores = noteScores(spectrum(samples, frame.start, size), SR / size, expected);
        frame.note = expected[scores.indexOf(Math.max(...scores))];
    }

    // Each note's longest stretch of frames
    const found = [];
    for (const note of expected) {
        let bestRun = null;
        let runStart = null;
        frames.forEach((frame, ix) => {
            const isNote = frame.note === note;
            if (isNote && runStart === null) { runStart = ix; }
            if ((!isNote || ix === frames.length - 1) && runStart !== null) {
                const runEnd = isNote ? ix : ix - 1;
                if (bestRun === null || runEnd - runStart > bestRun[1] - bestRun[0]) { bestRun = [runStart, runEnd]; }
                runStart = null;
            }
        });
        if (bestRun === null || bestRun[1] - bestRun[0] < 10) { continue; }

        // The onset - the sharpest rise in level (10 ms frames) in the 300 ms around the stretch's start
        const around = frames[bestRun[0]].start;
        const fine = Math.round(0.005 * SR);
        let onset = around;
        let bestRise = -Infinity;
        let previous = null;
        for (let start = Math.max(0, around - Math.round(0.3 * SR)); start < around + Math.round(0.15 * SR); start += fine) {
            const level = dB(rmsOf(samples, start, start + fine));
            if (previous !== null && level - previous > bestRise) { bestRise = level - previous; onset = start; }
            previous = level;
        }
        const end = frames[bestRun[1]].start + hop;
        found.push({note, 'start': onset, end, 'seconds': (end - onset) / SR, 'rise': bestRise});
    }
    return found;
}

// Each note's score in a spectrum - its first five harmonics' log magnitudes
export const noteScores = (mag, binHz, notes) => notes.map((note) => {
    let score = 0;
    for (let number = 1; number <= 5; number++) {
        const bin = number * noteFrequency(note) / binHz;
        let peak = 0;
        for (let ixBin = Math.floor(bin - 1); ixBin <= Math.ceil(bin + 1); ixBin++) { peak = Math.max(peak, mag[ixBin] ?? 0); }
        score += Math.log(peak + 1e-9);
    }
    return score;
});


// The stretches of 10 ms frames, by their levels, that are louder than a threshold - each at least 0.4 seconds, to a silence of
// at least 0.15 seconds
const HOP = Math.round(0.01 * SR);
function louderThan(levels, threshold) {
    const found = [];
    let begin = null, quiet = 0;
    levels.forEach((level, ix) => {
        if (level > threshold) {
            if (begin === null) { begin = ix; }
            quiet = 0;
        } else if (begin !== null && ++quiet >= 15) {
            const end = ix - quiet + 1;
            if (end - begin >= 40) { found.push({'start': begin * HOP, 'end': end * HOP}); }
            begin = null; quiet = 0;
        }
    });
    if (begin !== null && levels.length - begin >= 40) { found.push({'start': begin * HOP, 'end': levels.length * HOP}); }
    return found;
}

// A run's notes by level - each note is a stretch louder than the run's floor, between silences. The notes are in order, so
// a run whose stretches are as many as its notes has them all. A run that's digitally silent between its notes has no floor
// but its notes', which can be too high for its softest ones - so if there aren't as many stretches as notes ("count", if it's
// known), and there are 20 dB below the run's peak, they're those.
export function segments(samples, count = null) {
    const levels = [];
    for (let start = 0; start + HOP <= samples.length; start += HOP) { levels.push(dB(rmsOf(samples, start, start + HOP))); }
    // the floor is the recording's noise around its notes (between them it's digitally silent)
    const sorted = levels.filter((level) => level > -150).toSorted((level1, level2) => level1 - level2);
    const floor = sorted[Math.floor(sorted.length * 0.2)];
    const peak = sorted[Math.floor(sorted.length * 0.995)];
    const threshold = Math.max(floor + 15, peak - 40);
    const found = louderThan(levels, threshold);
    if (count !== null && found.length !== count) {
        const softer = louderThan(levels, Math.min(threshold, peak - 20));
        if (softer.length === count) { return {'found': softer, floor, peak}; }
    }
    return {found, floor, peak};
}


// How the pitches of an instrument's notes are found - YIN's window, and the lowest and the highest pitches (Hz)
const PITCHES = {'window': 4096, 'lowest': 55, 'highest': 3200};
export const LOW_PITCHES = {'window': 8192, 'lowest': 28, 'highest': 3200};

// A stretch's f0 - YIN's on its middle, refined by its first harmonics' peaks in a long window
export function f0Of(samples, start, end, {window, lowest, highest} = PITCHES) {
    const mid = Math.round((start + end) / 2);
    const maxLag = Math.round(SR / lowest), minLag = Math.round(SR / highest);
    // (four lags at a time - their sums are independent, so they're computed together, and quickly; those past the last aren't used)
    const diff = new Float64Array(maxLag + 4);
    for (let lag = 1; lag <= maxLag; lag += 4) {
        let sum0 = 0, sum1 = 0, sum2 = 0, sum3 = 0;
        for (let ix = mid - window / 2; ix < mid + window / 2; ix++) {
            const sample = samples[ix];
            const difference0 = sample - samples[ix + lag], difference1 = sample - samples[ix + lag + 1];
            const difference2 = sample - samples[ix + lag + 2], difference3 = sample - samples[ix + lag + 3];
            sum0 += difference0 * difference0; sum1 += difference1 * difference1;
            sum2 += difference2 * difference2; sum3 += difference3 * difference3;
        }
        diff[lag] = sum0; diff[lag + 1] = sum1; diff[lag + 2] = sum2; diff[lag + 3] = sum3;
    }
    let running = 0, lag0 = 0;
    const norm = new Float64Array(maxLag + 1);
    for (let lag = 1; lag <= maxLag; lag++) { running += diff[lag]; norm[lag] = diff[lag] * lag / (running || 1); }
    for (let lag = minLag; lag < maxLag; lag++) {
        if (norm[lag] < 0.15) { while (lag + 1 < maxLag && norm[lag + 1] < norm[lag]) { lag++; } lag0 = lag; break; }
    }
    if (lag0 === 0) { lag0 = minLag; for (let lag = minLag; lag <= maxLag; lag++) { if (norm[lag] < norm[lag0]) { lag0 = lag; } } }
    const f0 = SR / lag0;
    const size = 32768, binHz = SR / size;
    const mag = spectrum(samples, Math.max(start, mid - size / 2), size);
    let sumF = 0, sumW = 0;
    for (let number = 1; number <= 4; number++) {
        const {amplitude, frequency} = peakNear(mag, binHz, number * f0, number * f0 * 0.02);
        sumF += amplitude * frequency / number; sumW += amplitude;
    }
    return sumF / sumW;
}


// How a folder's runs are read, if it isn't as the others' are - the winds' notes are their run's expected notes (see
// runNotes)
const READINGS = {'winds': {'pitches': LOW_PITCHES, 'expected': true}};
const readingOf = (folder) => ({'pitches': PITCHES, 'expected': false, ...READINGS[folder.split('/')[0]]});

// A stretch's pitch, within some semitones of a note's
const pitchNear = (samples, {start, end}, note, near, pitches) => (
    noteNumber(f0Of(samples, start, end, {...pitches, 'lowest': noteFrequency(note - near), 'highest': noteFrequency(note + near)}))
);

// A run's notes are in order, and near each other - a pitch that's more than RUN_NEAR semitones from most of its neighbors' (the
// two on each side) is misread (an octave's error, or a fourth's), and it's found again, near their median
const RUN_NEAR = 4;
function runPitches(samples, found, pitches) {
    const read = found.map(({start, end}) => noteNumber(f0Of(samples, start, end, pitches)));
    return read.map((exact, ix) => {
        const neighbors = [...read.slice(Math.max(0, ix - 2), ix), ...read.slice(ix + 1, ix + 3)];
        const isNear = neighbors.filter((other) => Math.abs(other - exact) <= RUN_NEAR).length >= neighbors.length / 2;
        return isNear ? exact : pitchNear(samples, found[ix], median(neighbors), RUN_NEAR, pitches);
    });
}

// A run's notes - each stretch's (see segments), its pitch (see runPitches), and its note. A wind's are its segments in order, if
// they're as many as its run's notes, or else those found by their pitches - and each one's pitch is found near its expected
// note's, within EXPECTED_NEAR semitones (or a strong harmonic may be read as its pitch)
const EXPECTED_NEAR = 2;
export function runNotes(folder, path) {
    const {pitches, expected: isExpected} = readingOf(folder);
    const name = basename(path);
    const run = runOf(name, stringsOf(folder));
    const samples = readWav(path);
    const {found} = segments(samples, isExpected ? run.notes.length : null);
    if (!isExpected) {
        const notes = runPitches(samples, found, pitches).map((exact, ix) => (
            {...found[ix], 'f0': noteFrequency(exact), 'note': Math.round(exact), 'cents': 100 * (exact - Math.round(exact))}
        ));
        return {name, run, samples, notes};
    }
    const located = found.length === run.notes.length
        ? found.map((stretch, ix) => ({...stretch, 'note': run.notes[ix]}))
        : findNotes(samples, run.notes);
    const notes = located.map((stretch) => {
        const exact = pitchNear(samples, stretch, stretch.note, EXPECTED_NEAR, pitches);
        return {...stretch, 'f0': noteFrequency(exact), 'cents': 100 * (exact - stretch.note)};
    }).filter(({cents}) => Math.abs(cents) < 50).sort((note1, note2) => note1.start - note2.start);
    return {name, run, samples, notes};
}


// The runs' notes, printed
const seconds = (samples) => (samples / SR).toFixed(1);
const PRINTS = {
    'pitches': (folder, path) => {
        const {name, notes} = runNotes(folder, path);
        const ascending = notes.every(({note}, ix) => ix === 0 || note === notes[ix - 1].note + 1);
        return [name.replace('.wav', '').padEnd(26), ascending ? 'chromatic' : 'IRREGULAR',
            notes.map(({note, cents}) => `${noteName(note)}${cents >= 0 ? '+' : ''}${cents.toFixed(0)}`).join(' ')];
    },
    'segments': (folder, path) => {
        const name = basename(path);
        const {notes} = runOf(name, stringsOf(folder));
        const {found, floor, peak} = segments(readWav(path), readingOf(folder).expected ? notes.length : null);
        return [name.replace('.wav', '').padEnd(26), `${found.length}/${notes.length} ${found.length === notes.length ? 'ok' : 'MISMATCH'}`,
            `floor ${floor.toFixed(0)} peak ${peak.toFixed(0)}`,
            found.map(({start, end}) => `${seconds(start)}+${seconds(end - start)}`).join(' ')];
    },
    'notes': (folder, path) => {
        const name = basename(path);
        const {notes} = runOf(name, stringsOf(folder));
        const found = findNotes(readWav(path), notes);
        return [name.replace(/(?:\.mono)?\.wav$/, ''), `${found.length}/${notes.length}:`,
            found.map((take) => `${take.note}@${seconds(take.start)}s+${take.seconds.toFixed(1)}`).join(' ')];
    }
};
export function main([folder, print, ...paths], context) {
    const {log} = scriptContext(context);
    for (const path of paths) { log(...PRINTS[print](folder, path)); }
}
runScript(import.meta, main);
