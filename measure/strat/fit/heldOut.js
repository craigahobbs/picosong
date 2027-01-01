// How near the guitars are to the Stratocaster (EGFxSet) on the notes that nothing was fitted to - every fourth note that its split
// (egfxset.json) holds out, by the yardstick (../yardstick.js). It's the second real guitar that ../takes.js's goal is checked on. It
// has one take of each note, so there's no row for two plucks. The rows, each the notes' distances from the recording:
//
// - the next real note: the same string's nearest fitting fret, at the same pickup setting, its pitch moved to the note's
// - the learned guitar (closedFit.js's preset), at its one pluck, and the first fit's preset (fit.js's), at its own
// - the library's measured guitar (another guitar, the Gretsch - the nearest of its three dynamics), and the modeled guitar, unfitted
//
// usage: node fit/heldOut.js   -> fit/heldOut.json, and the rows printed

import {ATTRIBUTES, yardstick} from '../yardstick.js';
import {RENDER_SECONDS, compact, selectionOf} from './notes.js';
import {editNote, recordingNote, recordingNotes, resample} from './recording.js';
import {instrumentGet, instrumentsLoad} from '../../../lib/instruments/index.js';
import {noteModes, renderNote} from '../../../lib/instruments/stringModel.js';
import {pluckOf, readPreset} from './preset.js';
import {readFileSync, writeFileSync} from 'node:fs';
import {rowText, summary} from '../takes.js';
import {runScript, scriptContext} from '../../script.js';
import {CACHE_ROOT} from '../pool.js';
import {SR} from '../../dsp.js';
import {describe} from '../describe.js';
import {readInstrument} from '../instrument.js';

const EVERY = 4;

export async function main(args, context) {
    const {root, log} = scriptContext(context), folder = `${root}/strat/`;
    await instrumentsLoad(['electricGuitar']);
    const measured = instrumentGet('electricGuitar');
    const base = readInstrument(`${folder}instruments/strat.json`), openNotes = base.value('openNote');
    const all = recordingNotes(JSON.parse(readFileSync(`${folder}fit/egfxset.json`, 'utf8')));
    const notes = all.filter(({set}) => set === 'heldOut').filter((unused, ix) => ix % EVERY === 0);
    const [learned, first] = ['stratocaster', 'egfxset'].map((name) => readPreset(name)), {force} = learned.preset.plucks.mf;
    const guitars = {
        'the learned guitar': [learned.instrument, (ix, fret) => pluckOf(learned, ix, fret, 'mf')],
        'the preset of the first fit': [first.instrument, () => ({force})],
        'the modeled guitar': [base, () => ({force})]
    };
    const rows = Object.fromEntries(['the next real note', 'the measured guitar', ...Object.keys(guitars)].map((name) => [name, []]));
    for (const {config, ix, fret, file} of notes) {
        const {modes} = noteModes(base, ix, fret);
        const described = (samples) => ({samples, 'description': compact(describe(samples, modes))});
        const recording = (path) => recordingNote(`${folder}dl/egfxset/Clean/${path}`, `${CACHE_ROOT}takes`);
        const recorded = described(recording(file));
        const besides = all.filter((note) => note.set === 'fitting' && note.config === config && note.ix === ix);
        if (besides.length > 0) {
            const [nearest] = besides.toSorted((one, other) => Math.abs(one.fret - fret) - Math.abs(other.fret - fret));
            const samples = recording(nearest.file), {f1} = describe(samples, noteModes(base, ix, nearest.fret).modes);
            const moved = described(resample(samples, SR, Math.round(SR * f1 / recorded.description.f1)));
            rows['the next real note'].push(yardstick(recorded, moved, true));
        }
        const plucked = [0, 1, 2].map((dynamic) => (
            Float32Array.from(measured.samples(openNotes[ix] + fret, dynamic, SR, {'seconds': RENDER_SECONDS}))
        ));
        const distances = plucked.map((samples) => yardstick(recorded, described(editNote(samples))));
        rows['the measured guitar'].push(distances.reduce((best, distance) => (distance.heard < best.heard ? distance : best)));
        for (const [name, [guitar, pluckAs]] of Object.entries(guitars)) {
            const instrument = guitar.with({'overrides': {'pickupSelection': selectionOf(config)}});
            const {samples} = renderNote(instrument, ix, fret, null, {...pluckAs(ix, fret), 'seconds': RENDER_SECONDS, 'refuse': false});
            rows[name].push(yardstick(recorded, described(editNote(samples))));
        }
    }
    const summaries = Object.fromEntries(Object.entries(rows).map(([name, distances]) => [name, summary(distances)]));
    writeFileSync(`${folder}fit/heldOut.json`, `${JSON.stringify({'notes': notes.length, 'rows': summaries}, null, 4)}\n`);
    log(`${notes.length} held-out notes - each cell the median / the 90th percentile`);
    log(`| | ${ATTRIBUTES.join(' | ')} |`);
    log(`|---|${ATTRIBUTES.map(() => '---').join('|')}|`);
    for (const [name, row] of Object.entries(summaries)) { log(rowText(name, row)); }
}

await runScript(import.meta, main);
