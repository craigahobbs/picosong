// The goal's measure: how far the modeled guitar's notes are from a real guitar's, against how far a real guitar's plucks
// are from each other. A recorded guitar whose notes were each plucked several times (takes/urls.txt - Karoryfer Samples' Black
// And Green Guitars, CC0: the Gretsch that the library's electric guitar is measured from, every third note, at three
// dynamics) gives three rows, each the notes' distances (audibility.js's, in thresholds of hearing):
//
// - take against take: two plucks of one note, as near as a player plays it twice - what "the same guitar" is
// - the library's measured guitar against each take: what picosong plays today - the row to beat
// - the modeled guitar against each take, its plucks at a real player's forces (FORCES)
//
// usage: node takes.js   -> takes/takes.json, and the rows printed (the recordings: node ../fetch.js strat/takes)

import {Instrument, readSpec} from './instrument.js';
import {compact, libraryNote, modelNote} from './fit/notes.js';
import {instrumentGet, instrumentsLoad} from '../../lib/instruments/index.js';
import {median, quantile} from './fit/search.js';
import {noteDistance, readThresholds} from './audibility.js';
import {readdirSync, writeFileSync} from 'node:fs';
import {runScript, scriptContext} from '../script.js';
import {CACHE_ROOT} from './pool.js';
import {describe} from './describe.js';
import {noteModes} from '../../lib/instruments/stringModel.js';
import {recordingNote} from './fit/recording.js';

const PITCHES = {'c': 0, 'db': 1, 'd': 2, 'eb': 3, 'e': 4, 'f': 5, 'gb': 6, 'g': 7, 'ab': 8, 'a': 9, 'bb': 10, 'b': 11};
const FILE = /^twang_([a-g]b?)(\d)_(p|mf|f)_rr(\d)\.wav$/;
const DYNAMICS = ['p', 'mf', 'f'];
const FRETS = 22;
export const ATTRIBUTES = ['pitch', 'spectrum', 'onset', 'decay', 'decayLate', 'glide'];

// A real player's plucks (N): the 10th percentile, the median, and the 90th of the forces that the fitted preset's 686
// recorded notes were plucked with (fit/egfxset-fit.json - from each note's glide)
export const FORCES = {'p': 1.0, 'mf': 1.8, 'f': 2.9};

// A recording's note: its number (the files are named an octave above their sound), its dynamic, and its take
export function parseTake(file) {
    const match = file.match(FILE);
    return match && {file, 'note': 12 * Number(match[2]) + PITCHES[match[1]], 'dynamic': match[3], 'take': Number(match[4])};
}

// The string and the fret that a note is played at - the nearest the nut
export function placeOf(openNotes, note) {
    const ix = openNotes.findIndex((open) => open <= note);
    return [ix, note - openNotes[ix]];
}

const summary = (distances) => Object.fromEntries(ATTRIBUTES.map((name) => {
    const values = distances.map((distance) => distance[name]);
    return [name, [median(values), quantile(values, 0.9)].map((value) => +value.toFixed(2))];
}));

export async function main(args, context) {
    const {root, log} = scriptContext(context);
    const folder = `${root}/strat/`, source = `${folder}takes/dl`;
    const spec = readSpec(`${folder}instruments/strat.json`), thresholds = readThresholds();
    const inst = new Instrument(spec, {'fretCount': FRETS}), openNotes = inst.value('openNote');
    await instrumentsLoad(['electricGuitar']);
    const measured = instrumentGet('electricGuitar');

    // Each note's takes, described where the model looks for its partials
    const notes = new Map();
    for (const take of readdirSync(source).map(parseTake).filter((found) => found !== null)) {
        const [ix, fret] = placeOf(openNotes, take.note), key = `${take.note} ${take.dynamic}`;
        const samples = recordingNote(`${source}/${take.file}`, `${CACHE_ROOT}takes`);
        notes.set(key, notes.get(key) ?? {ix, fret, 'dynamic': take.dynamic, 'takes': []});
        notes.get(key).takes.push(compact(describe(samples, noteModes(inst, ix, fret).modes)));
    }

    const between = [], library = [], modeled = [];
    for (const {ix, fret, dynamic, takes} of notes.values()) {
        const played = libraryNote(spec, measured, ix, fret, DYNAMICS.indexOf(dynamic)).description;
        const model = modelNote(spec, {}, ix, fret, 'Bridge', {'force': FORCES[dynamic]}).description;
        takes.forEach((take, tx) => {
            between.push(...takes.slice(tx + 1).map((other) => noteDistance(take, other, thresholds)));
            library.push(noteDistance(take, played, thresholds));
            modeled.push(noteDistance(take, model, thresholds));
        });
    }
    const rows = {'take against take': summary(between), 'the measured guitar': summary(library), 'the modeled guitar': summary(modeled)};
    writeFileSync(`${folder}takes/takes.json`, `${JSON.stringify({'notes': notes.size, rows}, null, 4)}\n`);
    log(`${notes.size} notes at a dynamic - each cell the median / the 90th percentile, in thresholds`);
    log(`| | ${ATTRIBUTES.join(' | ')} |`);
    log(`|---|${ATTRIBUTES.map(() => '---').join('|')}|`);
    for (const [name, row] of Object.entries(rows)) {
        log(`| ${name} | ${ATTRIBUTES.map((key) => row[key].map((value) => value.toFixed(2)).join(' / ')).join(' | ')} |`);
    }
}

await runScript(import.meta, main);
