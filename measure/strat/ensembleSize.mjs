// The ensemble's size (ensemble.mjs), chosen by when its statistics stop moving: for notes that strike the frets, two
// independent ensembles of N realizations (their distance - the ensemble's own floor), and one ensemble's mean as N
// doubles (its movement) - each in thresholds, the largest attribute's. And the gesture's jitter is checked to be
// inaudible on notes that don't strike the frets (each realization against the note itself).
//
// usage: node ensembleSize.mjs  -> ensembleSize.md

import {instrumentPath, readInstrument} from './instrument.mjs';
import {meanDescription, realizations} from './ensemble.mjs';
import {noteDistance, readThresholds} from './audibility.mjs';
import {createPool} from './pool.mjs';
import {writeFileSync} from 'node:fs';

const HERE = new URL('.', import.meta.url).pathname;
const NAMES = ['E4', 'B3', 'G3', 'D3', 'A2', 'E2'];
const SIZES = [1, 2, 4, 8, 16, 32, 64];
const CHAOTIC = [[5, 5, 'ff'], [5, 0, 'ff'], [4, 5, 'mf'], [3, 12, 'ff'], [2, 12, 'mf'], [1, 5, 'mf'], [0, 0, 'ff'], [0, 12, 'mf']];
const QUIET = [[5, 0, 'mf'], [2, 0, 'pp'], [0, 5, 'pp'], [3, 0, 'mf']];
const thr = readThresholds();
const inst = readInstrument(instrumentPath('strat'));
const pool = createPool({'seconds': 3});
const largest = (d) => Object.entries(d).filter(([, v]) => v !== null).reduce((a, b) => (b[1] > a[1] ? b : a), ['', 0]);
const label = ([ix, fret, dynamic]) => `${NAMES[ix]} fret ${fret} ${dynamic}`;
const describeAll = (variants, [ix, fret, dynamic]) => Promise.all(variants.map((v) => pool.note(v, ix, fret, dynamic)));

const lines = ['# The ensemble\'s size', '',
    'For notes that strike the frets: the largest attribute\'s distance (thresholds) between two independent ensembles of N realizations (the floor), and one ensemble\'s mean against its own at 2N (the movement).', ''];
lines.push(`| note | ${SIZES.slice(0, -1).map((n) => `N ${n}: floor / movement`).join(' | ')} |`, `|---|${SIZES.slice(0, -1).map(() => '---').join('|')}|`);
const worst = SIZES.slice(0, -1).map(() => ({'floor': 0, 'movement': 0}));
for (const note of CHAOTIC) {
    const a = await describeAll(realizations(inst, SIZES.at(-1), 1), note);
    const b = await describeAll(realizations(inst, SIZES.at(-2), 2), note);
    const cells = SIZES.slice(0, -1).map((n, k) => {
        const floor = largest(noteDistance(meanDescription(a.slice(0, n)), meanDescription(b.slice(0, n)), thr));
        const movement = largest(noteDistance(meanDescription(a.slice(0, n)), meanDescription(a.slice(0, 2 * n)), thr));
        worst[k].floor = Math.max(worst[k].floor, floor[1]);
        worst[k].movement = Math.max(worst[k].movement, movement[1]);
        return `${floor[1].toFixed(2)} ${floor[0]} / ${movement[1].toFixed(2)} ${movement[0]}`;
    });
    lines.push(`| ${label(note)} (strikes ${a[0].strikes.join(' ')}) | ${cells.join(' | ')} |`);
    console.log(lines.at(-1));
}
lines.push(`| largest | ${worst.map((w) => `${w.floor.toFixed(2)} / ${w.movement.toFixed(2)}`).join(' | ')} |`, '');
lines.push('The gesture\'s jitter on notes that don\'t strike the frets - each realization against the note itself (the largest of 8, thresholds):', '');
for (const note of QUIET) {
    const [ix, fret, dynamic] = note;
    const self = await pool.note(inst, ix, fret, dynamic);
    const others = await describeAll(realizations(inst, 8, 1), note);
    const d = others.map((o) => largest(noteDistance(self, o, thr))).reduce((p, q) => (q[1] > p[1] ? q : p));
    lines.push(`- ${label(note)}: ${d[1].toFixed(3)} ${d[0]}${self.strikes?.some((c) => c > 0) ? ' (it strikes the frets)' : ''}`);
    console.log(lines.at(-1));
}
writeFileSync(`${HERE}ensembleSize.md`, lines.join('\n') + '\n');
console.log(pool.stats());
await pool.close();
