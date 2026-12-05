// The model's notes and the controls' - set A's 138 notes (each string's frets 0 - 22), rendered and measured
// (measures.mjs) -> models.json (cached by name: a name already there isn't rendered again; 'node models.mjs --fresh'
// renders them all)
//
// - 'model centre', and 'model <part> low' / 'model <part> high' for each banded part (parts.mjs's BANDED) - the band's
//   ends, the others at their centres: every one is scored, and none is chosen
// - controls, deliberately wrong: 'ideal string' (no stiffness, one decay rate - 2 dB/s - for every partial, and no
//   glide), 'neck pickup' (the model, its pickup at the neck), Plunk's measured 'acoustic guitar' and 'banjo'
// - the reference: Plunk's measured 'electric guitar' (the Gretsch's notes, from its data)
//
// usage: node models.mjs [--fresh]

import {existsSync, readFileSync, writeFileSync} from 'node:fs';
import {BANDED} from './parts.mjs';
import {measureNote} from './measures.mjs';
import {renderNote} from './engine.mjs';

const OPEN = [64, 59, 55, 50, 45, 40];
const SECONDS = 3.2;
const path = new URL('models.json', import.meta.url);
const cached = existsSync(path) && !process.argv.includes('--fresh') ? JSON.parse(readFileSync(path, 'utf8')) : {};

const notes = [];
for (let ix = 0; ix < 6; ix++) { for (let fret = 0; fret <= 22; fret++) { notes.push({'string': ix, fret, 'note': OPEN[ix] + fret}); } }

const engine = (variant, options = {}) => ({string, fret}) => renderNote(string, fret, 'mf', variant, {'seconds': SECONDS, ...options}).samples;
const renderers = {'model centre': engine('centre')};
for (const name of BANDED) {
    renderers[`model ${name} low`] = engine([name, 'low']);
    renderers[`model ${name} high`] = engine([name, 'high']);
}
renderers['ideal string'] = engine('centre', {'noStiffness': true, 'uniformLoss': 2 / 8.686, 'noTension': true});
renderers['neck pickup'] = engine('centre', {'pickupAt': 0.159});
let library = null;
const plunk = (name) => async ({note}) => {
    library ??= await import('../lib.mjs');
    return library.measuredSamples(name, note, 1, 44100, {'seconds': SECONDS});
};
renderers['acoustic guitar'] = plunk('acousticGuitar');
renderers.banjo = plunk('banjo');
renderers['electric guitar'] = plunk('electricGuitar');

const out = {...cached};
for (const [name, render] of Object.entries(renderers)) {
    if (out[name]) { continue; }
    const start = Date.now();
    out[name] = [];
    for (const n of notes) {
        out[name].push({...n, ...measureNote(await render(n), n.note)});
    }
    console.log(name, `${((Date.now() - start) / 1000).toFixed(0)} s`);
    writeFileSync(path, JSON.stringify(out));
}
