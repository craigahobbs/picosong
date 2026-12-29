// Measure a plucked instrument's recorded notes (<folder>/ref/*.wav - mono float WAVs) - each one's pitch, inharmonicity,
// and partials' levels and fades (see pluckedNote.js) -> <folder>/raw.json - or, for an instrument that's recorded at one
// dynamic, or two, raw.mf.json (whose others are dynamics.js's)
//
// usage: node pluckedAnalyze.js <folder>

import {SR, pitchNumber} from './dsp.js';
import {cutoffOf, measurePluck} from './pluckedNote.js';
import {findNotes, runOf, stringsOf} from './runs.js';
import {readdirSync, writeFileSync} from 'node:fs';
import {runScript, scriptContext} from './script.js';
import {findOnsetNotes} from './pizz/onsets.js';
import {readWav} from './wav.js';


// How the folders' recordings are named - each file's note, and its dynamic (a file with neither isn't measured)
const named = (pattern, octave, dynamics) => (file) => {
    const [, name, dynamic] = file.match(pattern) ?? [null, null, null];
    return {'note': name === null ? null : pitchNumber(name) + 12 * octave, 'dyn': dynamics[dynamic] ?? null};
};
const numbered = (offset, dynamics) => (file) => {
    const [, number, dynamic] = file.match(/^(\d+)_(\w+)\.wav$/);
    return {'note': Number(number) + offset, 'dyn': dynamics[dynamic] ?? null};
};
export const NOTE_FILES = {
    // The basses' and the electric guitar's files' names are an octave high ("a2" is A1)
    'ebass': {'noteOf': named(/^([a-g]b?\d)_(\w+)_/, -1, {'pp': 'pp', 'p': 'mf', 'ff': 'ff'}), 'out': 'raw.json'},
    'eguitar': {'noteOf': named(/^twang_([a-g]b?\d)_(\w+)_/, -1, {'p': 'pp', 'mf': 'mf', 'f': 'ff'}), 'out': 'raw.json'},
    // convert.js's names - the harpsichord's are an octave low
    'harp': {'noteOf': numbered(0, {'p': 'mf', 'mp': 'mf', 'mf': 'mf', 'f': 'ff'}), 'out': 'raw.mf.json'},
    'harpsi': {'noteOf': numbered(12, {'rr': 'mf'}), 'out': 'raw.mf.json'},
    // Each banjo note's best take is the longest that fades out - not cut off, and of its named pitch ("skip" are those
    // that aren't). The files' names are an octave high ("E3" is E2).
    'banjo': {
        'noteOf': (file) => ({'note': pitchNumber(file.slice(0, file.search(/\d/) + 1)) - 12, 'dyn': 'mf'}),
        'skip': ['As4_11.wav', 'Fs4_4.wav'], 'longest': true, 'out': 'raw.mf.json'
    }
};


// Each of a folder's notes' files' takes
function noteTakes(directory, {noteOf, skip = [], longest = false}) {
    const files = readdirSync(directory).filter((name) => name.endsWith('.wav') && !skip.includes(name)).sort();
    const takes = files.map((file) => ({file, ...noteOf(file)})).filter(({dyn}) => dyn !== null);
    if (!longest) { return takes; }
    const byNote = new Map();
    for (const take of takes) {
        const {length} = readWav(`${directory}/${take.file}`);
        if (!byNote.has(take.note) || length > byNote.get(take.note).length) { byNote.set(take.note, {take, length}); }
    }
    return [...byNote.values()].map(({take}) => take).sort((take1, take2) => take1.note - take2.note);
}

function measureTakes(directory, spec, log) {
    const rows = [];
    for (const {file, note, dyn} of noteTakes(directory, spec)) {
        const samples = readWav(`${directory}/${file}`);
        const measured = measurePluck(samples, note);
        if (measured === null) { log('skip', file); continue; }
        rows.push({
            note, dyn, 'string': 'any', 'fret': 0, 'seconds': samples.length / SR, file, 'from': 0, 'to': samples.length, ...measured
        });
        const {tuning, 'B': inharmonicity, partials} = measured;
        log(file.padEnd(16), dyn, 'note', note, 'tuning', tuning, 'B', inharmonicity.toExponential(1), 'partials', partials.length,
            'levels', partials.slice(0, 8).map(([number, level, fade]) => `${number}:${Math.round(level)}/${Math.round(fade)}`).join(' '));
    }
    return rows;
}

// Measure every note of every run (see runs.js) - a pizzicato's short notes are found by their onsets, the guitar's and
// the bass's by their pitches. A take that's mostly not its note (see pluckedNote.js's partialsShare) is misread - another
// of its run's notes, or noise - and is left out.
export const SHARE_LEAST = 0.5;
function measureRuns(directory, folder, log) {
    const strings = stringsOf(folder);
    const rows = [];
    for (const file of readdirSync(directory).filter((name) => name.endsWith('.wav')).sort()) {
        const run = runOf(file, strings);
        const samples = readWav(`${directory}/${file}`);
        const found = folder.startsWith('pizz/') ? findOnsetNotes(samples, run.notes).found
            : findNotes(samples, run.notes).sort((note1, note2) => note1.start - note2.start);
        for (const [ix, {note, start}] of found.entries()) {
            const from = Math.max(0, start - Math.round(0.05 * SR));
            const to = Math.min(found[ix + 1]?.start ?? samples.length, from + Math.round(12 * SR));
            const measured = measurePluck(samples.subarray(from, to), note, cutoffOf(folder));
            if (measured === null || measured.share < SHARE_LEAST) { log('skip', file, note); continue; }
            rows.push({
                note, 'dyn': run.dynamic, 'string': run.string, 'fret': note - run.open, 'seconds': (to - from) / SR, file, from, to,
                ...measured
            });
        }
        log(file, `${found.length}/${run.notes.length}`);
    }
    return rows;
}


export function main([folder], context) {
    const {root, log} = scriptContext(context);
    const spec = NOTE_FILES[folder] ?? null;
    const directory = `${root}/${folder}/ref`;
    const rows = spec !== null ? measureTakes(directory, spec, log) : measureRuns(directory, folder, log);
    writeFileSync(`${root}/${folder}/${spec !== null ? spec.out : 'raw.json'}`, JSON.stringify(rows));
    log('rows', rows.length);
}
runScript(import.meta, main);
