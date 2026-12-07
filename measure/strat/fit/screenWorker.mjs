// The screen's worker (screen.mjs) - two jobs, each cached by what made it (cache/fit/screen/):
// - "glide": a note's glide at each force, release angle, and pluck position (the frets off - no contact)
// - "angle": for a recorded note's glide, at a pluck position and a relief, and at each string height: the steepest
//   release angle (ANGLES' range) that plays it without contact - the pluck's force is the one whose glide is the
//   note's, and each trial is a render with the frets on

import {Instrument} from '../instrument.mjs';
import {existsSync, mkdirSync, readFileSync, writeFileSync} from 'node:fs';
import {noteModes, renderNote} from '../../../lib/instruments/stringModel.js';
import {parentPort, workerData} from 'node:worker_threads';
import {describe} from '../describe.mjs';
import {editNote} from './recording.mjs';

export const FORCES = [0.25, 0.5, 1, 2, 4, 8, 16];
export const SECONDS = 3.2;
// A note's glide: its first two times' mean (30 and 100 ms - describe.mjs), cents
export const glideOf = (description) => (description.glide[0] + description.glide[1]) / 2;

// The force whose glide is the target's, at an angle: the table's (log-log between its forces, linear between its
// angles; beyond its ends, its end's slope) - null for a glide that's no pluck's (zero or less: softer than any)
export function forceOf(table, angles, target, angle) {
    if (!(target > 0)) { return null; }
    const at = (glides) => {
        // (the table's glides, made to rise: a soft pluck's glide is within its measurement's noise)
        const g = glides.map((v) => Math.max(v, 1e-3));
        for (let k = 1; k < g.length; k++) { g[k] = Math.max(g[k], g[k - 1] * 1.0001); }
        let k = 1;
        while (k < g.length - 1 && g[k] < target) { k += 1; }
        const slope = Math.log(FORCES[k] / FORCES[k - 1]) / Math.log(g[k] / g[k - 1]);
        return Math.exp(Math.log(FORCES[k - 1]) + slope * Math.log(target / g[k - 1]));
    };
    let k = 1;
    while (k < angles.length - 1 && angles[k] < angle) { k += 1; }
    const t = Math.min(1, Math.max(0, (angle - angles[k - 1]) / (angles[k] - angles[k - 1])));
    return Math.min(32, Math.max(0.05, (1 - t) * at(table[k - 1]) + t * at(table[k])));
}

if (parentPort) {
    const {spec, cache} = workerData;
    mkdirSync(cache, {'recursive': true});
    const instruments = new Map();
    const instrument = (overrides, frets) => {
        const key = JSON.stringify([overrides, frets]);
        if (!instruments.has(key)) { instruments.set(key, new Instrument(spec, overrides, [], frets ? ['frets'] : [])); }
        return instruments.get(key);
    };
    const jobs = {
        'glide': ({ix, fret, pluckAt, angles}) => {
            const inst = instrument({'fretCount': 22}, false);
            const {modes} = noteModes(inst, ix, fret);
            return angles.map((angle) => FORCES.map((force) => {
                const note = renderNote(inst, ix, fret, null, {force, angle, pluckAt, 'seconds': SECONDS, 'refuse': false});
                return Math.round(glideOf(describe(editNote(note.samples), modes)) * 1000) / 1000;
            }));
        },
        'angle': ({ix, fret, pluckAt, relief, actions, actionNut, target, table, angles, range}) => {
            const out = [];
            let renders = 0;
            for (const action of actions) {
                // (a higher string clears what a lower one cleared)
                if (out.length && out.at(-1).angle === range[1]) { out.push({...out.at(-1), 'carried': true}); continue; }
                const inst = instrument({'fretCount': 22, relief, 'action': Array(6).fill(action), 'actionNut': Array(6).fill(actionNut)}, true);
                const strikes = (angle) => {
                    const force = forceOf(table, angles, target, angle);
                    if (force === null) { return {'contacts': 0, 'force': null}; }
                    renders += 1;
                    const note = renderNote(inst, ix, fret, null, {force, angle, pluckAt, 'seconds': SECONDS});
                    return {'contacts': (note.contacts ?? []).reduce((a, b) => a + b, 0), force, note};
                };
                const top = strikes(range[1]);
                let found = null;
                if (top.contacts === 0) {
                    found = {'angle': range[1], ...top};
                } else {
                    const bottom = strikes(range[0]);
                    if (bottom.contacts > 0) {
                        out.push({'angle': null, 'force': Math.round(bottom.force * 1000) / 1000, 'contacts': bottom.contacts});
                        continue;
                    }
                    let lo = range[0], hi = range[1];
                    found = {'angle': lo, ...bottom};
                    for (let step = 0; step < 4; step++) {
                        const mid = (lo + hi) / 2, at = strikes(mid);
                        if (at.contacts === 0) { lo = mid; found = {'angle': mid, ...at}; } else { hi = mid; }
                    }
                }
                // (the check: the note as found - the frets on, no contact - and its glide, re the recorded note's)
                const glide = found.note ? glideOf(describe(editNote(found.note.samples), found.note.modes)) : null;
                out.push({'angle': found.angle, 'force': found.force === null ? null : Math.round(found.force * 1000) / 1000,
                    'glide': glide === null ? null : Math.round(glide * 100) / 100});
            }
            return {'actions': out, renders};
        }
    };
    parentPort.on('message', ({key, kind, job}) => {
        const path = `${cache}/${key}.json`;
        let result = null;
        if (existsSync(path)) {
            result = JSON.parse(readFileSync(path, 'utf8'));
        } else {
            result = jobs[kind](job);
            writeFileSync(path, JSON.stringify(result));
        }
        parentPort.postMessage({key, result});
    });
}
