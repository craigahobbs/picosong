// The string's terminations above 1 kHz - the bridge's saddle and the nut - from Zollner's measured conductances
// (inputs/zollner-saddle.json, a vibrato Strat's E2 saddle, Fig. 7.124; inputs/zollner-nut.json, a Les Paul's E4 nut
// groove, Fig. 7.74), each read exactly from its figure's vector path. Below 1 kHz the bridge is Fleischer's hardtail's
// (bridgeConductance, bridgeStiffness) and the nut is the neck's modes (Fleischer's Strat's), as before.
//
// Each is a construction choice (as the neck's modes are): a stated value that a real guitar's part has - Zollner's
// saddle and nut, as he measured them. A build's part differs from it by how it's cut and seated (Zollner: "even
// identically constructed saddles may differ", p. 7-81; a nut's groove's beats came back changed after the string was
// lifted out and set again, p. 7-72): that's the build's factor on each table, set in the instrument file
// (saddleSeating, nutFit), and its spread between builds. The resonances' frequencies are the measured guitar's, not a
// build's, so each table is each third-octave band's geometric mean, from 1 kHz to 10 kHz (the curve resampled evenly in
// log f, its log G interpolated between its vertices); the band's least and greatest are printed beside it.
//
// usage: node terminations.js           -> the tables, printed, and checked against the instrument file's
//        node terminations.js --write   -> written into instruments/strat.json (bridgeTable, nutTable)

import {readFileSync, writeFileSync} from 'node:fs';
import {runScript, scriptContext} from '../script.js';
import {readInstrument} from './instrument.js';


// The third-octave bands' centres (Hz), 1 - 10 kHz
const CENTRES = [1000, 1250, 1600, 2000, 2500, 3150, 4000, 5000, 6300, 8000, 10000];

// A curve's value at a frequency - its log G interpolated linearly in log f between its vertices
function curveAt(points, frequency) {
    let kx = 1;
    while (kx < points.length - 1 && points[kx][0] < frequency) {
        kx += 1;
    }
    const [f0, g0] = points[kx - 1], [f1, g1] = points[kx];
    const tt = (Math.log(frequency) - Math.log(f0)) / (Math.log(f1) - Math.log(f0));
    return Math.exp(Math.log(g0) + Math.max(0, Math.min(1, tt)) * (Math.log(g1) - Math.log(g0)));
}

// A curve's bands: [centre, geometric mean], and each band's least and greatest ([centre, G])
export function bandTable(points) {
    const rows = [], low = [], high = [];
    for (const centre of CENTRES) {
        const lo = centre * 2 ** (-1 / 6), hi = Math.min(centre * 2 ** (1 / 6), points.at(-1)[0]);
        const samples = Array.from({'length': 200}, (unused, kx) => curveAt(points, lo * (hi / lo) ** ((kx + 0.5) / 200)));
        const mean = Math.exp(samples.reduce((sum, value) => sum + Math.log(value), 0) / samples.length);
        const round = (value) => +value.toPrecision(2);
        rows.push([centre, round(mean)]);
        low.push([centre, round(Math.min(...samples))]);
        high.push([centre, round(Math.max(...samples))]);
    }
    return {rows, low, high};
}

const INPUTS = {
    'bridgeTable': {
        'part': 'bridge', 'file': 'zollner-saddle',
        'source': 'Zollner 7.11, Fig. 7.124 (p. 7-140): a vibrato Stratocaster\'s bridge conductance at its E2 saddle, the ' +
        'string off (inputs/zollner-saddle.json, read from the figure\'s vector path) - each third-octave band\'s geometric ' +
        'mean, 1 - 10 kHz (terminations.js)',
        'measurement': 'rig/README.md section 9, row 6 - the hardtail bridge\'s admittance at each saddle, under the string\'s ' +
        'load, to 8 kHz, in both directions - several saddles of each type'
    },
    'nutTable': {
        'part': 'nut', 'file': 'zollner-nut',
        'source': 'Zollner 7.7.4.4, Fig. 7.74 left (p. 7-78): a Les Paul Historic\'s conductance in its E4 nut groove, the ' +
        'string off (inputs/zollner-nut.json, read from the figure\'s vector path) - each third-octave band\'s geometric mean, ' +
        '1 - 10 kHz (terminations.js)',
        'measurement': 'rig/README.md section 9, row 7 - a Strat\'s nut slot\'s admittance, under the string\'s load, to 8 kHz, ' +
        'in both directions'
    }
};

export function main(args, context) {
    const {root, log} = scriptContext(context);
    const path = `${root}/strat/instruments/strat.json`;
    const inst = readInstrument(path);
    const spec = JSON.parse(readFileSync(path, 'utf8'));
    let same = true;
    for (const [name, input] of Object.entries(INPUTS)) {
        const {points} = JSON.parse(readFileSync(`${root}/strat/inputs/${input.file}.json`, 'utf8'));
        const {rows, low, high} = bandTable(points);
        log(`${name} (${input.file}):`);
        log('| band (Hz) | G (s/kg) | the band\'s least | greatest |');
        log('|---|---|---|---|');
        rows.forEach(([centre, conductance], kx) => log(
            `| ${centre} | ${conductance.toExponential(1)} | ${low[kx][1].toExponential(1)} | ${high[kx][1].toExponential(1)} |`
        ));
        const constant = {
            'value': rows, 'unit': 's/kg', 'status': 'measured', 'kind': 'construction', 'source': input.source,
            'measurement': input.measurement
        };
        same &&= inst.has(name) && JSON.stringify(inst.value(name)) === JSON.stringify(rows);
        spec.parts[input.part].constants[name] = constant;
    }
    if (args.includes('--write')) {
        writeFileSync(path, `${JSON.stringify(spec, null, 4)}\n`);
        log('-> instruments/strat.json');
    } else {
        log(same ? 'the instrument file\'s tables are these' : 'the instrument file\'s tables differ - run with --write');
    }
}

runScript(import.meta, main);
