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
// 8. The energy audit - each loss mechanism's share of the energy that a note loses, per string
//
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
// usage: node exact.mjs  -> its report (or exactCases(inst) from the workbench)

import {circuitAnalog, circuitDigital, circuitResponse, modelSampleRate as SR, noteModes, renderNote, stringConstants} from '../../lib/instruments/stringModel.js';
import {instrumentPath, readInstrument} from './instrument.mjs';
import {benchmarkUnits, noteDistance, readThresholds} from './audibility.mjs';
import {LIMIT_SECONDS, contactLimits, playedLimits} from './limits.mjs';
import {REGIME_A_FORCE} from './worker.mjs';
import {glide} from './strike.mjs';
import {describe} from './describe.mjs';
import {magnetSplit} from './magnet.mjs';
import {dB} from '../dsp.mjs';

// options.frets: the frets part's own cases too (10 - 12, and 18 - an experimental part's: the workbench's --frets)
export function exactCases(instrument, log = () => {}, limitsComputed = null, options = {}) {
// The pickup's sensitivity to the string is a gain of the string's and its height's (its law is the unit tests') - the
// cases compare the output with the string's motion at the pickup
const inst = instrument.with({'off': ['pickupSensitivity', 'plectrum']});
// (the cases are experiments of the engine's: a pluck beyond a note's contact limit is rendered, not refused)
const render = (variant, ix, fret, dynamic, options) => renderNote(variant, ix, fret, dynamic, {'refuse': false, ...options});
const partValue = (name) => inst.value(name);
const results = [];
function check(name, pass, detail) {
    results.push({name, pass, detail});
    log(`${pass ? 'PASS' : 'FAIL'}  ${name}\n      ${detail}`);
}

// A partial's precise frequency and amplitude: the Hann-windowed correlation at two times, the phase's advance
function partialAt(samples, start, frequency, size = 32768, gap = 4096) {
    const at = (offset, f) => {
        let re = 0, im = 0, wsum = 0;
        for (let i = 0; i < size; i++) {
            const w = 0.5 - 0.5 * Math.cos(2 * Math.PI * i / size);
            const x = samples[start + offset + i] * w;
            const ph = 2 * Math.PI * f * (start + offset + i) / SR;
            re += x * Math.cos(ph); im -= x * Math.sin(ph);
            wsum += w;
        }
        return [Math.atan2(im, re), 2 * Math.hypot(re, im) / wsum];
    };
    const [p1] = at(0, frequency), [p2] = at(gap, frequency);
    let dp = p2 - p1;
    dp -= 2 * Math.PI * Math.round(dp / (2 * Math.PI));
    const f = frequency - dp / (2 * Math.PI * gap / SR);
    return {'frequency': f, 'amplitude': at(0, f)[1]};
}

const bare = {'noLoss': true, 'noShift': true, 'noTension': true, 'noNonlinear': true, 'noAperture': true, 'noCircuit': true,
    'angle': 90, 'direction': 'z', 'releaseTime': 0, 'seconds': 1.6, 'obstacles': []};

// 1. The ideal string
{
    let worstF = 0, worstL = 0;
    for (const [ix, fret] of [[5, 0], [2, 7], [0, 12]]) {
        const s = stringConstants(inst, ix);
        const L = s.length * 2 ** (-fret / 12);
        const c = Math.sqrt(s.tension / s.mu);
        const xp = partValue('pluckPosition'), xpu = partValue('pickupPosition')[ix];
        const F = partValue('pluckForce').mf;
        const tau = Math.round(partValue('releaseTime') * SR) / SR;
        const {samples} = render(inst, ix, fret, 'mf', {...bare, 'noStiffness': true, 'releaseTime': tau});
        const expectedOf = (n) => {
            const f = n * c / (2 * L);
            const k = n * Math.PI / L, w = 2 * Math.PI * f;
            // The raised-cosine release's transfer: pi^2 cos(w tau / 2) / (pi^2 - (w tau)^2)
            const release = Math.abs(Math.PI ** 2 * Math.cos(w * tau / 2) / (Math.PI ** 2 - (w * tau) ** 2));
            return {f, 'expected': Math.abs(partValue('pickupTransfer') * w * (F * Math.sin(k * xp) / (s.mu * L / 2 * w * w)) * Math.sin(k * xpu) * release)};
        };
        const strongest = Math.max(...Array.from({'length': 20}, (_, n) => expectedOf(n + 1).expected));
        for (const n of [1, 2, 3, 5, 8, 13]) {
            const {f, expected} = expectedOf(n);
            // A partial 30 dB below the note's strongest (the release's and the pickup's place's) is measured through its
            // neighbours' leakage - left out
            if (expected < strongest * 10 ** (-30 / 20)) { continue; }
            const p = partialAt(samples, 2000, f);
            worstF = Math.max(worstF, Math.abs(p.frequency / f - 1));
            worstL = Math.max(worstL, Math.abs(dB(p.amplitude / expected)));
        }
    }
    check('1. ideal string: f_n = n c / 2L, levels = the static deflection, released over the release time (raised cosine), at the pickup', worstF < 1e-6 && worstL < 0.05,
        `largest frequency error ${(worstF * 1e6).toFixed(3)} ppm, largest level error ${worstL.toFixed(4)} dB (E2 open, G3 7th fret, E4 12th fret; partials 1-13 within 30 dB of the strongest)`);
}

// 2. The stiff string
{
    let worst = 0;
    for (const ix of [0, 2, 5]) {
        const s = stringConstants(inst, ix);
        const f0 = Math.sqrt(s.tension / s.mu) / (2 * s.length);
        const {samples} = render(inst, ix, 0, 'mf', bare);
        for (const n of [1, 4, 10, 20, 30]) {
            const f = n * f0 * Math.sqrt(1 + s.B * n * n);
            if (f > 15000) { continue; }
            const p = partialAt(samples, 2000, f);
            if (p.amplitude < 1e-7) { continue; }
            worst = Math.max(worst, Math.abs(1200 * Math.log2(p.frequency / f)));
        }
    }
    check('2. stiff string: f_n = n f0 sqrt(1 + B n^2), B = pi^2 EI / (T L^2)', worst < 0.01,
        `largest error ${worst.toFixed(5)} cents (E4, G3, E2 open; partials 1-30)`);
}

// 3. Energy conserved with the losses off
{
    const linear = render(inst, 5, 0, 'mf', {...bare, 'noTension': true, 'energyEvery': 441, 'seconds': 3, 'direction': undefined, 'angle': 20});
    const tens = render(inst, 5, 0, 'mf', {...bare, 'noTension': false, 'energyEvery': 441, 'seconds': 3, 'direction': undefined, 'angle': 20});
    const drift = (e) => {
        const after = e.slice(2);
        const lo = Math.min(...after), hi = Math.max(...after);
        return (hi - lo) / after[0];
    };
    const dl = drift(linear.energy), dt = drift(tens.energy);
    check('3. energy conserved with the losses off (E2 open, mf, both directions)', dl < 1e-9 && dt < 1e-3,
        `linear: relative change over 3 s ${dl.toExponential(2)}; with the tension's modulation (its stretch energy included): ${dt.toExponential(2)}`);
}

// 4. A known loss gives its known decay - as the workbench's description reads it (describe.mjs)
{
    const lines = [];
    let worst = 0;
    for (const [lossOnly, ix] of [['bridge', 5], ['bridge', 2], ['air', 0], ['air', 5]]) {
        const opts = {...bare, 'noLoss': false, lossOnly, 'seconds': 5};
        const {samples, modes} = render(inst, ix, 0, 'mf', opts);
        const description = describe(samples, modes);
        const ratios = [];
        for (const p of description.partials.slice(0, 20)) {
            const mode = modes.find((m) => m.n === p.n && m.direction === 'z');
            const expected = -mode.sigma * 20 / Math.LN10;
            if (expected > -0.05 || p.levels[1] < Math.max(...description.partials.map((q) => q.levels[1])) - 60) { continue; }
            ratios.push(p.decay1 / expected);
        }
        ratios.sort((a, b) => a - b);
        const med = ratios[ratios.length >> 1];
        worst = Math.max(worst, Math.abs(med - 1));
        lines.push(`${lossOnly} alone, ${['E4', 'B3', 'G3', 'D3', 'A2', 'E2'][ix]}: measured fade / known fade, median ${med.toFixed(4)} (${ratios[0].toFixed(3)} to ${ratios[ratios.length - 1].toFixed(3)}, ${ratios.length} partials)`);
    }
    check('4. a known loss gives its known decay (read by the workbench\'s description)', worst < 0.02, lines.join('; '));
}

// 5. The circuit
{
    const analog = circuitAnalog(inst);
    const digital = circuitDigital(analog);
    const respDigital = (f) => {
        const w = 2 * Math.PI * f / SR;
        const [b0, b1, b2, a1, a2] = digital;
        const zr = Math.cos(w), zi = -Math.sin(w), z2r = Math.cos(2 * w), z2i = -Math.sin(2 * w);
        const nr = b0 + b1 * zr + b2 * z2r, ni = b1 * zi + b2 * z2i;
        const dr = 1 + a1 * zr + a2 * z2r, di = a1 * zi + a2 * z2i;
        return Math.hypot(nr, ni) / Math.hypot(dr, di);
    };
    // The impedances directly: Zs = R + (sL || Rq), Zp = (1 / sC) || Rl, H = Zp / (Zs + Zp)
    const pu = {'R': partValue('pickupR'), 'L': partValue('pickupL'), 'Rq': partValue('pickupRq'), 'C': partValue('pickupC')};
    const Rl = 1 / (1 / partValue('volumePot') + 1 / partValue('inputR'));
    const C = pu.C + partValue('cable') + partValue('inputC');
    const direct = (f) => {
        const w = 2 * Math.PI * f;
        const cdiv = (ar, ai, br, bi) => { const d = br * br + bi * bi; return [(ar * br + ai * bi) / d, (ai * br - ar * bi) / d]; };
        // sL || Rq = (sL Rq) / (sL + Rq)
        const [pr, pi] = cdiv(0, w * pu.L * pu.Rq, pu.Rq, w * pu.L);
        const zs = [pu.R + pr, pi];
        // Zp = Rl / (1 + s Rl C)
        const zp = cdiv(Rl, 0, 1, w * Rl * C);
        const [hr, hi] = cdiv(zp[0], zp[1], zs[0] + zp[0], zs[1] + zp[1]);
        return Math.hypot(hr, hi);
    };
    let worstAlg = 0, worstDig = 0;
    const lines = [];
    for (const f of [50, 200, 1000, 2000, 3000, 4000, 5000, 7000, 10000, 15000]) {
        const [re, im] = circuitResponse(analog, f);
        const a = Math.hypot(re, im);
        worstAlg = Math.max(worstAlg, Math.abs(dB(a / direct(f))));
        if (f <= 10000) { worstDig = Math.max(worstDig, Math.abs(dB(respDigital(f) / a))); }
        lines.push(`${f} Hz ${dB(a / Math.hypot(...circuitResponse(analog, 50))).toFixed(2)}`);
    }
    // The rendered note's partials through the circuit, against the same note without it: H(f) / H(0)
    const opts = {...bare, 'noLoss': true, 'noShift': true, 'seconds': 1.6};
    const withC = render(inst, 5, 0, 'mf', {...opts, 'noCircuit': false}).samples;
    const without = render(inst, 5, 0, 'mf', {...opts, 'noCircuit': true}).samples;
    const s5 = stringConstants(inst, 5);
    let worstModal = 0;
    for (const n of [1, 6, 12, 24, 36, 48, 60, 90, 120]) {
        const f = n * s5.f0 * Math.sqrt(1 + s5.B * n * n);
        const a = partialAt(withC, 2000, f), b = partialAt(without, 2000, f);
        if (b.amplitude < 1e-6) { continue; }
        const [re, im] = circuitResponse(analog, f);
        const h = Math.hypot(re, im) / Math.hypot(...circuitResponse(analog, 0));
        worstModal = Math.max(worstModal, Math.abs(dB(a.amplitude / b.amplitude / h)));
    }
    check('5. the circuit: its algebra against its impedances; the rendered partials\' gains against H(f) (the modes\' exact gains)',
        worstAlg < 1e-9 && worstModal < 0.05,
        `algebra: largest difference ${worstAlg.toExponential(1)} dB; rendered partials (E2, to 10 kHz): largest ${worstModal.toFixed(4)} dB; the digital filter (used only on the pickup's nonlinear excess): largest ${worstDig.toFixed(2)} dB to 10 kHz; the loaded response re 50 Hz: ${lines.join(', ')}; resonance ${analog.resonance.toFixed(0)} Hz`);
}

// 6. Reciprocity
{
    let worst = 0;
    for (const [ix, fret, a, b] of [[5, 0, 0.09, 0.049], [2, 5, 0.12, 0.045], [0, 12, 0.06, 0.038]]) {
        const opts = {...bare, 'noLoss': false, 'noShift': false, 'releaseTime': partValue('releaseTime'), 'seconds': 1};
        const one = render(inst, ix, fret, 'mf', {...opts, 'pluckAt': a, 'pickupAt': b}).samples;
        const two = render(inst, ix, fret, 'mf', {...opts, 'pluckAt': b, 'pickupAt': a}).samples;
        let peak = 0, diff = 0;
        for (let i = 0; i < one.length; i++) { peak = Math.max(peak, Math.abs(one[i])); diff = Math.max(diff, Math.abs(one[i] - two[i])); }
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
        const s = stringConstants(inst, ix), L = s.length * 2 ** (-fret / 12), x = partValue('pluckPosition');
        const g = 1 / x + 1 / (L - x);
        // Solve F = (T0 + EA a^2 g / (2L)) a g for a (bisection)
        let lo = 0, hi = force / (s.tension * g);
        for (let i = 0; i < 200; i++) {
            const a = 0.5 * (lo + hi);
            if ((s.tension + s.EA * a * a * g / (2 * L)) * a * g > force) { hi = a; } else { lo = a; }
        }
        const r = render(inst, ix, fret, 'mf', {...bare, 'noStiffness': true, 'noTension': false, force, 'seconds': 0.01});
        const dTexact = s.EA * lo * lo * g / (2 * L);
        const err = Math.max(Math.abs(r.static.deflection / lo - 1), Math.abs(r.static.tension / dTexact - 1));
        worst = Math.max(worst, err);
        lines.push(`${['E4', 'B3', 'G3', 'D3', 'A2', 'E2'][ix]} fret ${fret} ${force} N: ${(lo * 1e3).toFixed(3)} mm / ${(r.static.deflection * 1e3).toFixed(3)} mm, +${dTexact.toFixed(2)} N / +${r.static.tension.toFixed(2)} N (linear ${(force / (s.tension * g) * 1e3).toFixed(2)} mm)`);
    }
    check('7. the stretched string\'s statics: a point force\'s deflection and the tension it adds (exact / engine; the modes\' truncation at 18 kHz)', worst < 0.02,
        `largest relative error ${worst.toExponential(2)}; ${lines.join('; ')}`);
}

// 8. The energy audit
{
    const names = ['E4', 'B3', 'G3', 'D3', 'A2', 'E2'];
    log('\n8. The energy audit: each mechanism\'s share of the energy a note loses (open strings, mf, the centre guitar)');
    log('   string   | whole note: air  internal  bridge  neck  stopped end | fundamental: air  internal  bridge  neck  stopped end | air\'s share, partials 2-5');
    for (const fret of [0, 5]) {
        for (let ix = 0; ix < 6; ix++) {
            const {s, L, modes} = noteModes(inst, ix, fret);
            const xp = partValue('pluckPosition'), F = partValue('pluckForce').mf, angle = partValue('releaseAngle') * Math.PI / 180;
            const sums = {'air': 0, 'internal': 0, 'bridge': 0, 'neck': 0, 'stop': 0}, fund = {...sums}, low = {...sums};
            for (const m of modes) {
                const part = m.direction === 'z' ? Math.sin(angle) : Math.cos(angle);
                const stat = F * part * Math.sin(m.k * xp) / (s.mu * L / 2 * m.omega ** 2);
                const energy = 0.5 * s.mu * L / 2 * m.omega ** 2 * stat ** 2;
                for (const name of Object.keys(sums)) {
                    const share = energy * m.losses[name] / m.sigma;
                    sums[name] += share;
                    if (m.n === 1) { fund[name] += share; }
                    if (m.n >= 2 && m.n <= 5) { low[name] += share; }
                }
            }
            const pct = (o) => {
                const total = Object.values(o).reduce((a, b) => a + b, 0);
                return Object.keys(o).map((k) => `${(100 * o[k] / total).toFixed(0).padStart(3)}%`).join(' ');
            };
            const lowTotal = Object.values(low).reduce((a, b) => a + b, 0);
            log(`   ${names[ix]} fret ${fret} |   ${pct(sums)} |   ${pct(fund)} |   ${(100 * low.air / lowTotal).toFixed(0)}%`);
        }
    }
}
// 9. The coupled string - exact against the perturbation
{
    const lines = [];
    let worstWeak = 0;
    const thr = readThresholds();
    // A support with one resonance: Y(w) = i w / (K - M w^2 + i w C) - its peak conductance 1 / C at w0 = sqrt(K / M)
    // Pate's G3 at its 9th fret on its neck's mode (about 333 Hz, 2% damping, peak 0.018 s/kg), then that mode's mass
    // divided down, toward strong coupling
    const T = 69.43, mu = 1.143e-3, L = 0.629 * 2 ** (-9 / 12), c = Math.sqrt(T / mu), Zc = Math.sqrt(T * mu);
    const f1 = c / (2 * L);
    for (const [label, detune, massScale] of [['on the resonance', 0, 1], ['10 Hz off', 10, 1], ['on, mass / 3', 0, 1 / 3], ['on, mass / 10', 0, 0.1]]) {
        const w0 = 2 * Math.PI * (f1 + detune), xi = 0.02;
        const M = massScale / (2 * xi * w0 * 0.018), K = M * w0 * w0, C = 2 * xi * w0 * M;
        const Y = (wr, wi) => {
            // i w / (K - M w^2 + i w C), w complex
            const w2r = wr * wr - wi * wi, w2i = 2 * wr * wi;
            const dr = K - M * w2r - C * wi, di = -M * w2i + C * wr;
            const nr = -wi, ni = wr;
            const d = dr * dr + di * di;
            return [(nr * dr + ni * di) / d, (ni * dr - nr * di) / d];
        };
        // The perturbation: sigma = T Re Y(w1) / L; df/f = Zc Im Y / pi
        const [g, b] = Y(2 * Math.PI * f1, 0);
        const sigmaP = T * g / L, fP = f1 * (1 + Zc * b / Math.PI);
        // Exact: solve tan(w L / c) = i Zc Y(w) near the string's first mode (Newton, complex; w = wr + i wi, e^{i w t})
        const F = (wr, wi) => {
            const xr = wr * L / c, xi2 = wi * L / c;
            // tan(x) for complex x
            const den = Math.cos(2 * xr) + Math.cosh(2 * xi2);
            const tr = Math.sin(2 * xr) / den, ti = Math.sinh(2 * xi2) / den;
            const [yr, yi] = Y(wr, wi);
            return [tr - (-Zc * yi), ti - Zc * yr];
        };
        let wr = 2 * Math.PI * fP, wi = sigmaP;
        for (let it = 0; it < 60; it++) {
            const [fr, fi] = F(wr, wi), h = 1e-6 * wr;
            const [ar, ai] = F(wr + h, wi);
            const jr = (ar - fr) / h, ji = (ai - fi) / h;
            const d = jr * jr + ji * ji;
            wr -= (fr * jr + fi * ji) / d; wi -= (fi * jr - fr * ji) / d;
        }
        const ratio = wi / sigmaP, shift = 1200 * Math.log2(wr / (2 * Math.PI) / fP);
        // In hearing's units: the decay time's change, and the pitch's
        const decayUnits = benchmarkUnits('decay', ratio, thr), pitchUnits = Math.abs(shift) / thr.pitch.value;
        if (massScale === 1) { worstWeak = Math.max(worstWeak, decayUnits, pitchUnits); }
        lines.push(`${label}: exact sigma / eq. 20's ${ratio.toFixed(3)} (${decayUnits.toFixed(2)} decay thresholds), frequency ${shift >= 0 ? '+' : ''}${shift.toFixed(2)} cents from the perturbation's (${pitchUnits.toFixed(2)} pitch thresholds)`);
    }
    check('9. the coupled string, exact against the joints\' perturbation (Pate eq. 20) - a string on one resonance, weak (Pate\'s 9th fret) to strong coupling', worstWeak < 1, `${lines.join('; ')} - the perturbation's error at the guitar's coupling (the first two) is inaudible - its decay time's and its pitch's within hearing's thresholds: the exact root's frequency is complex, and a decaying string sees the resonance's admittance a little higher`);
}
// 17. The stopped end - the continued string's exact modes against the engine's rate
{
    // (complex numbers as [re, im])
    const add = (a, b) => [a[0] + b[0], a[1] + b[1]], sub = (a, b) => [a[0] - b[0], a[1] - b[1]];
    const mul = (a, b) => [a[0] * b[0] - a[1] * b[1], a[0] * b[1] + a[1] * b[0]];
    const div = (a, b) => { const d = b[0] * b[0] + b[1] * b[1]; return [(a[0] * b[0] + a[1] * b[1]) / d, (a[1] * b[0] - a[0] * b[1]) / d]; };
    const root = (a) => { const r = Math.sqrt(Math.hypot(a[0], a[1])), th = Math.atan2(a[1], a[0]) / 2; return [r * Math.cos(th), r * Math.sin(th)]; };
    const sin = (a) => [Math.sin(a[0]) * Math.cosh(a[1]), Math.cos(a[0]) * Math.sinh(a[1])];
    const cos = (a) => [Math.cos(a[0]) * Math.cosh(a[1]), -Math.sin(a[0]) * Math.sinh(a[1])];
    // (coth(kappa L) is 1 to the last digit: the evanescent wave from the far end is gone - kappa L is over 100)
    const thr = readThresholds();
    const on = inst.with({'on': ['stoppedEnd'], 'overrides': {'stoppedEndAbsorption': 1}});
    const lines = [];
    let worst = 0, worstUnits = 0;
    for (const [ix, fret] of [[0, 12], [1, 3], [2, 4], [2, 19], [5, 5]]) {
        const {s: str, L, modes} = noteModes(on, ix, fret);
        const {tension: T, EI, mu} = str;
        const kOf = (w) => root(div(add([-T, 0], root(add([T * T, 0], mul([4 * EI * mu, 0], mul(w, w))))), [2 * EI, 0]));
        const F = (w) => {
            const k = kOf(w), kappa = root(add(mul(k, k), [T / EI, 0])), kL = mul(k, [L, 0]);
            return sub(mul(k, cos(kL)), mul(sin(kL), sub(mul(kappa, [2, 0]), mul([0, 1], k))));
        };
        const ratios = [];
        for (const mode of modes.filter((m) => m.direction === 'z' && [1, 3, 8, 16].includes(m.n) && m.frequency < 9000)) {
            const w0 = Math.sqrt((T * mode.k ** 2 + EI * mode.k ** 4) / mu);
            let w = [w0 * (1 + 1 / (2 * Math.sqrt(mode.k ** 2 + T / EI) * L)), mode.losses.stop];
            for (let it = 0; it < 80; it++) {
                const f = F(w), h = [1e-7 * w[0], 0];
                w = sub(w, div(f, div(sub(F(add(w, h)), f), h)));
            }
            const ratio = w[1] / mode.losses.stop;
            worst = Math.max(worst, Math.abs(ratio - 1));
            worstUnits = Math.max(worstUnits, benchmarkUnits('decay', ratio, thr));
            ratios.push(`${mode.frequency.toFixed(0)} Hz ${ratio.toFixed(4)}`);
        }
        lines.push(`${['E4', 'B3', 'G3', 'D3', 'A2', 'E2'][ix]} fret ${fret} (kappa L ${(Math.sqrt(T / EI) * L).toFixed(0)}): ${ratios.join(', ')}`);
    }
    check('17. the stopped end: the exact decay of a stiff string that continues past its fret, over the engine\'s rate', worst < 0.03,
        `the largest difference ${(100 * worst).toFixed(2)}% (${worstUnits.toFixed(3)} decay thresholds) - the engine's rate is at the pinned mode's wavenumber; ${lines.join('; ')}`);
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
            for (let i = 0; i < size; i++) {
                const w = (0.5 - 0.5 * Math.cos(2 * Math.PI * i / size)) * samples[i];
                re += w * Math.cos(2 * Math.PI * frequency * i / sampleRate);
                im += w * Math.sin(2 * Math.PI * frequency * i / sampleRate);
            }
            return Math.hypot(re, im);
        };
        let best = 0, bestMagnitude = 0;
        for (let frequency = 0.3 * f0; frequency < 2 * f0; frequency += 1) {
            const value = magnitude(frequency);
            if (value > bestMagnitude) { bestMagnitude = value; best = frequency; }
        }
        let lo = best - 1, hi = best + 1;
        for (let k = 0; k < 40; k++) {
            const a = lo + (hi - lo) / 3, c = hi - (hi - lo) / 3;
            if (magnitude(a) > magnitude(c)) { hi = c; } else { lo = a; }
        }
        return (lo + hi) / 2 / f0;
    };
    const [r1, r2, r4] = [1, 2, 4].map(fundamental);
    const limit = 2 * r4 - r2;
    const cents = (ratio) => 1200 * Math.log2(ratio / (4 / 3));
    const thr = readThresholds();
    check('10. an ideal string against a rigid point obstacle at its middle (Cabannes) - periodic at 4/3 of its frequency',
        Math.abs(cents(limit)) < 0.5,
        `f / f0 ${r1.toFixed(5)} at 44.1 kHz (modes to 18 kHz), ${r2.toFixed(5)} at 88.2 kHz, ${r4.toFixed(5)} at 176.4 kHz - first order; the limit ${limit.toFixed(5)} (${cents(limit).toFixed(2)} cents from 4/3); at playback's resolution ${cents(r1) >= 0 ? '+' : ''}${cents(r1).toFixed(1)} cents (${(Math.abs(cents(r1)) / thr.pitch.value).toFixed(2)} pitch thresholds - an obstacle met at a single point, flush, is the hardest case)`);
}

// 11. Energy through repeated contacts
if (options.frets) {
    const contactOn = inst.with({'on': ['frets']});
    const lines = [];
    let worst = 0;
    for (const [ix, fret, force] of [[5, 0, 6], [3, 5, 6], [0, 0, 3]]) {
        const r = render(contactOn, ix, fret, null, {...bare, 'obstacles': undefined, 'noTension': false, force, 'angle': -60, 'direction': undefined,
            'energyEvery': 1, 'seconds': 2});
        const start = 10, e0 = r.energy[start];
        const drift = Math.max(...r.energy.slice(start).map((e) => Math.abs(e / e0 - 1)));
        worst = Math.max(worst, drift);
        lines.push(`${['E4', 'B3', 'G3', 'D3', 'A2', 'E2'][ix]} fret ${fret}, ${force} N: ${r.contacts.reduce((a, b) => a + b, 0)} contacts, drift ${drift.toExponential(1)}`);
    }
    check('11. energy is conserved through repeated contacts with the frets (the losses off; the string\'s and the contact\'s)', worst < 1e-9, lines.join('; '));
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
        same = same && identical;
        lines.push(`${['E4', 'B3', 'G3', 'D3', 'A2', 'E2'][ix]} fret ${fret} ${dyn}: ${gated.contacts.reduce((a, b) => a + b, 0)} contacts, ${identical ? 'identical' : 'different'}`);
    }
    check('12. the contact solved only where the string can reach gives exactly what it gives solved throughout', same, lines.join('; '));
}
// 18. The frets' friction's energy
if (options.frets) {
    const lines = [];
    let worst = 0, rise = 0, removed = true;
    const account = (label, r) => {
        const start = 10, e0 = r.energy[start];
        for (let tx = start + 1; tx < r.energy.length; tx++) {
            worst = Math.max(worst, Math.abs(r.energy[tx] - e0 - (r.frictionWork[tx] - r.frictionWork[start])) / e0);
            rise = Math.max(rise, (r.frictionWork[tx] - r.frictionWork[tx - 1]) / e0);
        }
        const share = -(r.frictionWork.at(-1) - r.frictionWork[start]) / e0;
        removed = removed && share > 0.01;
        lines.push(`${label}: ${r.contacts.reduce((a, b) => a + b, 0)} contacts, ${(100 * share).toFixed(0)}% of the energy removed`);
    };
    // An ideal string over a point obstacle that touches it at rest, plucked at 45 degrees - and the guitar's frets
    const str = stringConstants(inst, 2);
    for (const coefficient of [0.15, 1]) {
        account(`a point obstacle at the middle, the coefficient ${coefficient}`, render(inst, 2, 0, null, {...bare, 'noStiffness': true, 'angle': -45,
            'force': 2, 'pluckAt': 0.3 * str.length, 'direction': undefined, 'seconds': 0.2, 'obstacles': [{'x': str.length / 2, 'gap': 0}],
            'contactStiffness': 1e13, 'contactExponent': 1.5, 'frictionCoefficient': coefficient, 'energyEvery': 1}));
    }
    const frictionOn = inst.with({'on': ['frets', 'fretFriction']});
    for (const [ix, fret, force] of [[5, 0, 6], [3, 5, 6], [0, 0, 3]]) {
        account(`${['E4', 'B3', 'G3', 'D3', 'A2', 'E2'][ix]} fret ${fret}, ${force} N`, render(frictionOn, ix, fret, null, {...bare, 'obstacles': undefined,
            'noTension': false, force, 'angle': -60, 'direction': undefined, 'energyEvery': 1, 'seconds': 2}));
    }
    check('18. the frets\' friction only removes energy, and what the string loses is the friction\'s work (the losses off)',
        worst < 1e-9 && rise < 1e-12 && removed,
        `the largest difference ${worst.toExponential(1)} of the energy, the work's largest rise ${rise.toExponential(1)} of it (rounding's); ${lines.join('; ')}`);
}
// 13. The tension's modulation's resolution
{
    const thr = readThresholds();
    const times = [0.02, 0.05, 0.1, 0.2, 0.3, 0.5, 0.8, 1.2, 1.6];
    const lines = [];
    let worst = 0;
    // (the plucks the main model plays: regime (a)'s, and its strongest - each note's contact limit, regime (b))
    const plucks = (ix, fret) => [['a', REGIME_A_FORCE], ['b', inst.has('contactLimit') ? inst.value('contactLimit')[ix][fret] : 7.5]];
    for (const [ix, fret] of [[5, 0], [2, 0], [1, 5], [0, 12]]) {
      for (const [regime, force] of plucks(ix, fret)) {
        const opts = {'seconds': 2, 'noNonlinear': true, force};
        const playback = render(inst, ix, fret, null, opts);
        const fine = render(inst, ix, fret, null, {...opts, 'sampleRate': 8 * SR});
        const converged = Float64Array.from({'length': playback.samples.length}, (_, tx) => fine.samples[8 * tx]);
        const f0 = playback.modes[0].frequency;
        const [a, b] = [playback.samples, converged].map((u) => glide(u, SR, f0, times));
        const trace = Math.max(...times.map((time, tx) =>
            Math.abs(1200 * Math.log2((1 + a.relative[tx]) * a.reference / ((1 + b.relative[tx]) * b.reference))))) / thr.pitch.value;
        const d = noteDistance(describe(converged, playback.modes), describe(playback.samples, playback.modes), thr);
        const others = ['glide', 'decay', 'level', 'spectrum', 'onset'];
        const largest = others.reduce((best, key) => (d[key] > d[best] ? key : best), others[0]);
        worst = Math.max(worst, trace, d[largest]);
        lines.push(`${['E4', 'B3', 'G3', 'D3', 'A2', 'E2'][ix]} fret ${fret} (${regime}, ${force} N): the glide's trace ${trace.toFixed(2)}, its ${largest} ${d[largest].toFixed(2)}`);
      }
    }
    check('13. the tension\'s modulation at playback\'s resolution against its converged render, at the plucks the main model plays (in thresholds)', worst < 1, lines.join('; '));
}
// 15. The magnets' pull (the magnet part - experimental): a soft pluck's partials' splits, rendered (each partial's
// frequency with the pull, less without - the motion toward the pole), against the modes' exact linear shifts (an
// eigenproblem - magnet.mjs); and the energy, with the pull's potential, bounded with the losses off (its force is
// explicit, from the string's present displacement: its energy's measure wavers, and mustn't drift)
if (instrument.has('magnetStrength')) {
    const pulled = inst.with({'on': ['magnet']}), free = inst.with({'off': ['magnet']});
    const soft = {...bare, 'output': 'displacement', 'force': 0.02, 'seconds': 2.2};
    let worst = 0;
    const lines = [];
    for (const [ix, fret] of [[5, 0], [3, 5], [0, 0]]) {
        const predicted = magnetSplit(pulled, ix, fret, [1, 2, 3], {'noShift': true});
        const without = render(free, ix, fret, null, soft).samples, withPull = render(pulled, ix, fret, null, soft).samples;
        for (const p of predicted) {
            const shift = partialAt(withPull, 1000, p.frequency + p.shift, 65536, 8192).frequency - partialAt(without, 1000, p.frequency, 65536, 8192).frequency;
            const error = Math.abs(1200 * Math.log2((p.frequency + shift) / (p.frequency + p.shift)));
            worst = Math.max(worst, error);
            if (p.n === 1) { lines.push(`${['E4', 'B3', 'G3', 'D3', 'A2', 'E2'][ix]} fret ${fret}: ${p.shift.toFixed(4)} Hz exact, ${shift.toFixed(4)} rendered`); }
        }
    }
    const energy = render(pulled, 5, 0, null, {...bare, 'direction': undefined, 'angle': 20, 'noTension': true, 'force': 2, 'energyEvery': 441, 'seconds': 6}).energy.slice(2);
    const wavers = (Math.max(...energy) - Math.min(...energy)) / energy[0];
    const half = energy.length >> 1;
    const mean = (values) => values.reduce((sum, value) => sum + value, 0) / values.length;
    const drift = Math.abs(mean(energy.slice(half)) - mean(energy.slice(0, half))) / energy[0];
    check('15. the magnets\' pull: the rendered splits are the modes\' exact shifts, and the energy (with the pull\'s potential) is bounded', worst < 0.05 && wavers < 1e-3 && drift < 1e-5,
        `largest error ${worst.toFixed(4)} cents (partials 1 - 3, 0.02 N); ${lines.join('; ')}; the energy over 6 s (E2 open, 2 N, both directions, the losses off): wavers ${wavers.toExponential(2)}, its halves' means differ ${drift.toExponential(2)}`);
}
// 14. The main model's boundary: the stored contact limits are the pipeline's (limits.mjs - from its cache, or computed),
// a note at its limit, with the frets on, reaches no fret (over the limit's rendering, at the gesture's centre), and a
// stronger one is refused with the frets off
if (instrument.has('contactLimit')) {
    const lines = [];
    let pass = JSON.stringify(limitsComputed) === JSON.stringify(instrument.value('contactLimit'));
    lines.push(pass ? 'the stored limits are limits.mjs\'s' : 'the stored limits differ from limits.mjs\'s - run it with --write');
    const contactOn = instrument.with({'on': ['frets']});
    const offGesture = instrument.has('contactLimitPlayed') ? {'angle': instrument.value('releaseAngle') + 1} : {};
    for (const [ix, fret] of [[0, 0], [1, 7], [2, 12], [2, 16], [5, 5]]) {
        const limit = instrument.value('contactLimit')[ix][fret];
        const at = renderNote(contactOn, ix, fret, null, {'force': limit, 'seconds': LIMIT_SECONDS});
        const touches = at.contacts.reduce((sum, count) => sum + count, 0);
        let refused = false;
        // (at a gesture that isn't the player's own - at the player's own, the limit is the played one, below)
        try { renderNote(instrument, ix, fret, null, {'force': limit * 1.01, 'seconds': 0.01, ...offGesture}); } catch { refused = true; }
        pass = pass && touches === 0 && refused;
        lines.push(`${['E4', 'B3', 'G3', 'D3', 'A2', 'E2'][ix]} fret ${fret} at ${limit} N: ${touches} contacts, ${refused ? 'above it refused' : 'above it NOT refused'}`);
    }
    // (the played limits - the player's own gesture's: the pipeline's, of the player's gesture; a note at its played limit
    // reaches no fret at that gesture, for as long as the longest note; a stronger one is refused, and so is one above
    // the range's limit at another gesture)
    if (instrument.has('contactLimitPlayed')) {
        const [angle, pluckAt] = instrument.value('contactLimitGesture');
        const samePlayed = JSON.stringify(options.played?.limits) === JSON.stringify(instrument.value('contactLimitPlayed')) &&
            angle === instrument.value('releaseAngle') && pluckAt === instrument.value('pluckPosition');
        pass = pass && samePlayed;
        lines.push(samePlayed ? 'the stored played limits are limits.mjs\'s, at the player\'s gesture' : 'the stored played limits differ from limits.mjs\'s - run it with --write');
        for (const [ix, fret] of [[0, 0], [1, 7], [2, 12], [3, 17], [5, 5]]) {
            const limit = instrument.value('contactLimitPlayed')[ix][fret], range = instrument.value('contactLimit')[ix][fret];
            const touches = renderNote(contactOn, ix, fret, null, {'force': limit, 'seconds': 8}).contacts.reduce((sum, count) => sum + count, 0);
            const refuses = (force, opts) => { try { renderNote(instrument, ix, fret, null, {force, 'seconds': 0.01, ...opts}); } catch { return true; } return false; };
            const ok = touches === 0 && limit >= range && !refuses(limit, {}) && refuses(limit * 1.01, {}) &&
                (limit === range || refuses(Math.min(limit, range * 1.01), {'angle': angle + 1}));
            pass = pass && ok;
            lines.push(`${['E4', 'B3', 'G3', 'D3', 'A2', 'E2'][ix]} fret ${fret} at its played limit, ${limit} N: ${touches} contacts${ok ? '' : ' - FAILS'}`);
        }
    }
    check('14. the main model\'s boundary: the limits are the pipeline\'s, a note at its limit reaches no fret, and a stronger one is refused', pass, lines.join('; '));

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
            if (units >= worstGain.units) { worstGain = {units, 'note': `${['E4', 'B3', 'G3', 'D3', 'A2', 'E2'][ix]} fret ${fret} (${limit} N)`}; }
        }
    }
    check('16. the make-up gain\'s rule: below a note\'s limit its level follows its force (each string at frets 0, 5, 12 - its limit against half of it)', worstGain.units < 1,
        `the worst ${worstGain.units.toFixed(2)} thresholds (${worstGain.note}) - the level's change from half the limit to the limit, against ${half.toFixed(2)} dB`);
}
return results;
}

if (process.argv[1] === new URL(import.meta.url).pathname) {
    const strat = readInstrument(instrumentPath('strat'));
    const recompute = process.argv.includes('--limits');
    const results = exactCases(strat, console.log, await contactLimits(strat, {recompute}),
        {'frets': process.argv.includes('--frets'), 'played': await playedLimits(strat, {recompute})});
    console.log(`\n${results.filter((r) => r.pass).length} of ${results.length} exact cases pass`);
}
