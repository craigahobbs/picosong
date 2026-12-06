// The plectrum's mechanism, fitted: Brauchler's pick (benchmarks/brauchler2020-plectrum.json) was moved across the
// string by a mechanism whose angle and depth the paper doesn't give - but it measured what they made, the detachment's
// force and direction (Fig. 10, Eq. 3). For a setup (its pick's unknowns at any value), the angle and the depth that
// give the measured detachment: a grid, then a pattern search (or the search alone, from a start) on the cost - the
// force's log error in 5% steps, and the direction's error in 3-degree steps, squared and summed.
//
// The guitar's pick depths (the plectrum part's pickDepth, and its ranges): the depths that pluck the open D string with
// the player's forces (pluckForce, and its ranges' ends) - plectrumDepth.
//
// usage: node plectrum.mjs           -> fits the benchmark's setup, and writes its angle and depth into the benchmark's file
//        node plectrum.mjs --depths  -> the guitar's pick depths, written into instruments/strat.json
import {readFileSync, writeFileSync} from 'node:fs';
import {Instrument, instrumentPath, playerPath, readInstrument} from './instrument.mjs';
import {noteModes, plectrumDepth, plectrumFrets, plectrumPluck} from '../../lib/instruments/stringModel.js';

const HERE = new URL('.', import.meta.url).pathname;
export const PLECTRUM_BENCHMARK = `${HERE}benchmarks/brauchler2020-plectrum.json`;

// The fit's tolerance - a cost below which the search stops (the force within 2.7%, the direction within 1.6 degrees)
const COST_DONE = 0.3;

export function fitPluck(setup, target, start = null) {
    const {modes, s, L} = noteModes(setup, 0, 0);
    const runs = new Map();
    const run = (angle, depth) => {
        const key = `${angle.toFixed(4)},${depth.toExponential(5)}`;
        if (!runs.has(key)) {
            const pluck = plectrumPluck(setup.with({'overrides': {'pickAngle': angle}}), s, modes, L, L / 2, depth);
            const cost = pluck === null || !(Math.abs(pluck.direction) < 90) ? Infinity :
                (Math.log(pluck.force / target.force) / 0.05) ** 2 + ((pluck.direction - target.direction) / 3) ** 2;
            runs.set(key, {angle, depth, pluck, cost});
        }
        return runs.get(key);
    };
    let best = start === null ? null : run(start.angle, start.depth);
    if (best === null || best.cost > COST_DONE) {
        for (const angle of [-2, -8, -14, -20, -26, -32]) {
            for (const depth of [0.05e-3, 0.12e-3, 0.25e-3, 0.5e-3]) {
                const x = run(angle, depth);
                if (best === null || x.cost < best.cost) { best = x; }
            }
        }
    }
    let da = 3, dd = 0.4;
    for (let it = 0; it < 14 && best.cost > COST_DONE; it++) {
        let moved = false;
        for (const [sa, sd] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
            const x = run(best.angle + sa * da, best.depth * Math.exp(sd * dd));
            if (x.cost < best.cost) { best = x; moved = true; }
        }
        if (!moved) { da /= 2; dd /= 2; }
    }
    return {'angle': best.angle, 'depth': best.depth, 'cost': best.cost, 'pluck': best.pluck, 'runs': runs.size};
}

// The depths that pluck the open D string with the forces (a dynamic's, and its range's)
function guitarDepths() {
    const path = instrumentPath('strat');
    const inst = readInstrument(path);
    const {modes, s, L} = noteModes(inst, 3, 0);
    const options = {'pickFrets': plectrumFrets(inst, 3, 0)};
    const depth = (force) => Number(plectrumDepth(inst, s, modes, L, inst.value('pluckPosition'), force, options).toExponential(4));
    // (the forces and the depths are the player's - its file)
    const playerFile = playerPath(JSON.parse(readFileSync(path, 'utf8')).player);
    const spec = JSON.parse(readFileSync(playerFile, 'utf8'));
    const forces = spec.parts.player.constants.pluckForce;
    const constant = spec.parts.plectrum.constants.pickDepth;
    constant.value = Object.fromEntries(Object.entries(forces.value).map(([dynamic, force]) => [dynamic, depth(force)]));
    constant.uncertainty.ranges = Object.fromEntries(Object.entries(forces.uncertainty.ranges).map(([dynamic, range]) => [dynamic, range.map(depth)]));
    console.log(JSON.stringify({'value': constant.value, 'ranges': constant.uncertainty.ranges}));
    writeFileSync(playerFile, `${JSON.stringify(spec, null, 4)}\n`);
}

if (process.argv[1] === new URL(import.meta.url).pathname && process.argv[2] === '--depths') {
    guitarDepths();
} else if (process.argv[1] === new URL(import.meta.url).pathname) {
    const text = readFileSync(PLECTRUM_BENCHMARK, 'utf8');
    const bench = JSON.parse(text);
    const setup = new Instrument(bench.setup);
    const fit = fitPluck(setup, bench.measured);
    console.log(`angle ${fit.angle.toFixed(2)} degrees, depth ${(fit.depth * 1e3).toFixed(4)} mm: ${fit.pluck.force.toFixed(4)} N at ${fit.pluck.direction.toFixed(2)} degrees (cost ${fit.cost.toFixed(3)}, ${fit.runs} plucks)`);
    const constants = bench.setup.parts.plectrum.constants;
    constants.pickAngle.value = Number(fit.angle.toFixed(4));
    constants.pickDepth.value = Object.fromEntries(['pp', 'mf', 'ff'].map((dynamic) => [dynamic, Number(fit.depth.toExponential(5))]));
    writeFileSync(PLECTRUM_BENCHMARK, `${JSON.stringify(bench, null, 4)}\n`);
}
