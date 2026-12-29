// Stage 1: the engine's exact cases - each part checked against its known answer.
//
// 1. An ideal string's modes (no stiffness, no losses): f_n = n c / 2L, and each partial's level is the released
//    static deflection's, seen at the pickup point
// 2. A stiff string's inharmonicity: f_n = n f0 sqrt(1 + B n^2)
// 3. Energy is conserved with the losses off - with and without the tension's modulation
// 4. A known loss gives its known decay - a frequency-independent one (the bridge's conductance alone, sigma = T G / L)
//    and a frequency-dependent one (air friction alone), as the measuring pipeline reads them
// 5. The circuit's known response - the digital filter against the analog circuit, and the analog circuit's algebra
//    against its impedances computed directly
// 6. Reciprocity - the pluck point and the pickup point swapped give the same output
// 7. The stretched string's statics - a point force's deflection, with the tension that the deflection adds
//    (a triangle: F = (T0 + dT) a (1/x + 1/(L - x)), dT = EA (a^2 / 2) (1/x + 1/(L - x)) / L)
// (8 was the energy audit - it's audit.js)
// 9. A string on a support with one resonance (a mass, a spring, and a damper): the coupled system's exact modes (the
//    roots of tan(kL) = i Zc Y(omega)) against the joints' perturbation (Pate eq. 20: sigma = T G / L, and the shift),
//    from weak coupling to strong - where the perturbation holds
//
// 10. An ideal string against a rigid point obstacle (Cabannes, 1978): flush with the string at its middle, the string
//     plucked at its middle away from it - the motion is periodic at 4/3 of the string's own frequency. The contact's
//     scheme converges to it at first order in its resolution (the sample rate and the modes, together), so the
//     limit is extrapolated (Richardson's) from two resolutions, and the playback's own error is reported
// 11. Energy is conserved through repeated contacts - the string's (its modes', its stretch's) and the contact's
//     potential, with the losses off, a low string striking frets for seconds
// 12. Solving the contact only where the string can reach (after the release, an obstacle beyond the energy's reach
//     is dropped) gives exactly what solving it throughout gives
// 13. The tension's modulation at playback's resolution (44.1 kHz) against its converged render (352.8 kHz, the same
//     modes): the fundamental's glide, traced, and each of the note's other attributes, in hearing's thresholds
// 14. The main model's boundary (see below)
// 15. The magnets' pull: its rendered splits against the modes' exact shifts, and its energy bounded
// 16. The make-up gain's rule: below a note's limit, its level follows its pluck's force
// 17. The stopped end: a stiff string pinned at its fret and continuing past it for ever (nothing returns) - its exact
//     modes (the roots of k cos(kL) = sin(kL) (kappa (1 + coth(kappa L)) - i k), k and kappa the stiff string's
//     wavenumbers at a complex frequency) against the engine's decay rate for the stopped end (stoppedEndRate)
//
// exactCases(instrument, limitsComputed, options) -> each case's name, whether it passes, and its detail (the workbench
// reports them)

import {
    modelSampleRate as SR, circuitAnalog, circuitDigital, circuitResponse, noteModes, renderNote, stringConstants
} from '../../lib/instruments/stringModel.js';
import {benchmarkUnits, noteDistance, readThresholds} from './audibility.js';
import {LIMIT_SECONDS} from './limits.js';
import {REGIME_A_FORCE} from './worker.js';
import {dB} from '../dsp.js';
import {describe} from './describe.js';
import {glide} from './strike.js';
import {magnetSplit} from './magnet.js';

// options.frets: the frets part's own cases too (10 - 12, and 18 - an experimental part's: the workbench's --frets)
export function exactCases(instrument, limitsComputed, options) {
// The pickup's sensitivity to the string is a gain of the string's and its height's (its law is the unit tests') - the
// cases compare the output with the string's motion at the pickup
const inst = instrument.with({'off': ['pickupSensitivity', 'plectrum']});
// (the cases are experiments of the engine's: a pluck beyond a note's contact limit is rendered, not refused)
const render = (variant, ix, fret, dynamic, noteOptions) => renderNote(variant, ix, fret, dynamic, {'refuse': false, ...noteOptions});
const partValue = (name) => inst.value(name);
const results = [];
function check(name, pass, detail) {
    results.push({name, pass, detail});
}

// A partial's precise frequency and amplitude: the Hann-windowed correlation at two times, the phase's advance
function partialAt(samples, start, frequency, size = 32768, gap = 4096) {
    const at = (offset, probe) => {
        let re = 0, im = 0, wsum = 0;
        for (let ix = 0; ix < size; ix++) {
            const weight = 0.5 - 0.5 * Math.cos(2 * Math.PI * ix / size);
            const value = samples[start + offset + ix] * weight;
            const ph = 2 * Math.PI * probe * (start + offset + ix) / SR;
            re += value * Math.cos(ph); im -= value * Math.sin(ph);
            wsum += weight;
        }
        return [Math.atan2(im, re), 2 * Math.hypot(re, im) / wsum];
    };
    const [p1] = at(0, frequency), [p2] = at(gap, frequency);
    let dp = p2 - p1;
    dp -= 2 * Math.PI * Math.round(dp / (2 * Math.PI));
    const refined = frequency - dp / (2 * Math.PI * gap / SR);
    return {'frequency': refined, 'amplitude': at(0, refined)[1]};
}

const bare = {'noLoss': true, 'noShift': true, 'noTension': true, 'noNonlinear': true, 'noAperture': true, 'noCircuit': true,
    'angle': 90, 'direction': 'z', 'releaseTime': 0, 'seconds': 1.6, 'obstacles': []};

// 1. The ideal string
{
    let worstF = 0, worstL = 0;
    for (const [ix, fret] of [[5, 0], [2, 7], [0, 12]]) {
        const str = stringConstants(inst, ix);
        const length = str.length * 2 ** (-fret / 12);
        const speed = Math.sqrt(str.tension / str.mu);
        const xp = partValue('pluckPosition'), xpu = partValue('pickupPosition')[ix];
        const force = partValue('pluckForce').mf;
        const tau = Math.round(partValue('releaseTime') * SR) / SR;
        const {samples} = render(inst, ix, fret, 'mf', {...bare, 'noStiffness': true, 'releaseTime': tau});
        const expectedOf = (number) => {
            const frequency = number * speed / (2 * length);
            const waveNumber = number * Math.PI / length, omega = 2 * Math.PI * frequency;
            // The raised-cosine release's transfer: pi^2 cos(w tau / 2) / (pi^2 - (w tau)^2)
            const release = Math.abs(Math.PI ** 2 * Math.cos(omega * tau / 2) / (Math.PI ** 2 - (omega * tau) ** 2));
            return {
                'f': frequency,
                'expected': Math.abs(
                    partValue('pickupTransfer') * omega *
                        (force * Math.sin(waveNumber * xp) / (str.mu * length / 2 * omega * omega)) * Math.sin(waveNumber * xpu) * release
                )
            };
        };
        const strongest = Math.max(...Array.from({'length': 20}, (unused, lower) => expectedOf(lower + 1).expected));
        for (const number of [1, 2, 3, 5, 8, 13]) {
            const {'f': frequency, expected} = expectedOf(number);
            // A partial 30 dB below the note's strongest (the release's and the pickup's place's) is measured through its
            // neighbours' leakage - left out
            if (expected < strongest * 10 ** (-30 / 20)) { continue; }
            const partial = partialAt(samples, 2000, frequency);
            worstF = Math.max(worstF, Math.abs(partial.frequency / frequency - 1));
            worstL = Math.max(worstL, Math.abs(dB(partial.amplitude / expected)));
        }
    }
    check('1. ideal string: f_n = n c / 2L, levels = the static deflection, released over the release time (raised cosine), ' +
        'at the pickup', worstF < 1e-6 && worstL < 0.05,
        `largest frequency error ${(worstF * 1e6).toFixed(3)} ppm, largest level error ${worstL.toFixed(4)} dB (E2 open, G3 7th ` +
        `fret, E4 12th fret; partials 1-13 within 30 dB of the strongest)`);
}

// 2. The stiff string
{
    let worst = 0;
    for (const ix of [0, 2, 5]) {
        const str = stringConstants(inst, ix);
        const f0 = Math.sqrt(str.tension / str.mu) / (2 * str.length);
        const {samples} = render(inst, ix, 0, 'mf', bare);
        for (const number of [1, 4, 10, 20, 30]) {
            const frequency = number * f0 * Math.sqrt(1 + str.B * number * number);
            const partial = partialAt(samples, 2000, frequency);
            worst = Math.max(worst, Math.abs(1200 * Math.log2(partial.frequency / frequency)));
        }
    }
    check('2. stiff string: f_n = n f0 sqrt(1 + B n^2), B = pi^2 EI / (T L^2)', worst < 0.01,
        `largest error ${worst.toFixed(5)} cents (E4, G3, E2 open; partials 1-30)`);
}

// 3. Energy conserved with the losses off
{
    const linear = render(
        inst, 5, 0, 'mf', {...bare, 'noTension': true, 'energyEvery': 441, 'seconds': 3, 'direction': undefined, 'angle': 20}
    );
    const tens = render(
        inst, 5, 0, 'mf', {...bare, 'noTension': false, 'energyEvery': 441, 'seconds': 3, 'direction': undefined, 'angle': 20}
    );
    const drift = (energy) => {
        const after = energy.slice(2);
        const lo = Math.min(...after), hi = Math.max(...after);
        return (hi - lo) / after[0];
    };
    const dl = drift(linear.energy), dt = drift(tens.energy);
    check('3. energy conserved with the losses off (E2 open, mf, both directions)', dl < 1e-9 && dt < 1e-3,
        `linear: relative change over 3 s ${dl.toExponential(2)}; with the tension's modulation (its stretch energy included): ` +
        `${dt.toExponential(2)}`);
}

// 4. A known loss gives its known decay - as the workbench's description reads it (describe.js)
{
    const lines = [];
    let worst = 0;
    for (const [lossOnly, ix] of [['bridge', 5], ['bridge', 2], ['air', 0], ['air', 5]]) {
        const opts = {...bare, 'noLoss': false, lossOnly, 'seconds': 5};
        const {samples, modes} = render(inst, ix, 0, 'mf', opts);
        const description = describe(samples, modes);
        const ratios = [];
        for (const partial of description.partials.slice(0, 20)) {
            const mode = modes.find((other) => other.n === partial.n && other.direction === 'z');
            const expected = -mode.sigma * 20 / Math.LN10;
            if (expected > -0.05 || partial.levels[1] < Math.max(...description.partials.map((other) => other.levels[1])) - 60) {
                continue;
            }
            ratios.push(partial.decay1 / expected);
        }
        ratios.sort((one, other) => one - other);
        const med = ratios[ratios.length >> 1];
        worst = Math.max(worst, Math.abs(med - 1));
        lines.push(
            `${lossOnly} alone, ${['E4', 'B3', 'G3', 'D3', 'A2', 'E2'][ix]}: measured fade / known fade, median ` +
            `${med.toFixed(4)} (${ratios[0].toFixed(3)} to ${ratios[ratios.length - 1].toFixed(3)}, ${ratios.length} partials)`
        );
    }
    check('4. a known loss gives its known decay (read by the workbench\'s description)', worst < 0.02, lines.join('; '));
}

// 5. The circuit
{
    const analog = circuitAnalog(inst);
    const digital = circuitDigital(analog);
    const respDigital = (frequency) => {
        const omega = 2 * Math.PI * frequency / SR;
        const [b0, b1, b2, a1, a2] = digital;
        const zr = Math.cos(omega), zi = -Math.sin(omega), z2r = Math.cos(2 * omega), z2i = -Math.sin(2 * omega);
        const nr = b0 + b1 * zr + b2 * z2r, ni = b1 * zi + b2 * z2i;
        const dr = 1 + a1 * zr + a2 * z2r, di = a1 * zi + a2 * z2i;
        return Math.hypot(nr, ni) / Math.hypot(dr, di);
    };
    // The impedances directly: Zs = R + (sL || Rq), Zp = (1 / sC) || Rl, H = Zp / (Zs + Zp)
    const pu = {'R': partValue('pickupR'), 'L': partValue('pickupL'), 'Rq': partValue('pickupRq'), 'C': partValue('pickupC')};
    const Rl = 1 / (1 / partValue('volumePot') + 1 / partValue('inputR'));
    const capacitance = pu.C + partValue('cable') + partValue('inputC');
    const direct = (frequency) => {
        const omega = 2 * Math.PI * frequency;
        const cdiv = (ar, ai, br, bi) => {
            const norm = br * br + bi * bi;
            return [(ar * br + ai * bi) / norm, (ai * br - ar * bi) / norm];
        };
        // sL || Rq = (sL Rq) / (sL + Rq)
        const [pr, pi] = cdiv(0, omega * pu.L * pu.Rq, pu.Rq, omega * pu.L);
        const zs = [pu.R + pr, pi];
        // Zp = Rl / (1 + s Rl C)
        const zp = cdiv(Rl, 0, 1, omega * Rl * capacitance);
        const [hr, hi] = cdiv(zp[0], zp[1], zs[0] + zp[0], zs[1] + zp[1]);
        return Math.hypot(hr, hi);
    };
    let worstAlg = 0, worstDig = 0;
    const lines = [];
    for (const frequency of [50, 200, 1000, 2000, 3000, 4000, 5000, 7000, 10000, 15000]) {
        const [re, im] = circuitResponse(analog, frequency);
        const magnitude = Math.hypot(re, im);
        worstAlg = Math.max(worstAlg, Math.abs(dB(magnitude / direct(frequency))));
        if (frequency <= 10000) { worstDig = Math.max(worstDig, Math.abs(dB(respDigital(frequency) / magnitude))); }
        lines.push(`${frequency} Hz ${dB(magnitude / Math.hypot(...circuitResponse(analog, 50))).toFixed(2)}`);
    }
    // The rendered note's partials through the circuit, against the same note without it: H(f) / H(0)
    const opts = {...bare, 'noLoss': true, 'noShift': true, 'seconds': 1.6};
    const withC = render(inst, 5, 0, 'mf', {...opts, 'noCircuit': false}).samples;
    const without = render(inst, 5, 0, 'mf', {...opts, 'noCircuit': true}).samples;
    const s5 = stringConstants(inst, 5);
    let worstModal = 0;
    for (const number of [1, 6, 12, 24, 36, 48, 60, 90, 120]) {
        const frequency = number * s5.f0 * Math.sqrt(1 + s5.B * number * number);
        const loaded = partialAt(withC, 2000, frequency), unloaded = partialAt(without, 2000, frequency);
        if (unloaded.amplitude < 1e-6) { continue; }
        const [re, im] = circuitResponse(analog, frequency);
        const response = Math.hypot(re, im) / Math.hypot(...circuitResponse(analog, 0));
        worstModal = Math.max(worstModal, Math.abs(dB(loaded.amplitude / unloaded.amplitude / response)));
    }
    check('5. the circuit: its algebra against its impedances; the rendered partials\' gains against H(f) (the modes\' exact gains)',
        worstAlg < 1e-9 && worstModal < 0.05,
        `algebra: largest difference ${worstAlg.toExponential(1)} dB; rendered partials (E2, to 10 kHz): largest ` +
        `${worstModal.toFixed(4)} dB; the digital filter (used only on the pickup's nonlinear excess): largest ` +
        `${worstDig.toFixed(2)} dB to 10 kHz; the loaded response re 50 Hz: ${lines.join(', ')}; resonance ` +
        `${analog.resonance.toFixed(0)} Hz`);
}

// 6. Reciprocity
{
    let worst = 0;
    for (const [ix, fret, placeA, placeB] of [[5, 0, 0.09, 0.049], [2, 5, 0.12, 0.045], [0, 12, 0.06, 0.038]]) {
        const opts = {...bare, 'noLoss': false, 'noShift': false, 'releaseTime': partValue('releaseTime'), 'seconds': 1};
        const one = render(inst, ix, fret, 'mf', {...opts, 'pluckAt': placeA, 'pickupAt': placeB}).samples;
        const two = render(inst, ix, fret, 'mf', {...opts, 'pluckAt': placeB, 'pickupAt': placeA}).samples;
        let peak = 0, diff = 0;
        for (let tx = 0; tx < one.length; tx++) {
            peak = Math.max(peak, Math.abs(one[tx]));
            diff = Math.max(diff, Math.abs(one[tx] - two[tx]));
        }
        worst = Math.max(worst, diff / peak);
    }
    check('6. reciprocity: the pluck and the pickup points swapped give the same output (point pickup, linear)', worst < 1e-5,
        `largest difference ${worst.toExponential(2)} of the peak (E2 open, G3 5th fret, E4 12th fret)`);
}

// 7. The statics
{
    let worst = 0;
    const lines = [];
    for (const [ix, fret, force] of [[5, 0, 7.5], [0, 0, 7.5], [3, 5, 3.5], [5, 5, 10]]) {
        const str = stringConstants(inst, ix), length = str.length * 2 ** (-fret / 12), place = partValue('pluckPosition');
        const slope = 1 / place + 1 / (length - place);
        // Solve F = (T0 + EA a^2 g / (2L)) a g for a (bisection)
        let lo = 0, hi = force / (str.tension * slope);
        for (let step = 0; step < 200; step++) {
            const amplitude = 0.5 * (lo + hi);
            if ((str.tension + str.EA * amplitude * amplitude * slope / (2 * length)) * amplitude * slope > force) {
                hi = amplitude;
            } else { lo = amplitude; }
        }
        const result = render(inst, ix, fret, 'mf', {...bare, 'noStiffness': true, 'noTension': false, force, 'seconds': 0.01});
        const dTexact = str.EA * lo * lo * slope / (2 * length);
        const err = Math.max(Math.abs(result.static.deflection / lo - 1), Math.abs(result.static.tension / dTexact - 1));
        worst = Math.max(worst, err);
        lines.push(
            `${['E4', 'B3', 'G3', 'D3', 'A2', 'E2'][ix]} fret ${fret} ${force} N: ${(lo * 1e3).toFixed(3)} mm / ` +
            `${(result.static.deflection * 1e3).toFixed(3)} mm, +${dTexact.toFixed(2)} N / +${result.static.tension.toFixed(2)} ` +
            `N (linear ${(force / (str.tension * slope) * 1e3).toFixed(2)} mm)`
        );
    }
    check('7. the stretched string\'s statics: a point force\'s deflection and the tension it adds (exact / engine; the modes\' ' +
        'truncation at 18 kHz)', worst < 0.02,
        `largest relative error ${worst.toExponential(2)}; ${lines.join('; ')}`);
}

// 9. The coupled string - exact against the perturbation
{
    const lines = [];
    let worstWeak = 0;
    const thr = readThresholds();
    // A support with one resonance: Y(w) = i w / (K - M w^2 + i w C) - its peak conductance 1 / C at w0 = sqrt(K / M)
    // Pate's G3 at its 9th fret on its neck's mode (about 333 Hz, 2% damping, peak 0.018 s/kg), then that mode's mass
    // divided down, toward strong coupling
    const tension = 69.43, mu = 1.143e-3, length = 0.629 * 2 ** (-9 / 12), speed = Math.sqrt(tension / mu), Zc = Math.sqrt(tension * mu);
    const f1 = speed / (2 * length);
    for (const [label, detune, massScale] of [
        ['on the resonance', 0, 1], ['10 Hz off', 10, 1], ['on, mass / 3', 0, 1 / 3], ['on, mass / 10', 0, 0.1]
    ]) {
        const w0 = 2 * Math.PI * (f1 + detune), xi = 0.02;
        const mass = massScale / (2 * xi * w0 * 0.018), stiffness = mass * w0 * w0, damping = 2 * xi * w0 * mass;
        const admittance = (wr, wi) => {
            // i w / (K - M w^2 + i w C), w complex
            const w2r = wr * wr - wi * wi, w2i = 2 * wr * wi;
            const dr = stiffness - mass * w2r - damping * wi, di = -mass * w2i + damping * wr;
            const nr = -wi, ni = wr;
            const norm = dr * dr + di * di;
            return [(nr * dr + ni * di) / norm, (ni * dr - nr * di) / norm];
        };
        // The perturbation: sigma = T Re Y(w1) / L; df/f = Zc Im Y / pi
        const [conductance, susceptance] = admittance(2 * Math.PI * f1, 0);
        const sigmaP = tension * conductance / length, fP = f1 * (1 + Zc * susceptance / Math.PI);
        // Exact: solve tan(w L / c) = i Zc Y(w) near the string's first mode (Newton, complex; w = wr + i wi, e^{i w t})
        const residual = (wr, wi) => {
            const xr = wr * length / speed, xi2 = wi * length / speed;
            // tan(x) for complex x
            const den = Math.cos(2 * xr) + Math.cosh(2 * xi2);
            const tr = Math.sin(2 * xr) / den, ti = Math.sinh(2 * xi2) / den;
            const [yr, yi] = admittance(wr, wi);
            return [tr - (-Zc * yi), ti - Zc * yr];
        };
        let wr = 2 * Math.PI * fP, wi = sigmaP;
        for (let it = 0; it < 60; it++) {
            const [fr, fi] = residual(wr, wi), step = 1e-6 * wr;
            const [ar, ai] = residual(wr + step, wi);
            const jr = (ar - fr) / step, ji = (ai - fi) / step;
            const norm = jr * jr + ji * ji;
            wr -= (fr * jr + fi * ji) / norm; wi -= (fi * jr - fr * ji) / norm;
        }
        const ratio = wi / sigmaP, shift = 1200 * Math.log2(wr / (2 * Math.PI) / fP);
        // In hearing's units: the decay time's change, and the pitch's
        const decayUnits = benchmarkUnits('decay', ratio, thr), pitchUnits = Math.abs(shift) / thr.pitch.value;
        if (massScale === 1) { worstWeak = Math.max(worstWeak, decayUnits, pitchUnits); }
        lines.push(
            `${label}: exact sigma / eq. 20's ${ratio.toFixed(3)} (${decayUnits.toFixed(2)} decay thresholds), frequency ` +
            `${shift >= 0 ? '+' : ''}${shift.toFixed(2)} cents from the perturbation's (${pitchUnits.toFixed(2)} pitch thresholds)`
        );
    }
    check(
        '9. the coupled string, exact against the joints\' perturbation (Pate eq. 20) - a string on one resonance, weak ' +
        '(Pate\'s 9th fret) to strong coupling',
        worstWeak < 1,
        `${lines.join('; ')} - the perturbation's error at the guitar's coupling (the first two) is inaudible - its decay ` +
        `time's and its pitch's within hearing's thresholds: the exact root's frequency is complex, and a decaying string sees ` +
        `the resonance's admittance a little higher`
    );
}
// 17. The stopped end - the continued string's exact modes against the engine's rate
{
    // (complex numbers as [re, im])
    const add = (one, other) => [one[0] + other[0], one[1] + other[1]], sub = (one, other) => [one[0] - other[0], one[1] - other[1]];
    const mul = (one, other) => [one[0] * other[0] - one[1] * other[1], one[0] * other[1] + one[1] * other[0]];
    const div = (one, other) => {
        const norm = other[0] * other[0] + other[1] * other[1];
        return [(one[0] * other[0] + one[1] * other[1]) / norm, (one[1] * other[0] - one[0] * other[1]) / norm];
    };
    const root = (one) => { const radius = Math.sqrt(Math.hypot(one[0], one[1]));
    const th = Math.atan2(one[1], one[0]) / 2; return [radius * Math.cos(th), radius * Math.sin(th)]; };
    const sin = (one) => [Math.sin(one[0]) * Math.cosh(one[1]), Math.cos(one[0]) * Math.sinh(one[1])];
    const cos = (one) => [Math.cos(one[0]) * Math.cosh(one[1]), -Math.sin(one[0]) * Math.sinh(one[1])];
    // (coth(kappa L) is 1 to the last digit: the evanescent wave from the far end is gone - kappa L is over 100)
    const thr = readThresholds();
    const on = inst.with({'on': ['stoppedEnd'], 'overrides': {'stoppedEndAbsorption': 1}});
    const lines = [];
    let worst = 0, worstUnits = 0;
    for (const [ix, fret] of [[0, 12], [1, 3], [2, 4], [2, 19], [5, 5]]) {
        const {s: str, 'L': length, modes} = noteModes(on, ix, fret);
        const {tension, EI, mu} = str;
        const kOf = (omega) => root(
            div(add([-tension, 0], root(add([tension * tension, 0], mul([4 * EI * mu, 0], mul(omega, omega))))), [2 * EI, 0])
        );
        const residual = (omega) => {
            const waveNumber = kOf(omega);
            const kappa = root(add(mul(waveNumber, waveNumber), [tension / EI, 0]));
            const kL = mul(waveNumber, [length, 0]);
            return sub(mul(waveNumber, cos(kL)), mul(sin(kL), sub(mul(kappa, [2, 0]), mul([0, 1], waveNumber))));
        };
        const ratios = [];
        for (const mode of modes.filter((other) => other.direction === 'z' && [1, 3, 8, 16].includes(other.n) && other.frequency < 9000)) {
            const w0 = Math.sqrt((tension * mode.k ** 2 + EI * mode.k ** 4) / mu);
            let omega = [w0 * (1 + 1 / (2 * Math.sqrt(mode.k ** 2 + tension / EI) * length)), mode.losses.stop];
            for (let it = 0; it < 80; it++) {
                const value = residual(omega), step = [1e-7 * omega[0], 0];
                omega = sub(omega, div(value, div(sub(residual(add(omega, step)), value), step)));
            }
            const ratio = omega[1] / mode.losses.stop;
            worst = Math.max(worst, Math.abs(ratio - 1));
            worstUnits = Math.max(worstUnits, benchmarkUnits('decay', ratio, thr));
            ratios.push(`${mode.frequency.toFixed(0)} Hz ${ratio.toFixed(4)}`);
        }
        lines.push(
            `${['E4', 'B3', 'G3', 'D3', 'A2', 'E2'][ix]} fret ${fret} (kappa L ${(Math.sqrt(tension / EI) * length).toFixed(0)}` +
            `): ${ratios.join(', ')}`
        );
    }
    check('17. the stopped end: the exact decay of a stiff string that continues past its fret, over the engine\'s rate', worst < 0.03,
        `the largest difference ${(100 * worst).toFixed(2)}% (${worstUnits.toFixed(3)} decay thresholds) - the engine's rate is ` +
        `at the pinned mode's wavenumber; ${lines.join('; ')}`);
}
// 10. Cabannes's obstacle
if (options.frets) {
    const ix = 5, str = stringConstants(inst, ix);
    const f0 = Math.sqrt(str.tension / str.mu) / (2 * str.length);
    const fundamental = (resolution) => {
        const sampleRate = SR * resolution;
        const {samples} = render(inst, ix, 0, null, {...bare, 'noStiffness': true, 'angle': -90, 'force': 0.3, 'pluckAt': str.length / 2,
            'pickupAt': 0.01, sampleRate, 'seconds': 0.5, 'obstacles': [{'x': str.length / 2, 'gap': 0}], 'contactStiffness': 1e13,
            'contactExponent': 1.5, 'modeFrequencyMax': 18000 * resolution});
        // The strongest frequency below 2 f0: a Hann-windowed DFT, scanned and refined
        const size = samples.length;
        const magnitude = (frequency) => {
            let re = 0, im = 0;
            for (let tx = 0; tx < size; tx++) {
                const weighted = (0.5 - 0.5 * Math.cos(2 * Math.PI * tx / size)) * samples[tx];
                re += weighted * Math.cos(2 * Math.PI * frequency * tx / sampleRate);
                im += weighted * Math.sin(2 * Math.PI * frequency * tx / sampleRate);
            }
            return Math.hypot(re, im);
        };
        let best = 0, bestMagnitude = 0;
        for (let frequency = 0.3 * f0; frequency < 2 * f0; frequency += 1) {
            const value = magnitude(frequency);
            if (value > bestMagnitude) { bestMagnitude = value; best = frequency; }
        }
        let lo = best - 1, hi = best + 1;
        for (let step = 0; step < 40; step++) {
            const lower = lo + (hi - lo) / 3, upper = hi - (hi - lo) / 3;
            if (magnitude(lower) > magnitude(upper)) { hi = upper; } else { lo = lower; }
        }
        return (lo + hi) / 2 / f0;
    };
    const [r1, r2, r4] = [1, 2, 4].map(fundamental);
    const limit = 2 * r4 - r2;
    const cents = (ratio) => 1200 * Math.log2(ratio / (4 / 3));
    const thr = readThresholds();
    check('10. an ideal string against a rigid point obstacle at its middle (Cabannes) - periodic at 4/3 of its frequency',
        Math.abs(cents(limit)) < 0.5,
        `f / f0 ${r1.toFixed(5)} at 44.1 kHz (modes to 18 kHz), ${r2.toFixed(5)} at 88.2 kHz, ${r4.toFixed(5)} at 176.4 kHz - ` +
        `first order; the limit ${limit.toFixed(5)} (${cents(limit).toFixed(2)} cents from 4/3); at playback's resolution ` +
        `${cents(r1).toFixed(1)} cents (${(Math.abs(cents(r1)) / thr.pitch.value).toFixed(2)} pitch thresholds - an obstacle ` +
        `met at a single point, flush, is the hardest case)`);
}

// 11. Energy through repeated contacts
if (options.frets) {
    const contactOn = inst.with({'on': ['frets']});
    const lines = [];
    let worst = 0;
    for (const [ix, fret, force] of [[5, 0, 6], [3, 5, 6], [0, 0, 3]]) {
        const result = render(contactOn, ix, fret, null, {
            ...bare, 'obstacles': undefined, 'noTension': false, force, 'angle': -60, 'direction': undefined, 'energyEvery': 1,
            'seconds': 2
        });
        const start = 10, e0 = result.energy[start];
        const drift = Math.max(...result.energy.slice(start).map((energy) => Math.abs(energy / e0 - 1)));
        worst = Math.max(worst, drift);
        lines.push(
            `${['E4', 'B3', 'G3', 'D3', 'A2', 'E2'][ix]} fret ${fret}, ${force} N: ` +
            `${result.contacts.reduce((sum, value) => sum + value, 0)} contacts, drift ${drift.toExponential(1)}`
        );
    }
    check(
        '11. energy is conserved through repeated contacts with the frets (the losses off; the string\'s and the contact\'s)',
        worst < 1e-9, lines.join('; ')
    );
}

// 12. The reach
if (options.frets) {
    const contactOn = inst.with({'on': ['frets']});
    const lines = [];
    let same = true;
    for (const [ix, fret, dyn] of [[5, 0, 'ff'], [3, 2, 'ff'], [0, 0, 'ff'], [5, 3, 'mf']]) {
        const gated = render(contactOn, ix, fret, dyn, {'seconds': 1.5});
        const always = render(contactOn, ix, fret, dyn, {'seconds': 1.5, 'contactAlways': true});
        const identical = gated.samples.every((value, tx) => value === always.samples[tx]);
        same &&= identical;
        lines.push(
            `${['E4', 'B3', 'G3', 'D3', 'A2', 'E2'][ix]} fret ${fret} ${dyn}: ` +
            `${gated.contacts.reduce((sum, value) => sum + value, 0)} contacts, identical: ${identical}`
        );
    }
    check('12. the contact solved only where the string can reach gives exactly what it gives solved throughout', same, lines.join('; '));
}
// 18. The frets' friction's energy
if (options.frets) {
    const lines = [];
    let worst = 0, rise = 0, removed = true;
    const account = (label, result) => {
        const start = 10, e0 = result.energy[start];
        for (let tx = start + 1; tx < result.energy.length; tx++) {
            worst = Math.max(worst, Math.abs(result.energy[tx] - e0 - (result.frictionWork[tx] - result.frictionWork[start])) / e0);
            rise = Math.max(rise, (result.frictionWork[tx] - result.frictionWork[tx - 1]) / e0);
        }
        const share = -(result.frictionWork.at(-1) - result.frictionWork[start]) / e0;
        removed &&= share > 0.01;
        lines.push(
            `${label}: ${result.contacts.reduce((sum, value) => sum + value, 0)} contacts, ${(100 * share).toFixed(0)}% of the ` +
            `energy removed`
        );
    };
    // An ideal string over a point obstacle that touches it at rest, plucked at 45 degrees - and the guitar's frets
    const str = stringConstants(inst, 2);
    for (const coefficient of [0.15, 1]) {
        account(`a point obstacle at the middle, the coefficient ` +
            `${coefficient}`, render(inst, 2, 0, null, {...bare, 'noStiffness': true, 'angle': -45,
            'force': 2, 'pluckAt': 0.3 * str.length, 'direction': undefined, 'seconds': 0.2, 'obstacles': [{'x': str.length / 2, 'gap': 0}],
            'contactStiffness': 1e13, 'contactExponent': 1.5, 'frictionCoefficient': coefficient, 'energyEvery': 1}));
    }
    const frictionOn = inst.with({'on': ['frets', 'fretFriction']});
    for (const [ix, fret, force] of [[5, 0, 6], [3, 5, 6], [0, 0, 3]]) {
        account(`${['E4', 'B3', 'G3', 'D3', 'A2', 'E2'][ix]} fret ${fret}` +
            `, ${force} N`, render(frictionOn, ix, fret, null, {...bare, 'obstacles': undefined,
            'noTension': false, force, 'angle': -60, 'direction': undefined, 'energyEvery': 1, 'seconds': 2}));
    }
    check('18. the frets\' friction only removes energy, and what the string loses is the friction\'s work (the losses off)',
        worst < 1e-9 && rise < 1e-12 && removed,
        `the largest difference ${worst.toExponential(1)} of the energy, the work's largest rise ${rise.toExponential(1)} of it ` +
        `(rounding's); ${lines.join('; ')}`);
}
// 13. The tension's modulation's resolution
{
    const thr = readThresholds();
    const times = [0.02, 0.05, 0.1, 0.2, 0.3, 0.5, 0.8, 1.2, 1.6];
    const lines = [];
    let worst = 0;
    // (the plucks the main model plays: regime (a)'s, and its strongest - each note's contact limit, regime (b))
    const plucks = (ix, fret) => [['a', REGIME_A_FORCE], ['b', inst.value('contactLimit')[ix][fret]]];
    for (const [ix, fret] of [[5, 0], [2, 0], [1, 5], [0, 12]]) {
      for (const [regime, force] of plucks(ix, fret)) {
        const opts = {'seconds': 2, 'noNonlinear': true, force};
        const playback = render(inst, ix, fret, null, opts);
        const fine = render(inst, ix, fret, null, {...opts, 'sampleRate': 8 * SR});
        const converged = Float64Array.from({'length': playback.samples.length}, (unused, tx) => fine.samples[8 * tx]);
        const f0 = playback.modes[0].frequency;
        const [played, reference] = [playback.samples, converged].map((samples) => glide(samples, SR, f0, times));
        const trace = Math.max(...times.map((time, tx) =>
            Math.abs(
                1200 * Math.log2((1 + played.relative[tx]) * played.reference / ((1 + reference.relative[tx]) * reference.reference))
            ))) / thr.pitch.value;
        const distance = noteDistance(describe(converged, playback.modes), describe(playback.samples, playback.modes), thr);
        const others = ['glide', 'decay', 'level', 'spectrum', 'onset'];
        const largest = others.reduce((best, key) => (distance[key] > distance[best] ? key : best), others[0]);
        worst = Math.max(worst, trace, distance[largest]);
        lines.push(
            `${['E4', 'B3', 'G3', 'D3', 'A2', 'E2'][ix]} fret ${fret} (${regime}, ${force} N): the glide's trace ` +
            `${trace.toFixed(2)}, its ${largest} ${distance[largest].toFixed(2)}`
        );
      }
    }
    check(
        '13. the tension\'s modulation at playback\'s resolution against its converged render, at the plucks the main model ' +
        'plays (in thresholds)',
        worst < 1, lines.join('; ')
    );
}
// 15. The magnets' pull (the magnet part - experimental): a soft pluck's partials' splits, rendered (each partial's
// frequency with the pull, less without - the motion toward the pole), against the modes' exact linear shifts (an
// eigenproblem - magnet.js); and the energy, with the pull's potential, bounded with the losses off (its force is
// explicit, from the string's present displacement: its energy's measure wavers, and mustn't drift)
if (instrument.has('magnetStrength')) {
    const pulled = inst.with({'on': ['magnet']}), free = inst.with({'off': ['magnet']});
    const soft = {...bare, 'output': 'displacement', 'force': 0.02, 'seconds': 2.2};
    let worst = 0;
    const lines = [];
    for (const [ix, fret] of [[5, 0], [3, 5], [0, 0]]) {
        const predicted = magnetSplit(pulled, ix, fret, [1, 2, 3], {'noShift': true});
        const without = render(free, ix, fret, null, soft).samples, withPull = render(pulled, ix, fret, null, soft).samples;
        for (const partial of predicted) {
            const shift = partialAt(withPull, 1000, partial.frequency + partial.shift, 65536, 8192).frequency -
                partialAt(without, 1000, partial.frequency, 65536, 8192).frequency;
            const error = Math.abs(1200 * Math.log2((partial.frequency + shift) / (partial.frequency + partial.shift)));
            worst = Math.max(worst, error);
            if (partial.n === 1) {
                lines.push(
                    `${['E4', 'B3', 'G3', 'D3', 'A2', 'E2'][ix]} fret ${fret}: ${partial.shift.toFixed(4)} Hz exact, ` +
                    `${shift.toFixed(4)} rendered`
                );
            }
        }
    }
    const energy = render(
        pulled, 5, 0, null,
        {...bare, 'direction': undefined, 'angle': 20, 'noTension': true, 'force': 2, 'energyEvery': 441, 'seconds': 6}
    ).energy.slice(2);
    const wavers = (Math.max(...energy) - Math.min(...energy)) / energy[0];
    const half = energy.length >> 1;
    const mean = (values) => values.reduce((sum, value) => sum + value, 0) / values.length;
    const drift = Math.abs(mean(energy.slice(half)) - mean(energy.slice(0, half))) / energy[0];
    check('15. the magnets\' pull: the rendered splits are the modes\' exact shifts, and the energy (with the pull\'s ' +
        'potential) is bounded', worst < 0.05 && wavers < 1e-3 && drift < 1e-5,
        `largest error ${worst.toFixed(4)} cents (partials 1 - 3, 0.02 N); ${lines.join('; ')}; the energy over 6 s (E2 open, 2 ` +
        `N, both directions, the losses off): wavers ${wavers.toExponential(2)}, its halves' means differ ${drift.toExponential(2)}`);
}
// 14. The main model's boundary: the stored contact limits are the pipeline's (limits.js - from its cache, or computed),
// a note at its limit, with the frets on, reaches no fret (over the limit's rendering, at the gesture's centre), and a
// stronger one is refused with the frets off
if (instrument.has('contactLimit')) {
    const lines = [];
    let pass = JSON.stringify(limitsComputed) === JSON.stringify(instrument.value('contactLimit'));
    lines.push(`the stored limits are limits.js's: ${pass} (if not, run it with --write)`);
    const contactOn = instrument.with({'on': ['frets']});
    const offGesture = {'angle': instrument.value('releaseAngle') + 1};
    for (const [ix, fret] of [[0, 0], [1, 7], [2, 12], [2, 16], [5, 5]]) {
        const limit = instrument.value('contactLimit')[ix][fret];
        const at = renderNote(contactOn, ix, fret, null, {'force': limit, 'seconds': LIMIT_SECONDS});
        const touches = at.contacts.reduce((sum, count) => sum + count, 0);
        let refused = false;
        // (at a gesture that isn't the player's own - at the player's own, the limit is the played one, below)
        try { renderNote(instrument, ix, fret, null, {'force': limit * 1.01, 'seconds': 0.01, ...offGesture}); } catch { refused = true; }
        pass &&= touches === 0 && refused;
        lines.push(
            `${['E4', 'B3', 'G3', 'D3', 'A2', 'E2'][ix]} fret ${fret} at ${limit} N: ${touches} contacts, above it refused: ${refused}`
        );
    }
    // (the played limits - the player's own gesture's: the pipeline's, of the player's gesture; a note at its played limit
    // reaches no fret at that gesture, for as long as the longest note; a stronger one is refused, and so is one above
    // the range's limit at another gesture)
    if (instrument.has('contactLimitPlayed')) {
        const [angle, pluckAt] = instrument.value('contactLimitGesture');
        const samePlayed = JSON.stringify(options.played.limits) === JSON.stringify(instrument.value('contactLimitPlayed')) &&
            angle === instrument.value('releaseAngle') && pluckAt === instrument.value('pluckPosition');
        pass &&= samePlayed;
        lines.push(`the stored played limits are limits.js's, at the player's gesture: ${samePlayed} (if not, run it with --write)`);
        for (const [ix, fret] of [[0, 0], [1, 7], [2, 12], [3, 17], [5, 5]]) {
            const limit = instrument.value('contactLimitPlayed')[ix][fret], range = instrument.value('contactLimit')[ix][fret];
            const touches = renderNote(contactOn, ix, fret, null, {'force': limit, 'seconds': 8}).contacts.reduce(
                (sum, count) => sum + count, 0
            );
            const refuses = (force, opts) => {
                try { renderNote(instrument, ix, fret, null, {force, 'seconds': 0.01, ...opts}); } catch { return true; }
                return false;
            };
            const ok = touches === 0 && limit >= range && !refuses(limit, {}) && refuses(limit * 1.01, {}) &&
                (limit === range || refuses(Math.min(limit, range * 1.01), {'angle': angle + 1}));
            pass &&= ok;
            lines.push(
                `${['E4', 'B3', 'G3', 'D3', 'A2', 'E2'][ix]} fret ${fret} at its played limit, ${limit} N: ${touches} contacts, ` +
                `and its limit holds: ${ok}`
            );
        }
    }
    check(
        '14. the main model\'s boundary: the limits are the pipeline\'s, a note at its limit reaches no fret, and a stronger ' +
        'one is refused',
        pass, lines.join('; ')
    );

    // 16. The make-up gain's rule: below a note's limit the model's level follows its pluck's force (its output in
    // proportion to it - the rule by which a note beyond its limit is plucked at the limit and made louder by the
    // forces' ratio) - each string at frets 0, 5, and 12: the level at its limit less the level at half of it, against
    // 20 log10(2), in level thresholds
    const thr = readThresholds();
    const half = 20 * Math.log10(2);
    let worstGain = {'units': 0};
    for (let ix = 0; ix < 6; ix++) {
        for (const fret of [0, 5, 12]) {
            const limit = instrument.value('contactLimit')[ix][fret];
            const level = (force) => {
                const note = renderNote(instrument, ix, fret, null, {force, 'seconds': 1});
                return describe(note.samples, note.modes).level;
            };
            const units = Math.abs(level(limit) - level(limit / 2) - half) / thr.level.value;
            if (units >= worstGain.units) {
                worstGain = {units, 'note': `${['E4', 'B3', 'G3', 'D3', 'A2', 'E2'][ix]} fret ${fret} (${limit} N)`};
            }
        }
    }
    check('16. the make-up gain\'s rule: below a note\'s limit its level follows its force (each string at frets 0, 5, 12 - its ' +
        'limit against half of it)', worstGain.units < 1,
        `the worst ${worstGain.units.toFixed(2)} thresholds (${worstGain.note}) - the level's change from half the limit to the ` +
        `limit, against ${half.toFixed(2)} dB`);
}
return results;
}
