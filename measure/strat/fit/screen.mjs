// The honesty screen (fit/README.md): a recorded note plucked harder than its contact limit can't be played honestly by
// the main model (its frets off), so it's neither fitted nor judged. Its sign is the initial pitch glide - the string's
// tension raised by its swing, which grows with the pluck: a recorded note whose glide exceeds the model's at the note's
// contact limit (its default gesture, the limit's force) by more than the glide's threshold, at any of the glide's
// times, was plucked harder than the limit. (Found on its first run: hearing's glide threshold, 0.1 ERB, is 30 - 60
// cents at these pitches, and no recorded glide is over 13 - so the screen by hearing excludes nothing. The glide's size
// is the pluck's measure: each note's force re its limit is reported too - fit/README.md.)
//
// usage: node fit/screen.mjs [fit/egfxset.json] -> fit/<name>-screen.json (each note's glides and its verdict), and a
// table by string and fret. The model's notes at their limits are cached (cache/fit/, by the engine's and the
// instrument's hash).

import {existsSync, mkdirSync, readFileSync, writeFileSync} from 'node:fs';
import {instrumentPath, readInstrument} from '../instrument.mjs';
import {noteModes, renderNote} from '../../../lib/instruments/stringModel.js';
import {recordingNote, recordingNotes} from './recording.mjs';
import {createHash} from 'node:crypto';
import {describe} from '../describe.mjs';
import {editNote} from './recording.mjs';
import {readThresholds} from '../audibility.mjs';

const here = new URL('.', import.meta.url).pathname;
const specPath = process.argv[2] ?? `${here}egfxset.json`;
const spec = JSON.parse(readFileSync(specPath, 'utf8'));
const name = specPath.split('/').pop().replace(/\.json$/, '');
const source = `${here}../dl/${name}/Clean`;
const cache = `${here}../cache/fit`;
const thr = readThresholds();
const inst = readInstrument(instrumentPath('strat'));
const limits = inst.value('contactLimit');

// The model's glide at each note's contact limit (cached)
const hash = createHash('sha256');
for (const file of ['../../../lib/instruments/stringModel.js', '../instruments/strat.json', '../instruments/players/default.json', '../describe.mjs']) {
    hash.update(readFileSync(new URL(file, import.meta.url)));
}
const modelCache = `${cache}/screen-model-${hash.digest('hex').slice(0, 16)}.json`;
let model = existsSync(modelCache) ? JSON.parse(readFileSync(modelCache, 'utf8')) : null;
if (model === null) {
    model = {};
    for (let ix = 0; ix < 6; ix++) {
        for (let fret = 0; fret <= 22; fret++) {
            const force = limits[ix][fret] ?? null;
            if (force === null) { model[`${ix}-${fret}`] = {force, 'glide': null, 'why': 'no contact limit - the instrument has no such fret'}; continue; }
            const note = renderNote(inst, ix, fret, null, {force, 'seconds': 3.2});
            const {f1, glide} = describe(editNote(note.samples), noteModes(inst, ix, fret).modes);
            model[`${ix}-${fret}`] = {force, f1, glide};
        }
    }
    mkdirSync(cache, {'recursive': true});
    writeFileSync(modelCache, JSON.stringify(model));
}

// Each recorded note's glide, and its excess over the model's at the limit - in the glide's threshold's units (the
// frequency deviation's difference, re the ERB at the fundamental, over the threshold)
const r2 = (x) => Math.round(x * 100) / 100;
const notes = recordingNotes(spec).map((note) => {
    const at = model[`${note.ix}-${note.fret}`];
    const samples = recordingNote(`${source}/${note.file}`, `${cache}/${name}`);
    const {f1, glide} = describe(samples, noteModes(inst, note.ix, note.fret).modes);
    const out = {...note, 'f1': r2(f1), 'glide': glide.map(r2), 'limit': at.force, 'modelGlide': at.glide?.map(r2) ?? null};
    if (at.glide === null) { return {...out, 'excess': null, 'honest': false, 'why': at.why}; }
    const erb = 24.7 * (4.37 * f1 / 1000 + 1);
    const hz = (cents) => f1 * (2 ** (cents / 1200) - 1);
    const excess = Math.max(...glide.map((g, k) => (hz(g) - hz(at.glide[k])) / erb / thr.glide.value));
    // The pluck's force re the limit, from the glide's size: the glide grows as the swing's square (the model's: halving
    // the force divides it by 3 - 4), so the force ratio is the glides' ratio's root (at 30 and 100 ms together)
    const forceRatio = Math.sqrt(Math.max(0, glide[0] + glide[1]) / Math.max(0.2, at.glide[0] + at.glide[1]));
    return {...out, 'excess': r2(excess), 'forceRatio': r2(forceRatio), 'honest': excess <= 1,
        'why': excess <= 1 ? null : 'plucked harder than its contact limit'};
});
writeFileSync(`${here}${name}-screen.json`, `${JSON.stringify({
    'about': `The honesty screen of ${spec.recording.name} (fit/screen.mjs): each note's glide (cents re its settled pitch, at describe.mjs's GLIDE_TIMES), the model's at the note's contact limit, and the excess in the glide's thresholds - a note over 1 is excluded.`,
    notes
}, null, 1)}\n`);

// The table: excluded notes by string and fret (of the five pickup settings), and by set
const stringNames = ['E4', 'B3', 'G3', 'D3', 'A2', 'E2'];
const frets = Array.from({'length': 23}, (_, f) => f);
console.log(`excluded of each string's fret (of ${new Set(notes.map((n) => n.config)).size} pickup settings) - "-" none, "x" no contact limit`);
console.log(`string | ${frets.map((f) => String(f).padStart(2)).join(' ')} | excluded`);
for (let ix = 0; ix < 6; ix++) {
    const row = frets.map((fret) => {
        const cell = notes.filter((n) => n.ix === ix && n.fret === fret);
        if (cell.every((n) => n.excess === null)) { return ' x'; }
        const count = cell.filter((n) => !n.honest).length;
        return count ? String(count).padStart(2) : ' -';
    });
    const excluded = notes.filter((n) => n.ix === ix && !n.honest).length;
    console.log(`${stringNames[ix].padEnd(6)} | ${row.join(' ')} | ${excluded} of ${notes.filter((n) => n.ix === ix).length}`);
}
for (const set of ['fitting', 'heldOut']) {
    const inSet = notes.filter((n) => n.set === set), out = inSet.filter((n) => !n.honest);
    console.log(`${set}: ${out.length} of ${inSet.length} excluded (${out.filter((n) => n.excess === null).length} with no contact limit), ${inSet.length - out.length} remain`);
}
const all = notes.filter((n) => !n.honest).length;
console.log(`all: ${all} of ${notes.length} excluded (${(100 * all / notes.length).toFixed(0)}%)`);
// The glide's size: the notes whose force (from their glide) is over 1.25 times their limit
console.log('\nby the glide\'s size - the notes plucked over 1.25 times their contact limit (the force from the glide)');
console.log(`string | ${frets.map((f) => String(f).padStart(2)).join(' ')} | over`);
for (let ix = 0; ix < 6; ix++) {
    const row = frets.map((fret) => {
        const cell = notes.filter((n) => n.ix === ix && n.fret === fret);
        if (cell.every((n) => n.excess === null)) { return ' x'; }
        const count = cell.filter((n) => n.forceRatio > 1.25).length;
        return count ? String(count).padStart(2) : ' -';
    });
    const over = notes.filter((n) => n.ix === ix && n.forceRatio > 1.25).length;
    console.log(`${stringNames[ix].padEnd(6)} | ${row.join(' ')} | ${over} of ${notes.filter((n) => n.ix === ix && n.excess !== null).length}`);
}
for (const set of ['fitting', 'heldOut']) {
    const inSet = notes.filter((n) => n.set === set && n.excess !== null);
    console.log(`${set}: ${inSet.filter((n) => n.forceRatio > 1.25).length} of ${inSet.length} over, ${inSet.filter((n) => n.forceRatio <= 1.25).length} remain`);
}
const ratios = notes.filter((n) => n.excess !== null).map((n) => n.forceRatio).sort((a, b) => a - b);
console.log(`the force re the limit: median ${ratios[ratios.length >> 1]}, 10% ${ratios[Math.floor(0.1 * ratios.length)]}, 90% ${ratios[Math.floor(0.9 * ratios.length)]}\n`);
const excesses = notes.filter((n) => n.excess !== null).map((n) => n.excess).sort((a, b) => a - b);
console.log(`the excess (thresholds): median ${excesses[excesses.length >> 1]}, 90% ${excesses[Math.floor(0.9 * excesses.length)]}, max ${excesses.at(-1)}`);
