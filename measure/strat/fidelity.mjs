// What plays against the model (rule 8 - a fast version of a calculation is fine if a test shows that it agrees with
// the exact one): each note of the library's instrument (lib/instruments/electricGuitarModel.js - its data, its
// fingering, its dynamic's force, its make-up gain, and its level) against the workbench's exact render of it, from the instrument's file,
// in hearing's units (audibility.mjs), E2 to C#6 (the 21st fret). Its level is divided out - it's the mix's, not the
// instrument's.
//
// usage: node fidelity.mjs [seconds]

import {inharmonicityThreshold, noteDistance, readThresholds} from './audibility.mjs';
import {instrumentPath, readInstrument} from './instrument.mjs';
import {contactLimitOf, modelSampleRate, renderNote, stringModelFingering} from '../../lib/instruments/stringModel.js';
import {describe} from './describe.mjs';
import {electricGuitarModel} from '../../lib/instruments/electricGuitarModel.js';

const DYNAMICS = {'pp': 0, 'mf': 1, 'ff': 2};
const seconds = Number(process.argv[2] ?? 2);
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
        const played = electricGuitarModel.samples(note, dynamic, modelSampleRate, {seconds}).map((sample) => sample / (level * requested / force));
        if (played.every((sample, ix) => Math.abs(sample - exact.samples[ix]) <= 1e-6 * Math.abs(exact.samples[ix]) + 1e-12)) {
            identical += 1;
        }
        const a = describe(exact.samples, exact.modes), b = describe(Float64Array.from(played), exact.modes);
        const d = noteDistance(a, b, thr);
        d.inharmonicity = a.B === null ? null : Math.abs(b.B - a.B) / inharmonicityThreshold(thr, a.f1);
        rows.push({note, dyn, d});
    }
}

const worst = (key) => Math.max(...rows.map((r) => r.d[key] ?? 0));
console.log(`${rows.length} notes (E2 - C#6, pp, mf, ff, ${seconds} s): ${identical} identical to the exact render (to float32's rounding)`);
console.log(`worst, in thresholds: ${ATTRIBUTES.map((key) => `${key} ${worst(key).toFixed(3)}`).join(', ')}`);
const within = rows.filter((r) => ATTRIBUTES.every((key) => r.d[key] === null || r.d[key] < 1)).length;
console.log(`${within} of ${rows.length} within the threshold in every attribute`);
