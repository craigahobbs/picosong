// Split Iowa's guitar's runs (../../guitar/ref - a string's notes in turn, each dynamic's in its own files) into the notes that a
// guitar is learned from, and those that it's judged on. Every third pitch is the goal's, on the string that the library's guitar was
// measured on - the nearest the nut - and it isn't learned from on any string.
//
// The runs are digitally silent between their notes, so a note is what's between two silences. A few notes have no silence between
// them, and the second's pluck parts them. The recording has a rumble, up to 65 Hz, that's as loud as its softest notes: it's filtered
// out, or a note would be taken to start, and to peak, where the rumble does. A note starts just before its pluck - its player's hand
// is heard before some of them.
//
// usage: node fit/splitRuns.js   -> classical/dl, and classicalTakes/dl   (after: node ../fetch.js guitar; node ../afconvert.js guitar)

import {SR, dB, noteFrequency, noteName, rmsOf, spectrum} from '../../dsp.js';
import {STRINGS, noteScores, runOf} from '../../runs.js';
import {mkdirSync, readdirSync} from 'node:fs';
import {readWav, writeWav24} from '../../wav.js';
import {runScript, scriptContext} from '../../script.js';
import {placeOf} from '../takes.js';
import {pluckOnset} from '../../pluckedNote.js';

// The goal's pitches are those that are a multiple of this
const EVERY = 3;
// A silence is this long (s), and a note (s)
const SILENCE = 0.02, NOTE = 0.5;
// The rumble is under this (Hz), and under this share of a run's lowest note's frequency
const RUMBLE = 75, UNDER = 0.85;
// A pluck is a rise in a frame (s), this long after another (s), and a note starts this long before it (s)
const FRAME = 0.01, APART = 1.5, BEFORE = 0.02;
// The notes that Iowa doesn't have, by their runs - the low E string's softest D3
const MISSING = {'Guitar.pp.sulE.C3B3.mono.wav': [50]};

// A sound without what's under a frequency (a Butterworth filter of the eighth order, as four of the second)
const QUALITIES = [0.50980, 0.60134, 0.89998, 2.56292];
export function withoutRumble(samples, frequency) {
    const turn = 2 * Math.PI * frequency / SR, cosine = Math.cos(turn);
    return QUALITIES.reduce((sound, quality) => {
        const alpha = Math.sin(turn) / (2 * quality), gain = (1 + cosine) / 2 / (1 + alpha);
        const back1 = -2 * cosine / (1 + alpha), back2 = (1 - alpha) / (1 + alpha);
        let in1 = 0, in2 = 0, out1 = 0, out2 = 0;
        return sound.map((value) => {
            const out = gain * (value - 2 * in1 + in2) - back1 * out1 - back2 * out2;
            [in2, in1, out2, out1] = [in1, value, out1, out];
            return out;
        });
    }, Float64Array.from(samples));
}

// The stretches between a run's silences - [start, end] - each at least a note long
export function soundsOf(samples) {
    const found = [], least = Math.round(SILENCE * SR);
    let start = null, quiet = 0;
    for (let ix = 0; ix <= samples.length; ix++) {
        const isSound = ix < samples.length && samples[ix] !== 0;
        if (isSound) { start ??= ix; quiet = 0; } else if (start !== null && (++quiet === least || ix === samples.length)) {
            if (ix + 1 - quiet - start > NOTE * SR) { found.push([start, ix + 1 - quiet]); }
            start = null; quiet = 0;
        }
    }
    return found;
}

// A sound's greatest rise after its first note's start, which is its second note's pluck if it has one - {rise (dB), at}
export function laterPluck(samples) {
    const hop = Math.round(FRAME * SR), levels = [];
    for (let at = 0; at + hop <= samples.length; at += hop) { levels.push(dB(rmsOf(samples, at, at + hop))); }
    const rises = levels.map((level, ix) => (ix * FRAME < APART ? 0 : level - Math.max(levels[ix - 1], levels[ix - 2])));
    const rise = Math.max(...rises);
    return {rise, 'at': (rises.indexOf(rise) - 1) * hop};
}

// A run's notes' sounds, in order. If there are fewer than its notes, those that have the greatest rises are two notes each.
export function runSounds(samples, notes) {
    const rumble = Math.min(RUMBLE, UNDER * noteFrequency(notes[0]));
    const sounds = soundsOf(samples).map(([start, end]) => withoutRumble(samples.subarray(start, end), rumble));
    while (sounds.length < notes.length) {
        const plucks = sounds.map(laterPluck), most = Math.max(...plucks.map(({rise}) => rise));
        const ix = plucks.findIndex(({rise}) => rise === most), {at} = plucks[ix];
        sounds.splice(ix, 1, sounds[ix].subarray(0, at), sounds[ix].subarray(at));
    }
    return sounds.map((sound, ix) => (
        {'note': notes[ix], 'samples': sound.subarray(Math.max(0, pluckOnset(sound) - Math.round(BEFORE * SR)))}
    ));
}

// The run's note that a sound's harmonics are strongest at
const SIZE = 16384;
export function heardNote(samples, notes) {
    const scores = noteScores(spectrum(samples, Math.round(0.1 * SR), SIZE), SR / SIZE, notes);
    return notes[scores.indexOf(Math.max(...scores))];
}

const fileName = (note, dynamic, ix) => `${noteName(note).toLowerCase()}_${dynamic}_rr1_s${ix + 1}.wav`;

export function main(args, context) {
    const {root, log} = scriptContext(context), from = `${root}/guitar/ref`;
    const openNotes = Object.values(STRINGS.guitar).toSorted((one, other) => other - one);
    const [fitted, goal] = ['classical', 'classicalTakes'].map((folder) => `${root}/strat/${folder}/dl`);
    for (const folder of [fitted, goal]) { mkdirSync(folder, {'recursive': true}); }
    const counts = {'fitted': 0, 'goal': 0};
    for (const file of readdirSync(from).sort()) {
        const {dynamic, open, 'notes': all} = runOf(file, STRINGS.guitar), notes = all.filter((note) => !MISSING[file]?.includes(note));
        const sounds = runSounds(readWav(`${from}/${file}`), notes);
        const misheard = sounds.filter(({note, samples}) => heardNote(samples, notes) !== note).map(({note, samples}) => (
            `${noteName(note)} (as ${noteName(heardNote(samples, notes))})`
        ));
        if (misheard.length > 0) { log(file, 'heard as another note:', misheard.join(', ')); }
        const ix = openNotes.indexOf(open);
        for (const {note, samples} of sounds) {
            if (note % EVERY !== 0) {
                writeWav24(`${fitted}/${fileName(note, dynamic, ix)}`, samples);
                counts.fitted++;
            } else if (placeOf(openNotes, note)[0] === ix) {
                writeWav24(`${goal}/${fileName(note, dynamic, ix)}`, samples);
                counts.goal++;
            }
        }
    }
    log(`${counts.fitted} notes to learn from, and ${counts.goal} to judge by`);
}
runScript(import.meta, main);
