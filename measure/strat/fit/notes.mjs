// The fit's notes (fit.mjs): a model's note rendered at an instrument's values and a gesture, edited as the
// recording's notes were, and described (describe.mjs - what the audibility measure compares) - and its contact
// margin at a setup, from the same render (the engine's "swingAt": the string's swing at each fret, less the fret's gap -
// positive, it would strike one).
//
// The model's notes are rendered with the frets off (the main model) and refusing off - the default guitar's contact
// limits aren't a fitted guitar's; each note's own contact is judged by its margin.

import {editNote, recordingNote} from './recording.mjs';
import {fretObstacles, noteModes, renderNote} from '../../../lib/instruments/stringModel.js';
import {Instrument} from '../instrument.mjs';
import {contactSign} from './contact.mjs';
import {describe} from '../describe.mjs';
import {measuredB} from './inharmonicity.mjs';

export const RENDER_SECONDS = 3.2;
export const FRETS = 22;

// A recording's pickup setting as the model's selection
export const selectionOf = (config) => config.toLowerCase().replace('-', '+');

// A description, rounded for a cache (levels to 0.01 dB, frequencies to 0.001 Hz)
const r = (x, digits) => (x === null ? null : +x.toFixed(digits));
export function compact(description) {
    return {
        'f1': r(description.f1, 4), 'glide': description.glide.map((g) => r(g, 3)), 'B': description.B === null ? null : +description.B.toPrecision(6),
        'partials': description.partials.map((p) => ({'n': p.n, 'f': r(p.f, 3), 'levels': p.levels.map((l) => r(l, 2)), 'decay1': r(p.decay1, 3), 'decay2': r(p.decay2, 3)})),
        'level': r(description.level, 2), 'ear': description.ear.map((bands) => bands.map((l) => r(l, 2)))
    };
}

// An instrument of a spec with overrides (the frets off), kept
const instruments = new Map();
export function instrumentOf(spec, overrides) {
    const key = JSON.stringify(overrides);
    if (!instruments.has(key)) {
        if (instruments.size > 64) { instruments.clear(); }
        instruments.set(key, new Instrument(spec, {'fretCount': FRETS, ...overrides}));
    }
    return instruments.get(key);
}

// A model's note, described: {description, margin} - gesture: {force, angle, pluckAt, releaseTime} (each the
// instrument's own where it's undefined)
export function modelNote(spec, overrides, ix, fret, config, gesture = {}) {
    const inst = instrumentOf(spec, {...overrides, 'pickupSelection': selectionOf(config)});
    const obstacles = fretObstacles(inst, ix, fret);
    const options = Object.fromEntries(Object.entries(gesture).filter(([, value]) => value !== undefined && value !== null));
    const note = renderNote(inst, ix, fret, options.force === undefined ? 'pp' : null,
        {...options, 'seconds': RENDER_SECONDS, 'refuse': false, 'swingAt': obstacles.map((ob) => ob.x)});
    const margin = obstacles.length ? Math.max(...obstacles.map((ob, jx) => note.swing[jx] - ob.gap)) : -Infinity;
    return {'description': compact(describe(editNote(note.samples), note.modes)), 'margin': obstacles.length ? +margin.toExponential(4) : null};
}

// A recorded note, described - at the model's modes (where its partials are looked for) - with its measured
// inharmonicity, and its sign of contact (contact.mjs - the gaps' sustained excess, from "signFrom" s)
export function recordedNote(spec, path, cache, ix, fret, signFrom) {
    const samples = recordingNote(path, cache);
    const inst = instrumentOf(spec, {});
    const description = compact(describe(samples, noteModes(inst, ix, fret).modes));
    const sign = contactSign(samples, description.f1);
    const sustained = Math.max(...sign.frames.filter(([t]) => t >= signFrom && t <= 2).map(([, level]) => level - sign.floor));
    return {description, 'B': measuredB(samples, description.f1), 'sign': +sustained.toFixed(2)};
}

// A note of a library instrument (the measured electric guitar - the report's reference), edited and described at the
// model's modes for the string and the fret
export function libraryNote(spec, instrument, ix, fret, dynamic) {
    const inst = instrumentOf(spec, {});
    const note = inst.value('openNote')[ix] + fret;
    const samples = instrument.samples(note, dynamic, 44100, {'seconds': RENDER_SECONDS});
    return {'description': compact(describe(editNote(Float32Array.from(samples)), noteModes(inst, ix, fret).modes))};
}
