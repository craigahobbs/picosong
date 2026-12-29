// Write a plucked instrument's model into its module (lib/instruments/<name>.js) - for an instrument that's recorded
// every few notes (or at one dynamic), the library keeps what's recorded and computes each note's measurements when the
// instrument is loaded (the library's pluckedData - lib/instruments/plucked.js), so they aren't written here. Its model is
// <folder>/model.json (see gmodel.js), and its knocks <folder>/knocks.json (see knocks.js).
//
// usage: node pluckedModel.js ebass|harp|harpsi
//
// What's written:
//
// - the recorded notes, at pp, mf, and ff (or at one dynamic, for an instrument whose three are the same: its module makes
//   the three of it) - each note's number, its inharmonicity, and its partials. A partial that doesn't change any note's
//   measurements (it's below the floor wherever it's heard) is left out, and a note's values are written as its
//   measurements are rounded, where that changes none.
// - the notes' shifts - the notes' loudness evened out (see pluckedNotes.js's loudnessShifts)
// - the reference level (the mf middle C's strongest partial), and the knocks
import {linesText, objectText, spliceData, valueText, wrapText} from './splice.js';
import {loudnessShifts, referenceLevel} from './pluckedNotes.js';
import {runScript, scriptContext} from './script.js';
import {pluckedData} from '../lib/instruments/plucked.js';
import {readFileSync} from 'node:fs';


// The instruments - each one's module's name, its notes, whether it has one dynamic, and what its recordings are
const FLOOR = 45;
const INSTRUMENTS = {
    'ebass': {
        'name': 'bass', 'low': 23, 'high': 60,
        'about': [
            "The electric bass's data - measurements of a real electric bass's notes (Karoryfer Samples' Growlybass, which",
            'is in the public domain - CC0: a Squier Jazz bass, played with the fingers, recorded direct with both pickups',
            '- its notes every minor third from C#1 to D#4, at pp, p, and ff, as pp, mf, and ff), from which the library',
            'synthesizes its notes. Only the measurements are here - not the recordings. A note between the recorded notes',
            "is between them (the notes below C#1 are C#1's), and it's tuned to equal temperament."
        ].join(' ')
    },
    'harp': {
        'name': 'harp', 'low': 24, 'high': 103,
        'about': [
            "The harp's data - measurements of a real concert harp's notes (the Versilian Community Sample Library's",
            'concert harp, which is in the public domain - CC0: about every third note from E1 to F7, at mf and f, as mf',
            'and ff), from which the library synthesizes its notes. Only the measurements are here - not the recordings. A',
            'note is tuned to equal temperament, and a note between the recorded notes is between them (the notes below E1',
            "are E1's, and the notes above F7 are F7's). Its pp is its mf, each partial's level moved by a measured",
            "guitar's difference between the dynamics (see lib/instruments/electricGuitar.js)."
        ].join(' ')
    },
    'harpsi': {
        'name': 'harpsichord', 'low': 29, 'high': 89, 'isOneDynamic': true,
        'about': [
            "The harpsichord's data - measurements of a real harpsichord's notes (the Versilian Community Sample Library's",
            "harpsichord, which is in the public domain - CC0: each note from F1 to F6, played on its front 8' register),",
            'from which the library synthesizes its notes. Only the measurements are here - not the recordings. A note is',
            "tuned to equal temperament. A harpsichord's pluck is the same however hard its key is pressed, so it has one",
            'dynamic - its pp and ff are its mf.'
        ].join(' ')
    }
};


// The data's documentation
const documentation = (about, dynamics) => `${wrapText(about, 117)}

It's the instrument's model - what's recorded of it - and not each note's measurements, which are computed from it
when the instrument is loaded (see lib/instruments/plucked.js's pluckedData):

- "low", "high" - the lowest and the highest notes' numbers
- "floor" - a note's partials are those within it of the note's strongest (dB)
- "reference" - the level of the mf middle C's strongest partial (dB) - a note's samples are relative to it
- "knocks" - the pluck's noise ${dynamics}: each has the "notes" that it's measured from (the lowest and
  the highest), and its third-octave bands' (from 50 Hz) "levels" at middle C (dB), their "slopes" (dB per semitone
  higher), and their "fades" (dB per second)
- "shifts" - each note's level's change, from the lowest note (dB) - the notes' loudness, evened out
- "recorded" - the recorded notes ${dynamics}, in order: each note's number, its string's inharmonicity ("B" - a
  partial n is at n * f * sqrt(1 + B * n * n)), and its partials - for each partial, its number, its level at the
  note's start (dB), its first fade (dB per second), the knee (seconds) where its second fade (dB per second) starts.
  A partial that's in no note's measurements is left out.`;


// The three dynamics' values of an instrument that has one
const three = (values) => (values.length === 1 ? [values[0], values[0], values[0]] : values);

// The notes' measurements that a model's recorded note is in - those between the recorded notes next to it, as the library
// computes them
function notesNear(model, recordedNotes, ix) {
    const low = ix === 0 ? model.low : recordedNotes[ix - 1][0];
    const high = ix === recordedNotes.length - 1 ? model.high : recordedNotes[ix + 1][0];
    const shifts = model.shifts.slice(low - model.low, high - model.low + 1);
    return JSON.stringify(pluckedData({...model, 'recorded': three(model.recorded), low, high, shifts}).notes);
}

// Leave a model's recorded notes' partials that change no note's measurements out - the weakest first - and write its
// notes' values no more precisely than their measurements are, if that changes nothing (a note that's recorded is its own
// measurements - a note between two isn't)
export function simplifyModel(model, log) {
    let removed = 0, total = 0, rounded = 0, count = 0;
    for (const recordedNotes of model.recorded) {
        for (const [ix, recordedNote] of recordedNotes.entries()) {
            const want = notesNear(model, recordedNotes, ix);
            const isSame = (partials) => {
                const [, , previous] = recordedNote;
                recordedNote[2] = partials;
                if (notesNear(model, recordedNotes, ix) === want) { return true; }
                recordedNote[2] = previous;
                return false;
            };
            const order = [];
            for (let start = 0; start < recordedNote[2].length; start += 5) {
                order.push([recordedNote[2][start], recordedNote[2][start + 1]]);
            }
            total += order.length;
            count += 1;
            for (const [number] of order.sort((partial1, partial2) => partial1[1] - partial2[1])) {
                const start = recordedNote[2].findIndex((value, ixValue) => ixValue % 5 === 0 && value === number);
                if (isSame(recordedNote[2].toSpliced(start, 5))) { removed++; }
            }
        }
    }
    for (const recordedNotes of model.recorded) {
        for (const [ix, recordedNote] of recordedNotes.entries()) {
            const want = notesNear(model, recordedNotes, ix);
            const [, , partials] = recordedNote;
            recordedNote[2] = partials.map((value, ixValue) => {
                const scale = [1, 1, 10, 100, 10][ixValue % 5];
                return Math.round(value * scale) / scale;
            });
            if (notesNear(model, recordedNotes, ix) === want) { rounded++; } else { recordedNote[2] = partials; }
        }
    }
    log('partials', total, 'left out', removed);
    log('recorded notes', count, 'rounded', rounded);
}


export function main([folder], context) {
    const {root, lib, log} = scriptContext(context);
    const {name, low, high, about, isOneDynamic = false} = INSTRUMENTS[folder];
    const [source, knocks] = ['model', 'knocks'].map((file) => JSON.parse(readFileSync(`${root}/${folder}/${file}.json`, 'utf-8')));
    const dynamics = isOneDynamic ? ['mf'] : ['pp', 'mf', 'ff'];
    const model = {
        low, high, 'floor': FLOOR, 'reference': 0, 'knocks': dynamics.map((dyn) => knocks[dyn]),
        'shifts': Array.from({'length': high - low + 1}, () => 0),
        'recorded': dynamics.map((dyn) => source.notes.filter((row) => row.dyn === dyn).sort((row1, row2) => row1.note - row2.note).map(
            ({note, 'B': inharmonicity, partials}) => [note, Number(inharmonicity.toPrecision(6)), partials.flat()]
        ))
    };
    const expand = () => pluckedData({...model, 'recorded': three(model.recorded)}).notes;
    model.shifts = loudnessShifts(expand(), low);
    log('shifts', model.shifts.join(' '));
    model.reference = referenceLevel(expand(), low);
    const want = JSON.stringify(expand());
    simplifyModel(model, log);

    const bytes = spliceData(name, {
        'name': `${name}Data`, 'type': 'Object',
        'doc': documentation(about, isOneDynamic ? 'at its one dynamic' : 'at pp, at mf, and at ff'),
        'text': objectText({
            low, high, 'floor': FLOOR, 'reference': model.reference, 'knocks': linesText(model.knocks.map(valueText), '    '),
            'shifts': valueText(model.shifts),
            'recorded': linesText(model.recorded.map((notes) => linesText(notes.map(valueText), '        ')), '    ')
        })
    }, lib);
    log('reference', model.reference, 'bytes', bytes, 'same', JSON.stringify(expand()) === want);
}
runScript(import.meta, main);
