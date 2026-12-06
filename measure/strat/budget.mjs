// The plain strings' loss budget - a diagnosis, not a part. For each plain string's partials:
//
// 1. Its own loss, derived: the air's (the engine's - Stokes's drag on a cylinder) and its bending's - the share of the
//    partial's energy in bending (EI k^2 / T) times the steel's loss angle in bending: Zener's thermoelastic angle (a
//    round wire's bending relaxes by heat flowing across it - one relaxation, tau = d^2 / (13.56 D), the first root of
//    J1', and its strength E alpha^2 T0 / (rho c)) and the steel's other internal friction (the materials literature's
//    range, as Zollner quotes it).
// 2. The termination loss's stand-in (terminationLoss - the wire's supports', (T / L) omega eta / k), shown beside them.
// 3. Zollner's assembled Strats' per-partial decays (zollner-strat-decays) against the model without the stand-in: what
//    each partial loses beyond the string and the measured joints - the unexplained loss, as a spectrum (1/s against
//    Hz) - and its shape: its slope against frequency (log - log), and across the strings at the same frequency; and
//    what the stand-in supplies of it.
//
// usage: node budget.mjs   -> the tables, printed

import {noteModes, stringConstants, zenerAngle} from '../../lib/instruments/stringModel.js';
import {instrumentPath, readInstrument} from './instrument.mjs';
import {readFileSync} from 'node:fs';

const HERE = new URL('.', import.meta.url).pathname;
const NAMES = ['E4', 'B3', 'G3'];


const inst = readInstrument(instrumentPath('strat'));
const bench = JSON.parse(readFileSync(`${HERE}benchmarks/zollner-strat-decays.json`, 'utf8'));
const setup = inst.with({'off': bench.off ?? []});
const noConstant = setup.with({'off': ['terminationLoss']});
// Steel's internal friction other than the thermoelastic: the instrument's range's ends and its centre
const FRICTION = [inst.spec.parts.plainLoss.constants.plainLossAngle.uncertainty.range[0], inst.value('plainLossAngle'), inst.spec.parts.plainLoss.constants.plainLossAngle.uncertainty.range[1]];

// Zener's thermoelastic angle (the engine's), its strength, and its relaxation frequency
function zener(ix, frequency) {
    const str = stringConstants(inst, ix);
    const density = str.mu / (Math.PI * str.core * str.core / 4);
    const strength = str.E * inst.value('steelExpansion') ** 2 * inst.value('temperature') / (density * inst.value('steelHeatCapacity'));
    const relaxation = 13.56 * inst.value('steelConductivity') / (density * inst.value('steelHeatCapacity')) / (2 * Math.PI * str.core * str.core);
    return {'angle': zenerAngle(inst, str, frequency), strength, relaxation};
}

// ---- 1. The string's own loss, derived, against the air's (the open plain strings, each partial)
console.log('# The plain strings\' loss budget\n');
console.log('## 1. The string\'s own loss: air, and bending (Zener\'s thermoelastic angle, and steel\'s internal friction)\n');
for (const [ix, name] of NAMES.entries()) {
    const str = stringConstants(inst, ix);
    const {strength, relaxation} = zener(ix, 1);
    console.log(`### ${name} (${(inst.value('gauge')[ix] * 1000).toFixed(3)} mm): the thermoelastic relaxation at ${relaxation.toFixed(0)} Hz, its strength ${strength.toExponential(2)}\n`);
    console.log('| f (Hz) | air (1/s) | bending\'s share of the energy | thermoelastic (1/s) | internal friction - its range\'s low / centre / high (1/s) | bending / air | the termination stand-in (1/s) |');
    console.log('|---|---|---|---|---|---|---|');
    const {modes} = noteModes(noConstant, ix, 0, {'lossOnly': 'air'});
    for (const f of [250, 500, 1000, 2000, 4000, 8000]) {
        const mode = modes.filter((m) => m.direction === 'z').reduce((best, m) => (Math.abs(m.frequency - f) < Math.abs(best.frequency - f) ? m : best));
        const share = str.EI * mode.k * mode.k / str.tension;
        const air = mode.losses.air;
        const te = Math.PI * mode.frequency * share * zener(ix, mode.frequency).angle;
        const friction = FRICTION.map((angle) => Math.PI * mode.frequency * share * angle);
        const standIn = str.tension * 2 * Math.PI * mode.frequency * inst.value('terminationCompliance') / str.length;
        console.log(`| ${mode.frequency.toFixed(0)} | ${air.toFixed(3)} | ${share.toExponential(2)} | ${te.toFixed(4)} | ${friction.map((x) => x.toFixed(4)).join(' / ')} | ${((te + friction[1]) / air * 100).toFixed(1)}% (${((te + friction[2]) / air * 100).toFixed(1)}% at the high end) | ${standIn.toFixed(3)} (${(standIn / air * 100).toFixed(0)}% of air) |`);
    }
    console.log('');
}

// ---- 3. The loss budget against the assembled Strats: the unexplained loss, each partial
console.log('## 3. Zollner\'s assembled Strats against the model without the termination stand-in: the unexplained loss\n');
console.log('Each partial: its measured decay rate (3 ln 10 / 2 / T30 - the workbench\'s) less the model\'s (fretboard-normal; air, bending, the bridge, the neck - the termination stand-in off). The neck\'s modes are its own (no build spread), so a partial near one of them (under about 600 Hz) carries the neck\'s error too.\n');
const spectra = [];
for (const curve of bench.measured.curves) {
    const {modes} = noteModes(noConstant, curve.string, curve.fret ?? 0);
    const z = new Map(modes.filter((m) => m.direction === 'z').map((m) => [m.n, m]));
    const rows = [];
    curve.points.forEach(([frequency, t30], px) => {
        const mode = z.get(px + 1);
        if (!mode || frequency >= 8000) { return; }
        const measured = 3 * Math.LN10 / 2 / t30;
        const model = Object.values(mode.losses).reduce((sum, x) => sum + x, 0);
        rows.push({'n': px + 1, frequency, measured, model, 'extra': measured - model, 'losses': mode.losses});
    });
    spectra.push({curve, rows});
    console.log(`### ${curve.label}\n`);
    console.log('| n | f (Hz) | measured (1/s) | model (1/s) - air / internal / bridge / neck | unexplained (1/s) | as 1/Q (unexplained / (pi f)) |');
    console.log('|---|---|---|---|---|---|');
    for (const r of rows) {
        const {air, internal, bridge, neck} = r.losses;
        console.log(`| ${r.n} | ${r.frequency.toFixed(0)} | ${r.measured.toFixed(3)} | ${r.model.toFixed(3)} - ${air.toFixed(3)} / ${internal.toFixed(4)} / ${bridge.toFixed(3)} / ${neck.toFixed(3)} | ${r.extra.toFixed(3)} | ${(r.extra / (Math.PI * r.frequency)).toExponential(2)} |`);
    }
    console.log('');
}

// The shape: the unexplained loss's slope against frequency (log - log, the partials from 600 Hz - clear of the neck's
// modes - whose unexplained loss is positive), and its mean in octave bands
console.log('## The shape of the unexplained loss\n');
console.log('Its least-squares slope against frequency (log - log) over the partials from 600 Hz to 8 kHz - 0: flat (a constant decay rate - an end of constant conductance); 1: a constant Q; 2 or more: rising faster (a stiffness\'s, a bending loss\'s); and each octave band\'s mean (1/s).\n');
console.log('| curve | partials (positive / all, from 600 Hz) | slope | 0.6 - 1.2 kHz | 1.2 - 2.4 | 2.4 - 4.8 | 4.8 - 8 | the termination stand-in, the same bands |');
console.log('|---|---|---|---|---|---|---|---|');
for (const {curve, rows} of spectra) {
    const high = rows.filter((r) => r.frequency >= 600);
    const positive = high.filter((r) => r.extra > 0);
    let slope = null;
    if (positive.length >= 3) {
        const xs = positive.map((r) => Math.log(r.frequency)), ys = positive.map((r) => Math.log(r.extra));
        const mx = xs.reduce((a, b) => a + b) / xs.length, my = ys.reduce((a, b) => a + b) / ys.length;
        slope = xs.reduce((s, x, k) => s + (x - mx) * (ys[k] - my), 0) / xs.reduce((s, x) => s + (x - mx) ** 2, 0);
    }
    const band = (lo, hi, pick) => {
        const inBand = rows.filter((r) => r.frequency >= lo && r.frequency < hi);
        return inBand.length ? (inBand.reduce((s, r) => s + pick(r), 0) / inBand.length).toFixed(2) : '-';
    };
    const bands = [[600, 1200], [1200, 2400], [2400, 4800], [4800, 8000]];
    const constant = (r) => stringConstants(inst, curve.string).tension * 2 * Math.PI * r.frequency * inst.value('terminationCompliance') / stringConstants(inst, curve.string).length;
    console.log(`| ${curve.label} | ${positive.length} / ${high.length} | ${slope === null ? '-' : slope.toFixed(2)} | ${bands.map(([lo, hi]) => band(lo, hi, (r) => r.extra)).join(' | ')} | ${bands.map(([lo, hi]) => band(lo, hi, constant)).join(' / ')} |`);
}
