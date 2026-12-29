// The energy audit - each loss mechanism's share of the energy that a note loses, for each string, open and at the 5th
// fret: the whole note's, its fundamental's, and its partials 2 to 5's. Where a note's decay is wrong, it says which of the
// model's losses could matter there.
//
// usage: node audit.js

import {runScript, scriptContext} from '../script.js';
import {noteModes} from '../../lib/instruments/stringModel.js';
import {readInstrument} from './instrument.js';

const NAMES = ['E4', 'B3', 'G3', 'D3', 'A2', 'E2'];
const LOSSES = ['air', 'internal', 'bridge', 'neck', 'stop'];

// A note's losses' shares (of 1, in the order of LOSSES) of the energy that its partials from one to another lose - the
// mf pluck's
export function lossShares(inst, ix, fret, from, to) {
    const {'s': str, 'L': length, modes} = noteModes(inst, ix, fret);
    const at = inst.value('pluckPosition'), force = inst.value('pluckForce').mf, angle = inst.value('releaseAngle') * Math.PI / 180;
    const sums = LOSSES.map(() => 0);
    for (const mode of modes.filter(({'n': number}) => number >= from && number <= to)) {
        const part = mode.direction === 'z' ? Math.sin(angle) : Math.cos(angle);
        const deflection = force * part * Math.sin(mode.k * at) / (str.mu * length / 2 * mode.omega ** 2);
        const energy = 0.5 * str.mu * length / 2 * mode.omega ** 2 * deflection ** 2;
        LOSSES.forEach((name, lx) => { sums[lx] += energy * mode.losses[name] / mode.sigma; });
    }
    const total = sums.reduce((sum, share) => sum + share, 0);
    return sums.map((share) => share / total);
}

export function main(args, context) {
    const {root, log} = scriptContext(context);
    const inst = readInstrument(`${root}/strat/instruments/strat.json`);
    log(`| note | ${LOSSES.map((name) => `${name} (whole, fundamental, partials 2 - 5)`).join(' | ')} |`);
    log(`|---|${LOSSES.map(() => '---').join('|')}|`);
    for (const fret of [0, 5]) {
        NAMES.forEach((name, ix) => {
            const shares = [[1, Infinity], [1, 1], [2, 5]].map(([from, to]) => lossShares(inst, ix, fret, from, to));
            log(`| ${name} fret ${fret} | ` +
                `${LOSSES.map((loss, lx) => shares.map((list) => `${(100 * list[lx]).toFixed(0)}%`).join(', ')).join(' | ')} |`);
        });
    }
}

await runScript(import.meta, main);
