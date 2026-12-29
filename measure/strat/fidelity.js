// What plays against the model (rule 8 - a fast version of a calculation is fine if a test shows that it agrees with
// the exact one): each note of the library's instrument (lib/instruments/electricGuitarModel.js - its data, its
// fingering, its dynamic's force, its make-up gain, and its level) against the workbench's exact render of it, from the instrument's file,
// in hearing's units (audibility.js), E2 to C#6 (the 21st fret). Its level is divided out - it's the mix's, not the
// instrument's.
//
// usage: node fidelity.js [seconds]

import {contactLimitOf, modelSampleRate, renderNote, stringModelFingering} from '../../lib/instruments/stringModel.js';
import {instrumentPath, readInstrument} from './instrument.js';
import {noteDistance, readThresholds} from './audibility.js';
import {argv} from 'node:process';
import {describe} from './describe.js';
import {electricGuitarModel} from '../../lib/instruments/electricGuitarModel.js';

const DYNAMICS = {'pp': 0, 'mf': 1, 'ff': 2};
const [seconds = 2] = argv.slice(2).map(Number);
const inst = readInstrument(instrumentPath('strat'));
const thr = readThresholds();
const ATTRIBUTES = ['pitch', 'glide', 'inharmonicity', 'decay', 'decayLate', 'level', 'spectrum', 'onset'];
const {level, reach} = electricGuitarModel.settings;

const rows = [];
let identical = 0;
for (const [dyn, dynamic] of Object.entries(DYNAMICS)) {
    for (let note = 40; note <= 85; note++) {
        const [string, fret] = stringModelFingering(inst.value('openNote'), note, reach);
        // (the instrument's force: its dynamic's, within the note's contact limit - its gesture's own - and its make-up
        // gain, divided out with its level)
        const requested = inst.value('pluckForce')[dyn], force = Math.min(requested, contactLimitOf(inst, string, fret));
        const exact = renderNote(inst, string, fret, null, {force, seconds});
        const played = electricGuitarModel
            .samples(note, dynamic, modelSampleRate, {seconds})
            .map((sample) => sample / (level * requested / force));
        if (played.every((sample, ix) => Math.abs(sample - exact.samples[ix]) <= 1e-6 * Math.abs(exact.samples[ix]) + 1e-12)) {
            identical += 1;
        }
        const reference = describe(exact.samples, exact.modes), copy = describe(Float64Array.from(played), exact.modes);
        const distance = noteDistance(reference, copy, thr);
        rows.push({note, dyn, 'd': distance});
    }
}

const worst = (key) => Math.max(...rows.map((row) => row.d[key] ?? 0));
console.log(
    `${rows.length} notes (E2 - C#6, pp, mf, ff, ${seconds} s): ${identical} identical to the exact render (to float32's rounding)`
);
console.log(`worst, in thresholds: ${ATTRIBUTES.map((key) => `${key} ${worst(key).toFixed(3)}`).join(', ')}`);
const within = rows.filter((row) => ATTRIBUTES.every((key) => row.d[key] === null || row.d[key] < 1)).length;
console.log(`${within} of ${rows.length} within the threshold in every attribute`);
