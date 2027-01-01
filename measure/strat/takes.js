// The goal's measure: how far a modeled guitar's notes are from a real guitar's, against how far a real guitar's plucks are from
// each other. A guitar's file (fit/<name>.json) says which of its recording's notes are the goal's - each plucked several times, and
// none of them learned from - and which instrument of the library's was measured from the same recording. The Gretsch's are every
// third note, at three dynamics (takes/urls.txt - Karoryfer Samples' Black And Green Guitars, CC0), and the bass's are four notes,
// at four (growlybassTakes/urls.txt - Karoryfer Samples' Growlybass, CC0). Each row is the notes' distances (yardstick.js's):
//
// - take against take: two plucks of one note, as near as a player plays it twice - what "the same guitar" is. (A guitar whose notes
//   were each plucked once doesn't have it)
// - the next real note against each take: the same guitar's nearest other note on the string (one that it's learned from), its
//   pitch moved to the note's - what a guitar's notes have in common, and no more
// - the library's measured guitar against each take: what picosong plays today, measured from these very notes
// - the measured guitar without these notes: the same measurements, and each of these notes between the notes beside it - what a
//   measured instrument is on a note that it wasn't measured from, as the learned guitar's row is. It's the row to beat. (A guitar
//   that none of the library's was measured from has only this row, measured from its fitting notes: fit/measuredGuitar.js)
// - the learned guitar (fit/closedFit.js's preset - learned from the guitar's other notes), each dynamic's pluck its own
// - the learned guitar, as it plays a note that it was given: what its laws leave of the note's other takes is the note's (fit/own.js).
//   It's judged on a take that it wasn't given, as the first row is
// - pluck against pluck: two of the learned guitar's plucks of one note (fit/variation.js) - a player's variation, which is right
//   when this row is the first one
// - the modeled guitar against each take, its plucks at a real player's forces (FORCES) - of a guitar that's tuned as it is
//
// The measured guitar's notes change when main is merged, and its row with them, so the record has their hash - its test
// fails when they've changed since: run this again.
//
// usage: node takes.js [name]   -> the goal's folder's takes.json, and the rows printed (the recordings: node ../fetch.js
// strat/<folder>, for the guitar's "folder" and its "goal")

import {ATTRIBUTES, yardstick} from './yardstick.js';
import {RENDER_SECONDS, compact} from './fit/notes.js';
import {editNote, recordingNote, resample} from './fit/recording.js';
import {instrumentGet, instrumentsLoad} from '../../lib/instruments/index.js';
import {median, quantile} from './fit/search.js';
import {noteBeats, stretchedNotes, withOwn} from './fit/own.js';
import {noteModes, renderNote} from '../../lib/instruments/stringModel.js';
import {pluckOf, readPreset} from './fit/preset.js';
import {pluckedData, pluckedInstrument} from '../../lib/instruments/plucked.js';
import {readFileSync, writeFileSync} from 'node:fs';
import {runScript, scriptContext} from '../script.js';
import {SR} from '../dsp.js';
import {createHash} from 'node:crypto';
import {describe} from './describe.js';
import {readGuitar} from './fit/guitar.js';
import {readInstrument} from './instrument.js';
import {variedNote} from './fit/variation.js';

const PITCHES = {'c': 0, 'db': 1, 'd': 2, 'eb': 3, 'e': 4, 'f': 5, 'gb': 6, 'g': 7, 'ab': 8, 'a': 9, 'bb': 10, 'b': 11};
const FILE = /^(?:twang_)?([a-g]b?)(\d)_(pp|p|mf|f|ff|vl\d)_rr(\d)(?:_\d)?(?:_s(\d))?\.wav$/;
const UNITS = {'pitch': 'cents', 'heard': 'dB', 'attack': 'dB', 'levels': 'dB', 'decay': 'dB/s', 'fall': 'dB'};

// A real player's plucks (N): the 10th percentile, the median, and the 90th of the forces that the fitted preset's 686
// recorded notes were plucked with (fit/egfxset-fit.json - from each note's glide)
export const FORCES = {'p': 1.0, 'mf': 1.8, 'f': 2.9};

// A recording's note: its number ("named": how many semitones above its sound its file is named - an octave, for most of them), its
// dynamic, its take, and its string, if the file's name says ("_s1" is the highest)
export function parseTake(file, named = 12) {
    const match = file.match(FILE);
    return match && {
        file, 'note': 12 * (Number(match[2]) + 1) - named + PITCHES[match[1]], 'dynamic': match[3], 'take': Number(match[4]),
        'string': match[5] === undefined ? null : Number(match[5]) - 1
    };
}

// The string and the fret that a note is played at - the nearest the nut
export function placeOf(openNotes, note) {
    const ix = openNotes.findIndex((open) => open <= note);
    return [ix, note - openNotes[ix]];
}

// The library's measured instrument, as it was recorded (the library may play it darker) - and without some of its notes, each of
// which is between the notes beside it, as those that weren't recorded are (pluckedData). Its data has each note's partials at mf
// and at ff, and their levels at pp. measured: the guitar's file's - the instrument's name, the notes to have (from "low" to "high" -
// the "recorded" ones, or each one), and how far below its strongest a note's partials go ("floor").
export function measuredWithout({'settings': played, data}, {low, high, floor, 'recorded': from = null}, hidden) {
    const recorded = [[], [], []], settings = {...played, 'tilt': 0};
    data.notes.forEach(([, stretch, mf, ff, pp], ix) => {
        const note = data.low + ix;
        if (note < low || note > high || hidden.has(note) || (from !== null && !from.includes(note))) { return; }
        const fades = new Map();
        for (const row of [ff, mf]) {
            for (let at = 0; at < row.length; at += 5) { fades.set(row[at], row.slice(at + 2, at + 5)); }
        }
        const soft = [];
        for (let at = 0; at < pp.length; at += 2) { soft.push(pp[at], pp[at + 1], ...fades.get(pp[at])); }
        [soft, mf, ff].forEach((partials, dx) => recorded[dx].push([note, stretch, partials]));
    });
    const {knocks, reference} = data, shifts = Array.from({'length': high - low + 1}, () => 0);
    return pluckedInstrument(settings, pluckedData({low, high, floor, recorded, shifts, knocks, reference}));
}
const asRecorded = ({settings, data}) => pluckedInstrument({...settings, 'tilt': 0}, data);

// The measured guitars that a guitar is judged beside - the library's, and it without the goal's notes - or, for a guitar that none
// of the library's was measured from, only one that was never measured from the goal's (fit/measuredGuitar.js's)
const ALONE = {'detune': 0.1, 'detuneRange': 0.3, 'tilt': 0, 'decay': 1};
export async function measuredGuitars(folder, name, {measured}, goal) {
    if (!measured.instrument) {
        const model = JSON.parse(readFileSync(`${folder}fit/${name}Measured.json`, 'utf8'));
        return {'the measured guitar without these notes': pluckedInstrument(ALONE, pluckedData(model))};
    }
    await instrumentsLoad([measured.instrument]);
    const library = instrumentGet(measured.instrument);
    return {
        'the measured guitar': asRecorded(library),
        'the measured guitar without these notes': measuredWithout(library, measured, new Set(goal.map(({note}) => note)))
    };
}

// A measured guitar's note, and the hash of some of its notes (a note of each octave, at each dynamic)
const measuredNote = (guitar, note, dynamic) => Float32Array.from(guitar.samples(note, dynamic, SR, {'seconds': RENDER_SECONDS}));
export function measuredHash(guitars, {dynamics}) {
    const [guitar] = Object.values(guitars), hash = createHash('sha256');
    for (const octave of [0, 1, 2, 3]) {
        for (const dynamic of Object.values(dynamics)) { hash.update(measuredNote(guitar, guitar.data.low + 12 * octave, dynamic)); }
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

export async function main([name = 'gretsch'], context) {
    const {root, log} = scriptContext(context), folder = `${root}/strat/`;
    const strat = readInstrument(`${folder}instruments/strat.json`);
    const {guitar, known, notes, goal} = readGuitar(folder, name, strat.value('openNote'));
    const measured = await measuredGuitars(folder, name, guitar, goal), hash = measuredHash(measured, guitar.measured);
    const {dynamics} = guitar.measured;
    const given = readPreset(name, `${folder}instruments/presets/${name}.json`), {'instrument': learned} = given;
    const [ownNotes, ownBeats] = [given.own, given.beats].map((each) => each.filter((recording) => !recording.goal));
    const own = {...given, 'own': ownNotes, 'beats': ownBeats};

    // Each of the goal's notes' takes, and the guitars' notes, described where the model looks for its partials
    const takes = Map.groupBy(stretchedNotes({notes, goal}).filter((each) => each.goal), ({note, dynamic}) => `${note} ${dynamic}`);
    const rows = Object.fromEntries([
        'take against take', 'the next real note', ...Object.keys(measured), 'the learned guitar',
        'the learned guitar, given the note\'s other takes', 'the learned guitar, pluck against pluck',
        ...(known.openNote ? [] : ['the modeled guitar'])
    ].map((row) => [row, []]));
    for (const all of takes.values()) {
        const [{note, dynamic, ix, fret}] = all, {modes} = noteModes(known.openNote ? learned : strat, ix, fret);
        const described = (samples) => ({samples, 'description': compact(describe(samples, modes))});
        const played = (guitarOf, pluck) => (
            described(editNote(renderNote(guitarOf, ix, fret, null, {...pluck, 'seconds': RENDER_SECONDS, 'refuse': false}).samples))
        );
        const real = all.map(({path, cache}) => described(recordingNote(path, cache)));
        const guitars = {
            ...Object.fromEntries(Object.entries(measured).map(([row, instrument]) => (
                [row, described(editNote(measuredNote(instrument, note, dynamics[dynamic])))]
            ))),
            'the learned guitar': played(withOwn(own, ix, fret, dynamic), pluckOf(own, ix, fret, dynamic)),
            ...(known.openNote ? {} : {'the modeled guitar': played(strat, {'force': FORCES[dynamic]})})
        };

        // Some of the learned guitar's plucks, each unlike the others
        const plucked = Array.from({'length': PLUCKS}, (unused, px) => {
            const seed = PLUCKS * (Object.keys(dynamics).length * note + Object.keys(dynamics).indexOf(dynamic)) + px;
            return described(editNote(variedNote(own, ix, fret, dynamic, seed, {'seconds': RENDER_SECONDS, 'refuse': false}).samples));
        });
        const pairsOf = (some) => some.flatMap((one, px) => some.slice(px + 1).map((other) => yardstick(one, other, true)));
        rows['the learned guitar, pluck against pluck'].push(...pairsOf(plucked));

        // The nearest other notes on the string, at the dynamic
        const beside = notes.filter((other) => other.dynamic === dynamic && other.ix === ix);
        const nearest = Math.min(...beside.map((other) => Math.abs(other.note - note)));
        const neighbors = beside.filter((other) => Math.abs(other.note - note) === nearest).map((other) => {
            const samples = recordingNote(other.path, other.cache);
            const {f1} = describe(samples, noteModes(known.openNote ? learned : strat, ix, other.fret).modes);
            return described(resample(samples, SR, Math.round(SR * f1 / real[0].description.f1)));
        });
        rows['take against take'].push(...pairsOf(real));
        for (const [tx, take] of real.entries()) {
            const isTake = (recording) => recording.goal && recording.ix === ix && recording.fret === fret &&
                recording.dynamic === dynamic && recording.take === all[tx].take;
            if (real.length > 1) {
                const others = {
                    ...given, 'own': given.own.filter((recording) => !isTake(recording)),
                    'beats': [...ownBeats, noteBeats(all.filter((other) => other !== all[tx]))]
                };
                const guitarNote = played(withOwn(others, ix, fret, dynamic), pluckOf(own, ix, fret, dynamic));
                rows['the learned guitar, given the note\'s other takes'].push(yardstick(take, guitarNote));
            }
            rows['the next real note'].push(...neighbors.map((neighbor) => yardstick(take, neighbor, true)));
            for (const [row, guitarNote] of Object.entries(guitars)) { rows[row].push(yardstick(take, guitarNote)); }
        }
    }
    const summaries = Object.fromEntries(Object.entries(rows).filter(([, distances]) => distances.length > 0).map(([row, distances]) => (
        [row, summary(distances)]
    )));
    const record = {'notes': takes.size, 'measured': hash, 'rows': summaries};
    writeFileSync(`${folder}${guitar.goal}/takes.json`, `${JSON.stringify(record, null, 4)}\n`);
    log(`${takes.size} notes at a dynamic - each cell the median / the 90th percentile`);
    log(`| | ${ATTRIBUTES.map((attribute) => `${attribute} (${UNITS[attribute]})`).join(' | ')} |`);
    log(`|---|${ATTRIBUTES.map(() => '---').join('|')}|`);
    for (const [row, values] of Object.entries(summaries)) { log(rowText(row, values)); }
}

await runScript(import.meta, main);
