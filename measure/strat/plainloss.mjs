// The plain strings' loss, checked against the nearest isolated measurement of a plain steel string's partials:
// Zollner's wire on a stone table (benchmarks/zollner-wire.json) - and the loss of its supports, fitted: the termination
// loss's stand-in (the terminationLoss part's constant).
//
// - Its tension isn't stated, so it's the one its partials' inharmonicity gives: f_n = n f0 sqrt(1 + B n^2), fitted (as
//   (f_n / n)^2 = f0^2 + f0^2 B n^2), and B = pi^3 E d^4 / (64 T L^2) with L = sqrt(T / mu) / (2 f0) - so
//   T^2 = pi^3 E d^4 f0^2 mu / (16 B).
// - The string's own loss is derived, not fitted: its air friction (the engine's - Stokes's, as Zollner's) and its
//   bending loss - the share of each partial's energy in bending (4 pi^2 mu E I f^2 / T^2) times the steel's loss angle:
//   Zener's thermoelastic angle (the wire's gauge, at the partial's frequency - the engine's zenerAngle) and steel's
//   other internal friction (the instrument's plainLossAngle - the materials literature's).
// - What's left of each partial's decay is the supports': a frequency-independent Q (a loss proportional to frequency)
//   isn't a string's - no first-order strain of a string but its bending's (whose share of the energy rises as f^2) can
//   give it - but an end of a lossy stiffness gives it: its conductance is omega eta / k, and its decay rate
//   (T / L) omega eta / k. Its compliance eta / k (both ends') is fitted by least squares, each partial weighted by its
//   decay (each one's relative error counts the same), at the instrument's friction angle and at its range's ends.
// - The compliance's range: the fit's own (its 95% interval) across the friction angle's range, widened by TRANSFER each
//   way - the wire's supports aren't a guitar's saddle and nut - rule 11.
//
// usage: node plainloss.mjs           -> the fit, printed, and checked against the instrument file's
//        node plainloss.mjs --write   -> written into instruments/strat.json (the terminationLoss part's constant)

import {instrumentPath, readInstrument} from './instrument.mjs';
import {readFileSync, writeFileSync} from 'node:fs';
import {zenerAngle} from '../../lib/instruments/stringModel.js';

const HERE = new URL('.', import.meta.url).pathname;

// The widening of the fit's interval, each way, for a constant that's another support's (a factor)
const TRANSFER = 3;

// The wire: its constants, and its tension and length from its inharmonicity
export function wireString(bench) {
    const {diameter, density, modulus} = bench.wire;
    const mu = density * Math.PI * diameter * diameter / 4, EI = modulus * Math.PI * diameter ** 4 / 64;
    const points = bench.measured.points;
    // (f_n / n)^2 against n^2 (the vertices are the partials, in order) - least squares of a line
    const xs = points.map((_, px) => (px + 1) ** 2), ys = points.map(([frequency], px) => (frequency / (px + 1)) ** 2);
    const mx = xs.reduce((a, b) => a + b) / xs.length, my = ys.reduce((a, b) => a + b) / ys.length;
    const slope = xs.reduce((sum, x, kx) => sum + (x - mx) * (ys[kx] - my), 0) / xs.reduce((sum, x) => sum + (x - mx) ** 2, 0);
    const intercept = my - slope * mx;
    const f0 = Math.sqrt(intercept), inharmonicity = slope / intercept;
    const tension = Math.sqrt(Math.PI ** 3 * modulus * diameter ** 4 * f0 * f0 * mu / (16 * inharmonicity));
    const length = Math.sqrt(tension / mu) / (2 * f0);
    return {mu, EI, 'E': modulus, 'core': diameter, 'outer': diameter, tension, length, f0, inharmonicity};
}

// The wire's decay rate's parts at a frequency (1/s): its air friction, its bending loss (at a friction angle), and its
// supports' (at a compliance) - the instrument's values ("value" - its air's, its steel's)
export function wireRates(str, value, frequency, friction, compliance) {
    const eta = value('airViscosity'), rho = value('airDensity');
    const air = (2 * Math.PI * eta + 2 * Math.PI * str.outer * Math.sqrt(Math.PI * eta * rho * frequency)) / (2 * str.mu);
    const share = 4 * Math.PI ** 2 * str.mu * str.EI * frequency * frequency / str.tension ** 2;
    const angle = friction + zenerAngle({value}, str, frequency);
    const bending = Math.PI * frequency * share * angle;
    const supports = str.tension * 2 * Math.PI * frequency * compliance / str.length;
    return {air, bending, supports, angle};
}

// The supports' compliance fitted at a friction angle - its value and its standard deviation
function fitCompliance(bench, str, value, friction) {
    let sxx = 0, sxy = 0;
    const rows = bench.measured.points.map(([frequency, t30]) => {
        const sigma = 3 * Math.LN10 / 2 / t30;
        const {air, bending} = wireRates(str, value, frequency, friction, 0);
        const x = str.tension * 2 * Math.PI * frequency / str.length / sigma, y = (sigma - air - bending) / sigma;
        sxx += x * x;
        sxy += x * y;
        return [x, y];
    });
    const compliance = sxy / sxx;
    const residual = rows.reduce((sum, [x, y]) => sum + (y - x * compliance) ** 2, 0) / (rows.length - 1);
    return {compliance, 'sd': Math.sqrt(residual / sxx)};
}

export function fitPlainLoss(bench, value) {
    const str = wireString(bench);
    const [low, high] = value.range('plainLossAngle');
    const fits = [value('plainLossAngle'), low, high].map((friction) => fitCompliance(bench, str, value, friction));
    const ends = fits.flatMap(({compliance, sd}) => [compliance - 1.96 * sd, compliance + 1.96 * sd]);
    const compliance = fits[0].compliance;
    const range = [Math.max(Math.min(...ends), compliance / 10) / TRANSFER, Math.max(...ends) * TRANSFER];
    return {str, compliance, range, fits};
}

if (process.argv[1] === new URL(import.meta.url).pathname) {
    const path = instrumentPath('strat');
    const inst = readInstrument(path);
    const bench = JSON.parse(readFileSync(`${HERE}benchmarks/zollner-wire.json`, 'utf8'));
    const value = Object.assign((name) => inst.value(name), {'range': (name) => inst.spec.parts.plainLoss.constants[name].uncertainty.range});
    const fit = fitPlainLoss(bench, value);
    const {str} = fit;
    console.log(`the wire: f0 ${str.f0.toFixed(1)} Hz, B ${str.inharmonicity.toExponential(3)}, T ${str.tension.toFixed(1)} N, L ${str.length.toFixed(3)} m`);
    console.log(`its supports' compliance (eta / k, both ends): ${fit.compliance.toExponential(3)} m/N (range ${fit.range.map((x) => x.toExponential(2)).join(' - ')}) - at the friction angle's range's ends ${fit.fits.slice(1).map((f) => f.compliance.toExponential(2)).join(', ')}`);
    console.log('| f (Hz) | measured (1/s) | air | bending (its angle) | supports | the model |');
    console.log('|---|---|---|---|---|---|');
    for (const [frequency, t30] of bench.measured.points) {
        const r = wireRates(str, value, frequency, value('plainLossAngle'), fit.compliance);
        console.log(`| ${frequency.toFixed(0)} | ${(3 * Math.LN10 / 2 / t30).toFixed(3)} | ${r.air.toFixed(3)} | ${r.bending.toFixed(3)} (${r.angle.toExponential(2)}) | ${r.supports.toFixed(3)} | ${(r.air + r.bending + r.supports).toFixed(3)} |`);
    }
    const compliance = +fit.compliance.toPrecision(2), range = fit.range.map((x) => +x.toPrecision(2));
    if (process.argv[2] === '--write') {
        const spec = JSON.parse(readFileSync(path, 'utf8'));
        const constant = spec.parts.terminationLoss.constants.terminationCompliance;
        constant.value = compliance;
        constant.uncertainty.range = range;
        writeFileSync(path, `${JSON.stringify(spec, null, 4)}\n`);
        console.log('-> instruments/strat.json');
    } else {
        const same = inst.value('terminationCompliance') === compliance;
        console.log(same ? 'the instrument file\'s constant is this' : 'the instrument file\'s constant differs - run with --write');
    }
}
