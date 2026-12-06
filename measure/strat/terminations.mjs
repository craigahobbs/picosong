// The string's terminations above 1 kHz - the bridge's saddle and the nut - from Zollner's measured conductances
// (inputs/zollner-saddle.json, a vibrato Strat's E2 saddle, Fig. 7.124; inputs/zollner-nut.json, a Les Paul's E4 nut
// groove, Fig. 7.74), each read exactly from its figure's vector path. Below 1 kHz the bridge is Fleischer's hardtail's
// (bridgeConductance, bridgeStiffness) and the nut is the neck's modes (Fleischer's Strat's), as before.
//
// Each is another guitar's part ("similar"), so its resonances' frequencies aren't ours: its value is each third-octave
// band's geometric mean, from 1 kHz to 10 kHz (the curve resampled evenly in log f, its log G interpolated between its
// vertices), and its range each band's least and greatest, widened by WIDEN each way - for another specimen (Zollner:
// "even identically constructed saddles may differ", p. 7-81), and another construction (a hardtail's saddle under the
// string's load, not a vibrato's with the string off; a Strat's bolt-on maple neck's nut, not a Les Paul's) - neither
// difference measured, so rule 11.
//
// usage: node terminations.mjs           -> the tables, printed, and checked against the instrument file's
//        node terminations.mjs --write   -> written into instruments/strat.json (bridgeTable, nutTable)

import {instrumentPath, readInstrument} from './instrument.mjs';
import {readFileSync, writeFileSync} from 'node:fs';

const HERE = new URL('.', import.meta.url).pathname;

// The widening of a band's measured spread, each way (a factor)
const WIDEN = 2;

// The third-octave bands' centres (Hz), 1 - 10 kHz
const CENTRES = [1000, 1250, 1600, 2000, 2500, 3150, 4000, 5000, 6300, 8000, 10000];

// A curve's value at a frequency - its log G interpolated linearly in log f between its vertices
function curveAt(points, frequency) {
    let kx = 1;
    while (kx < points.length - 1 && points[kx][0] < frequency) {
        kx += 1;
    }
    const [f0, g0] = points[kx - 1], [f1, g1] = points[kx];
    const tt = f1 === f0 ? 0 : (Math.log(frequency) - Math.log(f0)) / (Math.log(f1) - Math.log(f0));
    return Math.exp(Math.log(g0) + Math.max(0, Math.min(1, tt)) * (Math.log(g1) - Math.log(g0)));
}

// A curve's bands: [centre, geometric mean], and the ends ([centre, least / WIDEN], [centre, greatest * WIDEN])
export function bandTable(points) {
    const rows = [], low = [], high = [];
    for (const centre of CENTRES) {
        const lo = centre * 2 ** (-1 / 6), hi = Math.min(centre * 2 ** (1 / 6), points.at(-1)[0]);
        const samples = Array.from({'length': 200}, (_, kx) => curveAt(points, lo * (hi / lo) ** ((kx + 0.5) / 200)));
        const mean = Math.exp(samples.reduce((sum, g) => sum + Math.log(g), 0) / samples.length);
        const round = (x) => +x.toPrecision(2);
        rows.push([centre, round(mean)]);
        low.push([centre, round(Math.min(...samples) / WIDEN)]);
        high.push([centre, round(Math.max(...samples) * WIDEN)]);
    }
    return {rows, low, high};
}

const INPUTS = {
    'bridgeTable': {
        'part': 'bridge', 'file': 'zollner-saddle',
        'source': 'Zollner 7.11, Fig. 7.124 (p. 7-140): a vibrato Stratocaster\'s bridge conductance at its E2 saddle, the string off (inputs/zollner-saddle.json, read from the figure\'s vector path) - each third-octave band\'s geometric mean, 1 - 10 kHz (terminations.mjs)',
        'basis': `the band's least and greatest, widened ${WIDEN}x each way: another specimen (identical saddles differ - Zollner, p. 7-81), and a hardtail's saddle under the string's load, not a vibrato's with the string off - neither difference is measured. In the plane of the fingerboard nothing is measured: the same values (rule 11 - the normal direction's, the nearest)`,
        'measurement': 'rig/README.md section 9, row 6 - the hardtail bridge\'s admittance at each saddle, under the string\'s load, to 8 kHz, in both directions - several saddles of each type'
    },
    'nutTable': {
        'part': 'nut', 'file': 'zollner-nut',
        'source': 'Zollner 7.7.4.4, Fig. 7.74 left (p. 7-78): a Les Paul Historic\'s conductance in its E4 nut groove, the string off (inputs/zollner-nut.json, read from the figure\'s vector path) - each third-octave band\'s geometric mean, 1 - 10 kHz (terminations.mjs)',
        'basis': `the band's least and greatest, widened ${WIDEN}x each way: a Strat's nut (a bolt-on maple neck, its headstock flat) isn't a Les Paul's (a set mahogany neck, its headstock angled), and the string's load isn't in the measurement - neither difference is measured. In the plane of the fingerboard nothing is measured: the same values (rule 11 - the normal direction's, the nearest)`,
        'measurement': 'rig/README.md section 9, row 7 - a Strat\'s nut slot\'s admittance, under the string\'s load, to 8 kHz, in both directions'
    }
};

if (process.argv[1] === new URL(import.meta.url).pathname) {
    const path = instrumentPath('strat');
    const inst = readInstrument(path);
    const spec = JSON.parse(readFileSync(path, 'utf8'));
    let same = true;
    for (const [name, input] of Object.entries(INPUTS)) {
        const {points} = JSON.parse(readFileSync(`${HERE}inputs/${input.file}.json`, 'utf8'));
        const {rows, low, high} = bandTable(points);
        console.log(`${name} (${input.file}):`);
        console.log('| band (Hz) | G (s/kg) | low | high |');
        console.log('|---|---|---|---|');
        rows.forEach(([centre, g], kx) => console.log(`| ${centre} | ${g.toExponential(1)} | ${low[kx][1].toExponential(1)} | ${high[kx][1].toExponential(1)} |`));
        const constant = {'value': rows, 'unit': 's/kg', 'status': 'similar', 'uncertainty': {'ends': [low, high], 'basis': input.basis}, 'source': input.source, 'measurement': input.measurement};
        same = same && inst.has(name) && JSON.stringify(inst.value(name)) === JSON.stringify(rows);
        spec.parts[input.part].constants[name] = constant;
    }
    if (process.argv[2] === '--write') {
        writeFileSync(path, `${JSON.stringify(spec, null, 4)}\n`);
        console.log('-> instruments/strat.json');
    } else {
        console.log(same ? 'the instrument file\'s tables are these' : 'the instrument file\'s tables differ - run with --write');
    }
}
