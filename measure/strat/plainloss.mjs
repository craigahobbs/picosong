// The plain strings' internal loss (the plainLoss part's constants), fitted to the nearest isolated measurement of a
// plain steel string's partials: Zollner's wire on a stone table (benchmarks/zollner-wire.json).
//
// - Its tension isn't stated, so it's the one its partials' inharmonicity gives: f_n = n f0 sqrt(1 + B n^2), fitted (as
//   (f_n / n)^2 = f0^2 + f0^2 B n^2), and B = pi^3 E d^4 / (64 T L^2) with L = sqrt(T / mu) / (2 f0) - so
//   T^2 = pi^3 E d^4 f0^2 mu / (16 B).
// - Each partial's decay less its air friction (the engine's - Stokes's, as Zollner's) is the internal loss, in
//   Valette's form: sigma = pi f (4 pi^2 mu E I delta f^2 / T^2 + 1 / Q) - linear in 1 / Q and delta, fitted by least
//   squares, each partial weighted by its decay (each one's relative error counts the same).
// - The constants' ranges: the fit's own (each constant's 95% interval) widened by TRANSFER each way - the wire isn't
//   a guitar string (0.7 mm, its steel unknown) - rule 11.
//
// usage: node plainloss.mjs           -> the fit, printed, and checked against the instrument file's
//        node plainloss.mjs --write   -> written into instruments/strat.json (the plainLoss part's constants)

import {instrumentPath, readInstrument} from './instrument.mjs';
import {readFileSync, writeFileSync} from 'node:fs';

const HERE = new URL('.', import.meta.url).pathname;

// The widening of the fit's interval, each way, for a constant that's another string's (a factor)
const TRANSFER = 3;

// Least squares of rows [x..., y] (each weighted already) - the solution, and its covariance's diagonal
function leastSquares(rows) {
    const k = rows[0].length - 1;
    const ata = Array.from({'length': k}, () => new Array(k).fill(0)), aty = new Array(k).fill(0);
    for (const row of rows) {
        for (let ix = 0; ix < k; ix++) {
            aty[ix] += row[ix] * row[k];
            for (let jx = 0; jx < k; jx++) {
                ata[ix][jx] += row[ix] * row[jx];
            }
        }
    }
    if (k !== 2) {
        throw new Error('two unknowns only');
    }
    const det = ata[0][0] * ata[1][1] - ata[0][1] * ata[1][0];
    const inverse = [[ata[1][1] / det, -ata[0][1] / det], [-ata[1][0] / det, ata[0][0] / det]];
    const x = [inverse[0][0] * aty[0] + inverse[0][1] * aty[1], inverse[1][0] * aty[0] + inverse[1][1] * aty[1]];
    const residual = rows.reduce((sum, row) => sum + (row[0] * x[0] + row[1] * x[1] - row[2]) ** 2, 0) / (rows.length - k);
    return {x, 'variance': [inverse[0][0] * residual, inverse[1][1] * residual]};
}

export function fitPlainLoss(bench, air) {
    const {diameter, density, modulus} = bench.wire;
    const mu = density * Math.PI * diameter * diameter / 4, EI = modulus * Math.PI * diameter ** 4 / 64;
    const points = bench.measured.points;

    // The inharmonicity: (f_n / n)^2 against n^2 (the vertices are the partials, in order)
    const fit = leastSquares(points.map(([frequency], px) => [1, (px + 1) ** 2, (frequency / (px + 1)) ** 2]));
    const f0 = Math.sqrt(fit.x[0]), inharmonicity = fit.x[1] / fit.x[0];
    const tension = Math.sqrt(Math.PI ** 3 * modulus * diameter ** 4 * f0 * f0 * mu / (16 * inharmonicity));
    const length = Math.sqrt(tension / mu) / (2 * f0);

    // The internal loss: each partial's decay rate less its air friction
    const rows = points.map(([frequency, t30]) => {
        const sigma = 3 * Math.LN10 / 2 / t30;
        const sigmaAir = (2 * Math.PI * air.eta + 2 * Math.PI * diameter * Math.sqrt(Math.PI * air.eta * air.rho * frequency)) / (2 * mu);
        const weight = 1 / sigma;
        return [Math.PI * frequency * weight, 4 * Math.PI ** 3 * mu * EI * frequency ** 3 / tension ** 2 * weight, (sigma - sigmaAir) * weight];
    });
    const loss = leastSquares(rows);
    const [inverseQ, delta] = loss.x;
    const [sQ, sDelta] = loss.variance.map(Math.sqrt);
    const range = (value, sd) => [Math.max(value - 1.96 * sd, value / 10) / TRANSFER, (value + 1.96 * sd) * TRANSFER];
    return {f0, inharmonicity, tension, length, inverseQ, delta, 'inverseQRange': range(inverseQ, sQ), 'deltaRange': range(delta, sDelta)};
}

if (process.argv[1] === new URL(import.meta.url).pathname) {
    const path = instrumentPath('strat');
    const inst = readInstrument(path);
    const bench = JSON.parse(readFileSync(`${HERE}benchmarks/zollner-wire.json`, 'utf8'));
    const fit = fitPlainLoss(bench, {'eta': inst.value('airViscosity'), 'rho': inst.value('airDensity')});
    const quality = +(1 / fit.inverseQ).toPrecision(3), delta = +fit.delta.toPrecision(2);
    const qualityRange = fit.inverseQRange.map((x) => +(1 / x).toPrecision(2)).reverse();
    const deltaRange = fit.deltaRange.map((x) => +x.toPrecision(2));
    console.log(`the wire: f0 ${fit.f0.toFixed(1)} Hz, B ${fit.inharmonicity.toExponential(3)}, T ${fit.tension.toFixed(1)} N, L ${fit.length.toFixed(3)} m`);
    console.log(`Q ${quality} (${qualityRange.join(' - ')}), delta ${delta} (${deltaRange.join(' - ')})`);
    const source = 'Zollner 7.7.2, Fig. 7.64 (a 0.7 mm steel wire on a heavy stone table - each partial\'s T30; benchmarks/zollner-wire.json), fitted (plainloss.mjs): its tension from its inharmonicity';
    const basis = `the fit's 95% interval, widened ${TRANSFER}x each way - the wire isn't a guitar string (0.7 mm, its steel unknown). Not the IJLRA frame's strings (Pate 2014's G3 fundamentals - a constant Q can't be told there from the frame's end losses, which grow with the fundamental as it does; Issanchou 2017's partials, at 2.6 times a guitar's tension): a constant Q of about 5000 alone loses more than Zollner's assembled Strats' plain strings lose in all (zollner-strat-decays)`;
    if (process.argv[2] === '--write') {
        const spec = JSON.parse(readFileSync(path, 'utf8'));
        const constants = spec.parts.plainLoss.constants;
        constants.plainLossAngle = {'value': delta, 'unit': '-', 'status': 'similar', 'uncertainty': {'range': deltaRange, basis}, source};
        constants.plainDislocationQ = {'value': quality, 'unit': '-', 'status': 'similar', 'uncertainty': {'range': qualityRange, basis}, source};
        writeFileSync(path, `${JSON.stringify(spec, null, 4)}\n`);
        console.log('-> instruments/strat.json');
    } else {
        const same = inst.value('plainLossAngle') === delta && inst.value('plainDislocationQ') === quality;
        console.log(same ? 'the instrument file\'s constants are these' : 'the instrument file\'s constants differ - run with --write');
    }
}
