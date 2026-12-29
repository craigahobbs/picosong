// The plectrum's mechanism, fitted: Brauchler's pick (benchmarks/brauchler2020-plectrum.json) was moved across the
// string by a mechanism whose angle and depth the paper doesn't give - but it measured what they made, the detachment's
// force and direction (Fig. 10, Eq. 3). For a setup (its pick's unknowns at any value), the angle and the depth that
// give the measured detachment: a pattern search, from a start near them, on the cost - the force's log error in 5% steps,
// and the direction's error in 3-degree steps, squared and summed. (Its result has its cost: a start that's far may stop
// short.)
//
// The guitar's pick depths (the plectrum part's pickDepth, and its ranges): the depths that pluck the open D string with
// the player's forces (pluckForce, and its ranges' ends) - plectrumDepth.
//
// usage: node plectrum.js           -> fits the benchmark's setup, from its file's angle and depth, and writes them into it
//        node plectrum.js --depths  -> the guitar's pick depths, written into instruments/strat.json
import {Instrument, readInstrument} from './instrument.js';
import {noteModes, plectrumDepth, plectrumFrets, plectrumPluck} from '../../lib/instruments/stringModel.js';
import {readFileSync, writeFileSync} from 'node:fs';
import {runScript, scriptContext} from '../script.js';

// The fit's tolerance - a cost below which the search stops (the force within 2.7%, the direction within 1.6 degrees)
const COST_DONE = 0.3;

export function fitPluck(setup, target, start) {
    const {modes, 's': str, 'L': length} = noteModes(setup, 0, 0);
    const runs = new Map();
    const run = (angle, depth) => {
        const key = `${angle.toFixed(4)},${depth.toExponential(5)}`;
        if (!runs.has(key)) {
            const pluck = plectrumPluck(setup.with({'overrides': {'pickAngle': angle}}), str, modes, length, length / 2, depth);
            // (a pick that the string doesn't slip off is no fit)
            const cost = pluck === null ? Infinity
                : (Math.log(pluck.force / target.force) / 0.05) ** 2 + ((pluck.direction - target.direction) / 3) ** 2;
            runs.set(key, {angle, depth, pluck, cost});
        }
        return runs.get(key);
    };
    let best = run(start.angle, start.depth);
    let da = 3, dd = 0.4;
    for (let it = 0; it < 14 && best.cost > COST_DONE; it++) {
        let moved = false;
        for (const [sa, sd] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
            const tried = run(best.angle + sa * da, best.depth * Math.exp(sd * dd));
            if (tried.cost < best.cost) { best = tried; moved = true; }
        }
        if (!moved) { da /= 2; dd /= 2; }
    }
    return {'angle': best.angle, 'depth': best.depth, 'cost': best.cost, 'pluck': best.pluck, 'runs': runs.size};
}

// The depths that pluck the open D string with the forces (a dynamic's, and its range's)
function guitarDepths({root, log}) {
    const path = `${root}/strat/instruments/strat.json`;
    const inst = readInstrument(path);
    const {modes, 's': str, 'L': length} = noteModes(inst, 3, 0);
    const options = {'pickFrets': plectrumFrets(inst, 3, 0)};
    const depth = (force) => Number(plectrumDepth(inst, str, modes, length, inst.value('pluckPosition'), force, options).toExponential(4));
    // (the forces and the depths are the player's - its file)
    const playerFile = `${root}/strat/instruments/players/${JSON.parse(readFileSync(path, 'utf8')).player}.json`;
    const spec = JSON.parse(readFileSync(playerFile, 'utf8'));
    const forces = spec.parts.player.constants.pluckForce;
    const constant = spec.parts.plectrum.constants.pickDepth;
    constant.value = Object.fromEntries(Object.entries(forces.value).map(([dynamic, force]) => [dynamic, depth(force)]));
    constant.uncertainty.ranges = Object.fromEntries(
        Object.entries(forces.uncertainty.ranges).map(([dynamic, range]) => [dynamic, range.map(depth)])
    );
    log(JSON.stringify({'value': constant.value, 'ranges': constant.uncertainty.ranges}));
    writeFileSync(playerFile, `${JSON.stringify(spec, null, 4)}\n`);
}

export function main([what = null], context) {
    const {root, log} = scriptContext(context);
    if (what === '--depths') {
        guitarDepths({root, log});
        return;
    }
    const path = `${root}/strat/benchmarks/brauchler2020-plectrum.json`;
    const bench = JSON.parse(readFileSync(path, 'utf8'));
    const {pickAngle, pickDepth} = bench.setup.parts.plectrum.constants;
    const fit = fitPluck(new Instrument(bench.setup), bench.measured, {'angle': pickAngle.value, 'depth': pickDepth.value.mf});
    log(`angle ${fit.angle.toFixed(2)} degrees, depth ${(fit.depth * 1e3).toFixed(4)} mm: ${fit.pluck.force.toFixed(4)} N at ` +
        `${fit.pluck.direction.toFixed(2)} degrees (cost ${fit.cost.toFixed(3)}, ${fit.runs} plucks)`);
    pickAngle.value = Number(fit.angle.toFixed(4));
    pickDepth.value = Object.fromEntries(['pp', 'mf', 'ff'].map((dynamic) => [dynamic, Number(fit.depth.toExponential(5))]));
    writeFileSync(path, `${JSON.stringify(bench, null, 4)}\n`);
}

runScript(import.meta, main);
