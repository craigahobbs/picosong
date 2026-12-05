// The compile path's fidelity (rule 8 - a fast version of a calculation is fine if a test shows that it agrees with the
// exact one): each compiled note (lib/instruments/electricGuitarModel.js - the plucked instrument's synthesis from the
// measured partials and knock) against the engine's own render of it, in hearing's units (audibility.mjs). The level
// isn't compared - the compiled instrument's loudness is its synthesizer's gain, matched to the old sound's - and the
// inharmonicity is the compiled data's fitted B against the engine's modes'.
//
// usage: node fidelity.mjs [seconds]

import {SR} from '../dsp.mjs';
import {describe} from './describe.mjs';
import {inharmonicityThreshold, noteDistance, readThresholds} from './audibility.mjs';
import {instrumentPath, readInstrument} from './instrument.mjs';
import {renderNote} from '../../lib/instruments/stringModel.js';
import {electricGuitarModel} from '../../lib/instruments/electricGuitarModel.js';

const OPEN = [64, 59, 55, 50, 45, 40];
const DYNAMICS = {'pp': 0, 'mf': 1, 'ff': 2};
const seconds = Number(process.argv[2] ?? 3);
const inst = readInstrument(instrumentPath('strat'));
const thr = readThresholds();
const ATTRIBUTES = ['pitch', 'glide', 'inharmonicity', 'decay', 'decayLate', 'spectrum', 'onset'];

const rows = [];
for (const [dyn, dynamic] of Object.entries(DYNAMICS)) {
    for (let note = 40; note <= 86; note++) {
        const string = OPEN.findIndex((open) => open <= note && note - open <= 4 + (open === 64 ? 99 : 0));
        const fret = note - OPEN[string];
        const exact = renderNote(inst, string, fret, dyn, {seconds});
        const a = describe(exact.samples, exact.modes);
        const compiled = electricGuitarModel.samples(note, dynamic, SR, {seconds});
        const b = describe(Float64Array.from(compiled), exact.modes);
        // The compiled note's inharmonicity is its data's
        const noteData = electricGuitarModel.data.notes[Math.min(Math.max(note, electricGuitarModel.data.low), electricGuitarModel.data.low + electricGuitarModel.data.notes.length - 1) - electricGuitarModel.data.low];
        b.B = noteData[1];
        const d = noteDistance(a, b, thr);
        d.inharmonicity = a.B === null ? null : Math.abs(b.B - a.B) / inharmonicityThreshold(thr, a.f1);
        rows.push({note, dyn, d});
    }
}

const fmt = (x) => (x === null || x === undefined ? '-' : x.toFixed(1));
console.log('The compiled notes against the engine\'s (thresholds - 1 is audible; the median and the worst, by dynamic)\n');
console.log(`| | ${ATTRIBUTES.join(' | ')} |`);
console.log(`|---|${ATTRIBUTES.map(() => '---').join('|')}|`);
for (const dyn of Object.keys(DYNAMICS)) {
    const cells = ATTRIBUTES.map((key) => {
        const values = rows.filter((r) => r.dyn === dyn && r.d[key] !== null).map((r) => r.d[key]).sort((x, y) => x - y);
        const worst = rows.filter((r) => r.dyn === dyn).reduce((w, r) => ((r.d[key] ?? -1) > (w.d[key] ?? -1) ? r : w));
        return `${fmt(values[Math.floor(values.length / 2)])} / ${fmt(worst.d[key])} (${worst.note})`;
    });
    console.log(`| ${dyn} | ${cells.join(' | ')} |`);
}
const within = rows.filter((r) => ATTRIBUTES.every((key) => r.d[key] === null || r.d[key] < 1)).length;
console.log(`\n${within} of ${rows.length} notes within the threshold in every attribute`);
