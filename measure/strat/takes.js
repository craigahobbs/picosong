// The goal's measure: how far the modeled guitar's notes are from a real guitar's, against how far a real guitar's plucks
// are from each other. A recorded guitar whose notes were each plucked several times (takes/urls.txt - Karoryfer Samples' Black
// And Green Guitars, CC0: the Gretsch that the library's electric guitar is measured from, every third note, at three
// dynamics) gives seven rows, each the notes' distances (yardstick.js's):
//
// - take against take: two plucks of one note, as near as a player plays it twice - what "the same guitar" is
// - the next real note against each take: the same guitar's nearest other note on the string (../gretsch/urls.txt - notes that
//   the goal isn't measured on), its pitch moved to the note's - what a guitar's notes have in common, and no more
// - the library's measured guitar against each take: what picosong plays today, measured from these very notes - the row to beat
// - the measured guitar without these notes: the same measurements, and each of these notes between the notes beside it - what a
//   measured instrument is on a note that it wasn't measured from, as the learned guitar's row is
// - the learned guitar (fit/closedFit.js's preset - learned from the guitar's other notes), each dynamic's pluck its own
// - pluck against pluck: two of the learned guitar's plucks of one note (fit/variation.js) - a player's variation, which is right
//   when this row is the first one
// - the modeled guitar against each take, its plucks at a real player's forces (FORCES)
//
// The measured guitar's notes change when main is merged, and its row with them, so the record has their hash - its test
// fails when they've changed since: run this again.
//
// usage: node takes.js   -> takes/takes.json, and the rows printed (the recordings: node ../fetch.js strat/takes, and strat/gretsch)

import {ATTRIBUTES, yardstick} from './yardstick.js';
import {RENDER_SECONDS, compact} from './fit/notes.js';
import {editNote, recordingNote, resample} from './fit/recording.js';
import {instrumentGet, instrumentsLoad} from '../../lib/instruments/index.js';
import {median, quantile} from './fit/search.js';
import {noteModes, renderNote} from '../../lib/instruments/stringModel.js';
import {pluckedData, pluckedInstrument} from '../../lib/instruments/plucked.js';
import {readdirSync, writeFileSync} from 'node:fs';
import {runScript, scriptContext} from '../script.js';
import {CACHE_ROOT} from './pool.js';
import {SR} from '../dsp.js';
import {createHash} from 'node:crypto';
import {describe} from './describe.js';
import {readInstrument} from './instrument.js';
import {readPreset} from './fit/preset.js';
import {variedNote} from './fit/variation.js';

const PITCHES = {'c': 0, 'db': 1, 'd': 2, 'eb': 3, 'e': 4, 'f': 5, 'gb': 6, 'g': 7, 'ab': 8, 'a': 9, 'bb': 10, 'b': 11};
const FILE = /^twang_([a-g]b?)(\d)_(p|mf|f)_rr(\d)\.wav$/;
const DYNAMICS = ['p', 'mf', 'f'];
const UNITS = {'pitch': 'cents', 'heard': 'dB', 'attack': 'dB', 'levels': 'dB', 'decay': 'dB/s'};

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

// The measured guitar without some of its notes - each of them is between the notes beside it, as the library's instruments that
// are recorded every few notes are (pluckedData). Its data has each note's partials at mf and at ff, and their levels at pp.
const LOWEST = 40, HIGHEST = 86, FLOOR = 70;
export function measuredWithout({settings, data}, hidden) {
    const recorded = [[], [], []];
    data.notes.forEach(([, stretch, mf, ff, pp], ix) => {
        const note = data.low + ix;
        if (note < LOWEST || note > HIGHEST || hidden.has(note)) { return; }
        const fades = new Map();
        for (const row of [ff, mf]) {
            for (let at = 0; at < row.length; at += 5) { fades.set(row[at], row.slice(at + 2, at + 5)); }
        }
        const soft = [];
        for (let at = 0; at < pp.length; at += 2) { soft.push(pp[at], pp[at + 1], ...fades.get(pp[at])); }
        [soft, mf, ff].forEach((partials, dx) => recorded[dx].push([note, stretch, partials]));
    });
    const {knocks, reference} = data, shifts = Array.from({'length': HIGHEST - LOWEST + 1}, () => 0);
    return pluckedInstrument(settings, pluckedData({'low': LOWEST, 'high': HIGHEST, 'floor': FLOOR, recorded, shifts, knocks, reference}));
}

// The library's measured guitar's note, and the hash of some of its notes (a note of each octave, at each dynamic)
const measuredNote = (note, dynamic, guitar = instrumentGet('electricGuitar')) => (
    Float32Array.from(guitar.samples(note, DYNAMICS.indexOf(dynamic), SR, {'seconds': RENDER_SECONDS}))
);
export async function measuredHash() {
    await instrumentsLoad(['electricGuitar']);
    const hash = createHash('sha256');
    for (const note of [40, 52, 64, 76]) {
        for (const dynamic of DYNAMICS) { hash.update(measuredNote(note, dynamic)); }
    }
    return hash.digest('hex').slice(0, 16);
}

// Some notes' distances' medians and 90th percentiles - and their row, as text
export const summary = (distances) => Object.fromEntries(ATTRIBUTES.map((name) => {
    const values = distances.map((distance) => distance[name]);
    return [name, [median(values), quantile(values, 0.9)].map((value) => +value.toFixed(2))];
}));

export const rowText = (name, row) => (
    `| ${name} | ${ATTRIBUTES.map((key) => row[key].map((value) => value.toFixed(2)).join(' / ')).join(' | ')} |`
);

// (so many plucks of each note at each dynamic, no two alike)
const PLUCKS = 4;

export async function main(args, context) {
    const {root, log} = scriptContext(context);
    const folder = `${root}/strat/`, source = `${folder}takes/dl`;
    const inst = readInstrument(`${folder}instruments/strat.json`), openNotes = inst.value('openNote');
    const measured = await measuredHash();

    // Each note's takes, and the two guitars' notes, described where the model looks for its partials
    const notes = new Map();
    for (const take of readdirSync(source).map(parseTake).filter((found) => found !== null)) {
        const key = `${take.note} ${take.dynamic}`;
        notes.set(key, [...notes.get(key) ?? [], take]);
    }
    const others = readdirSync(`${folder}gretsch/dl`).map(parseTake).filter((found) => found !== null);
    const guitar = readPreset('gretsch'), {'preset': {plucks}, 'instrument': learned} = guitar;
    const without = measuredWithout(instrumentGet('electricGuitar'), new Set([...notes.values()].map(([{note}]) => note)));
    const between = [], next = [], library = [], unheard = [], fitted = [], varied = [], modeled = [];
    for (const takes of notes.values()) {
        const [{note, dynamic}] = takes, [ix, fret] = placeOf(openNotes, note);
        const {modes} = noteModes(inst, ix, fret);
        const described = (samples) => ({samples, 'description': compact(describe(samples, modes))});
        const recorded = takes.map(({file}) => described(recordingNote(`${source}/${file}`, `${CACHE_ROOT}takes`)));
        const played = described(editNote(measuredNote(note, dynamic)));
        const guessed = described(editNote(measuredNote(note, dynamic, without)));
        const pluck = {'force': FORCES[dynamic], 'seconds': RENDER_SECONDS, 'refuse': false};
        const model = described(editNote(renderNote(inst, ix, fret, null, pluck).samples));
        const learnedPluck = {...plucks[dynamic], 'seconds': RENDER_SECONDS, 'refuse': false};
        const fit = described(editNote(renderNote(learned, ix, fret, null, learnedPluck).samples));

        // Some of the learned guitar's plucks, each unlike the others
        const plucked = Array.from({'length': PLUCKS}, (unused, px) => {
            const seed = PLUCKS * (DYNAMICS.length * note + DYNAMICS.indexOf(dynamic)) + px;
            return described(editNote(variedNote(guitar, ix, fret, dynamic, seed, {'seconds': RENDER_SECONDS, 'refuse': false}).samples));
        });
        plucked.forEach((one, px) => varied.push(...plucked.slice(px + 1).map((other) => yardstick(one, other, true))));

        // The nearest other notes on the string, at the dynamic
        const beside = others.filter((other) => other.dynamic === dynamic && placeOf(openNotes, other.note)[0] === ix);
        const nearest = Math.min(...beside.map((other) => Math.abs(other.note - note)));
        const neighbors = beside.filter((other) => Math.abs(other.note - note) === nearest).map((other) => {
            const samples = recordingNote(`${folder}gretsch/dl/${other.file}`, `${CACHE_ROOT}gretsch`);
            const {f1} = describe(samples, noteModes(inst, ix, other.note - openNotes[ix]).modes);
            return described(resample(samples, SR, Math.round(SR * f1 / recorded[0].description.f1)));
        });
        recorded.forEach((take, tx) => {
            between.push(...recorded.slice(tx + 1).map((other) => yardstick(take, other, true)));
            next.push(...neighbors.map((neighbor) => yardstick(take, neighbor, true)));
            library.push(yardstick(take, played));
            unheard.push(yardstick(take, guessed));
            fitted.push(yardstick(take, fit));
            modeled.push(yardstick(take, model));
        });
    }
    const rows = {
        'take against take': summary(between), 'the next real note': summary(next), 'the measured guitar': summary(library),
        'the measured guitar without these notes': summary(unheard), 'the learned guitar': summary(fitted),
        'the learned guitar, pluck against pluck': summary(varied), 'the modeled guitar': summary(modeled)
    };
    writeFileSync(`${folder}takes/takes.json`, `${JSON.stringify({'notes': notes.size, measured, rows}, null, 4)}\n`);
    log(`${notes.size} notes at a dynamic - each cell the median / the 90th percentile`);
    log(`| | ${ATTRIBUTES.map((name) => `${name} (${UNITS[name]})`).join(' | ')} |`);
    log(`|---|${ATTRIBUTES.map(() => '---').join('|')}|`);
    for (const [name, row] of Object.entries(rows)) {
        log(rowText(name, row));
    }
}

await runScript(import.meta, main);
